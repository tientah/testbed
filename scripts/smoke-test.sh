#!/usr/bin/env bash
# Kiểm thử đầu-cuối qua HTTP (khách + admin) — xem README mục "Kiểm thử".
# Script GHI dữ liệu (đặt đơn, đổi trả, tạo nhân viên…) → chỉ chạy trên BẢN SAO database vừa seed:
#   cp prisma/dev.db /tmp/smoke.db && DATABASE_URL=file:/tmp/smoke.db npx prisma db seed
#   DATABASE_URL=file:/tmp/smoke.db PAYMENT_SIMULATION=true npm start -- -p 3100
#   SMOKE_DB=/tmp/smoke.db B=http://localhost:3100 npm run test:smoke
# Cần: curl, python3.

B=${B:-http://localhost:3100}
DB=${SMOKE_DB:?Đặt SMOKE_DB=đường dẫn file SQLite mà server đang dùng}
S=$(mktemp -d)
J=$S/jars; mkdir -p $J
for i in $(seq 1 60); do curl -s -o /dev/null $B/ && break; sleep 0.5; done
py() { python3 -c "import sys,json; d=json.load(sys.stdin); $1"; }
login() {
  local jar=$J/$2
  local csrf=$(curl -s -c $jar -b $jar $B/api/auth/csrf | py 'print(d["csrfToken"])')
  curl -s -o /dev/null -w "login $1 %{http_code}\n" -c $jar -b $jar -X POST $B/api/auth/callback/credentials \
    --data-urlencode "csrfToken=$csrf" --data-urlencode "email=$1" --data-urlencode "password=Shopnow@123" --data-urlencode "callbackUrl=$B/"
}
code() { curl -s -o $S/last.html -w "%{http_code} $1" -b $J/${2:-none} "$B$1"; grep -q 'Không có quyền truy cập' $S/last.html && echo " [no-perm]" || echo; }
api() { local m=$1 path=$2 jar=$J/$3 body=${4:-}; curl -s -c $jar -b $jar -X $m "$B$path" -H 'content-type: application/json' ${body:+-d "$body"}; }
sql() { python3 -c "import sqlite3,sys; c=sqlite3.connect('$DB'); r=c.execute(sys.argv[1]).fetchone(); print(*(r or []))" "$1"; }
ADDR='{"fullName":"Nguyễn Văn An","phone":"0912345678","provinceCode":"01","wardCode":"00004","street":"1 Điện Biên Phủ"}'

login superadmin@shopnow.local sa
login khachhang@shopnow.local kh
login sales@shopnow.local sl
login warehouse@shopnow.local wh

echo "== Trang công khai =="
A56=$(sql "select slug from Product where name='Samsung Galaxy A56 5G'")
FOLD=$(sql "select slug from Product where name='Samsung Galaxy Z Fold7'")
IP16=$(sql "select slug from Product where name='iPhone 16'")
SKU=$(sql "select sku from ProductVariant v join Product p on p.id=v.productId where p.name='iPhone 16' limit 1")
for p in / /bao-hanh "/bao-hanh?q=KHONGCO" /tra-cuu-don-hang /so-sanh /tra-gop "/tra-gop?sku=$SKU" /lien-he /sitemap.xml /robots.txt /san-pham/$A56 /san-pham/$FOLD /san-pham/$IP16; do code "$p"; done
curl -s $B/ | grep -o 'Flash Sale cuối tuần' | head -1
curl -s $B/san-pham/$A56 | grep -o 'Kết thúc sau' | head -1
curl -s $B/san-pham/$FOLD | grep -o 'Nhận đặt trước\|Đặt trước' | sort -u | tr '\n' ' '; echo
curl -s $B/san-pham/$IP16 | grep -o 'Mua kèm giảm thêm\|Mua trả góp 0%' | sort -u | tr '\n' ' '; echo
curl -s $B/sitemap.xml | grep -c '<url>' | sed 's/^/sitemap urls: /'

echo "== Trang tài khoản =="
for p in /tai-khoan/bao-hanh /tai-khoan/yeu-thich /tai-khoan/doi-tra /tai-khoan/thong-bao; do code "$p" kh; done

echo "== Giỏ hàng: combo + voucher + COD =="
V_IP=$(sql "select v.id from ProductVariant v join Product p on p.id=v.productId where p.name='iPhone 16' order by v.price limit 1")
V_CASE=$(sql "select v.id from ProductVariant v join Product p on p.id=v.productId where p.name='Ốp lưng iPhone 16 MagSafe trong suốt' limit 1")
api POST /api/cart/items kh "{\"variantId\":\"$V_IP\",\"quantity\":1}" >/dev/null
api POST /api/cart/items kh "{\"variantId\":\"$V_CASE\",\"quantity\":1}" >/dev/null
PRE=$(api POST /api/cart/preview kh '{"provinceCode":"01","voucherCode":"TECH5","phone":"0912345678"}')
echo "$PRE" | py 's=d["data"]["summary"]; print("subtotal",s["subtotal"],"combo",s["comboDiscount"],"voucher",s["voucherDiscount"],"total",s["total"])'
TOTAL=$(echo "$PRE" | py 'print(d["data"]["summary"]["total"])')
O1=$(api POST /api/checkout kh "{\"idempotencyKey\":\"$(python3 -c 'import uuid;print(uuid.uuid4())')\",\"shippingAddress\":$ADDR,\"shippingMethod\":\"STANDARD\",\"paymentMethod\":\"COD\",\"voucherCode\":\"TECH5\",\"expectedTotal\":$TOTAL}" | py 'print(d["data"]["orderCode"] if "data" in d else d)')
echo "đơn COD: $O1"; sql "select comboDiscount, voucherDiscount, total from \"Order\" where code='$O1'"
ls $S/mail-outbox | head -2

echo "== Admin xử lý → hoàn thành =="
OID=$(sql "select id from \"Order\" where code='$O1'")
SER=$(sql "select s.id from SerialNumber s where s.variantId='$V_IP' and s.status='IN_STOCK' limit 1")
IT=$(sql "select id from OrderItem where orderId='$OID' and variantId='$V_IP'")
api POST /api/admin/orders/$OID/transition sa '{"to":"CONFIRMED"}' | py 'print("confirm", "OK" if "data" in d else d)'
api POST /api/admin/orders/$OID/transition sa "{\"to\":\"SHIPPING\",\"carrier\":\"GHN\",\"trackingCode\":\"GHN1\",\"serials\":[{\"orderItemId\":\"$IT\",\"serialIds\":[\"$SER\"]}]}" | py 'print("ship", "OK" if "data" in d else d)'
api POST /api/admin/orders/$OID/transition sa '{"to":"COMPLETED"}' | py 'print("complete", "OK" if "data" in d else d)'
SERIAL=$(sql "select serial from SerialNumber where id='$SER'")
curl -s "$B/bao-hanh?q=$SERIAL" | grep -o 'Còn bảo hành' | head -1
code "/in/hoa-don?codes=$O1" sa; code "/in/hoa-don?codes=$O1&type=delivery" sa
api GET /api/me/notifications kh | py 'print("thông báo chưa đọc:", d["data"]["unread"])'

echo "== Đánh giá / hỏi đáp / yêu thích =="
api POST /api/reviews kh "{\"orderItemId\":\"$IT\",\"rating\":5,\"content\":\"Máy đẹp, giao nhanh, đóng gói kỹ\"}" | py 'print("review:", d.get("data",{}).get("status", d))'
RV=$(sql "select id from Review limit 1")
api POST /api/admin/reviews/$RV/reply sl '{"content":"Cảm ơn bạn đã ủng hộ ShopNow!"}' | py 'print("reply:", "OK" if "data" in d else d)'
sql "select ratingAvg, ratingCount from Product where slug='$IP16'"
PID=$(sql "select id from Product where slug='$IP16'")
api POST /api/questions kh "{\"productId\":\"$PID\",\"content\":\"Máy có hỗ trợ eSIM không shop?\"}" | py 'print("question:", "OK" if "data" in d else d)'
QID=$(sql "select id from Question limit 1")
api POST /api/admin/questions/$QID/answer sl '{"content":"Có hỗ trợ eSIM bạn nhé."}' | py 'print("answer:", "OK" if "data" in d else d)'
api PUT /api/me/wishlist/$PID kh | py 'print("wishlist:", d)'
curl -s -b $J/kh $B/tai-khoan/yeu-thich | grep -o 'iPhone 16' | head -1

echo "== Đổi trả: trả ốp lưng, hoàn tiền =="
ITC=$(sql "select id from OrderItem where orderId='$OID' and variantId='$V_CASE'")
RR=$(api POST /api/me/returns kh "{\"orderCode\":\"$O1\",\"type\":\"REFUND\",\"reason\":\"Sản phẩm lỗi do nhà sản xuất\",\"items\":[{\"orderItemId\":\"$ITC\",\"quantity\":1}]}" | py 'print(d["data"]["code"] if "data" in d else d)'); echo "yêu cầu $RR"
RRID=$(sql "select id from ReturnRequest where code='$RR'")
code /admin/doi-tra/$RRID sa
api POST /api/admin/returns/$RRID/approve sl | py 'print("approve:", "OK" if "data" in d else d)'
RI=$(sql "select id from ReturnItem where returnId='$RRID'")
api POST /api/admin/returns/$RRID/receive wh "{\"items\":[{\"returnItemId\":\"$RI\",\"condition\":\"RESTOCK\"}]}" | py 'print("receive (kho):", "OK" if "data" in d else d)'
api POST /api/admin/returns/$RRID/complete wh '{"refundMethod":"CASH"}' | py 'print("kho hoàn tất →", d.get("error",{}).get("code"))'
api POST /api/admin/returns/$RRID/complete sl '{"refundMethod":"BANK_TRANSFER"}' | py 'print("complete:", d)'
sql "select paymentStatus from \"Order\" where id='$OID'"

echo "== Thanh toán VNPay giả lập + flash sale =="
V_A56=$(sql "select v.id from ProductVariant v join Product p on p.id=v.productId where p.name='Samsung Galaxy A56 5G' order by v.price limit 1")
api POST /api/cart/items kh "{\"variantId\":\"$V_A56\",\"quantity\":1}" >/dev/null
T2=$(api POST /api/cart/preview kh '{"provinceCode":"01"}' | py 'print(d["data"]["summary"]["total"])')
R2=$(api POST /api/checkout kh "{\"idempotencyKey\":\"$(python3 -c 'import uuid;print(uuid.uuid4())')\",\"shippingAddress\":$ADDR,\"shippingMethod\":\"STANDARD\",\"paymentMethod\":\"VNPAY\",\"expectedTotal\":$T2}")
echo "$R2" | py 'print("checkout VNPay:", d["data"]["orderCode"], d["data"].get("paymentUrl"))'
PAYID=$(echo "$R2" | py 'print(d["data"]["paymentUrl"].split("/")[-1])')
code /thanh-toan/gia-lap/$PAYID kh
api POST /api/payments/simulate kh "{\"paymentId\":\"$PAYID\",\"success\":true}" | py 'print("simulate:", d)'
O2=$(echo "$R2" | py 'print(d["data"]["orderCode"])')
sql "select paymentStatus from \"Order\" where code='$O2'"; sql "select unitPrice, flashSaleItemId is not null from OrderItem i join \"Order\" o on o.id=i.orderId where o.code='$O2'"

echo "== Tra cứu đơn khách vãng lai =="
api POST /api/orders/lookup g1 "{\"code\":\"$O2\",\"phone\":\"0999999999\"}" | py 'print("sai SĐT →", d["error"]["code"])'
api POST /api/orders/lookup g1 "{\"code\":\"$O2\",\"phone\":\"0912345678\"}" | py 'print("đúng →", d)'
curl -s -b $J/g1 "$B/tra-cuu-don-hang?code=$O2" | grep -o "Đơn hàng #$O2" | head -1

echo "== Trả góp / liên hệ =="
api POST /api/installments g2 "{\"variantId\":\"$V_IP\",\"fullName\":\"Trần B\",\"phone\":\"0987654321\",\"downPercent\":30,\"termMonths\":6}" | py 'print("trả góp:", "OK" if "data" in d else d)'
api POST /api/contact g2 '{"name":"Trần B","email":"b@example.com","subject":"Hỏi hàng","message":"Shop còn hàng Fold7 không ạ?"}' | py 'print("liên hệ:", d)'

echo "== Trang admin mới =="
for p in /admin/doi-tra /admin/danh-gia /admin/hoi-dap /admin/bao-hanh /admin/voucher /admin/banner /admin/flash-sale /admin/combo /admin/dat-truoc /admin/tra-gop /admin/nhan-vien /admin/nhat-ky /admin/bao-cao "/admin/bao-cao?groupBy=month&from=2026-01-01&to=2026-12-31" /admin/trang /admin/trang/moi /admin/lien-he; do code "$p" sa; done
echo "-- phân quyền:"; for p in /admin/nhan-vien /admin/bao-cao /admin/flash-sale; do code "$p" sl; done; code /admin/doi-tra wh
curl -s -b $J/sa "$B/api/admin/reports/export?type=orders" | head -c 120; echo
curl -s -b $J/sl "$B/api/admin/reports/export?type=prices" | py 'print("sales xuất bảng giá →", d["error"]["code"])'
api POST /api/admin/staff sa '{"email":"nv-moi@shopnow.local","name":"NV Mới","role":"SALES","password":"Matkhau123"}' | py 'print("tạo NV:", "OK" if "data" in d else d)'
api POST /api/admin/staff sl '{"email":"x@shopnow.local","name":"X","role":"SUPER_ADMIN","password":"Matkhau123"}' | py 'print("sales tạo NV →", d["error"]["code"])'
sql "select count(*) from AuditLog"
