# ShopNow

Website bán hàng công nghệ (điện thoại, laptop, máy tính bảng, đồng hồ, tai nghe, phụ kiện) gồm trang cho khách hàng và trang quản trị.

Tài liệu thiết kế nằm trong [`docs/`](docs/01-tong-quan.md). Tiến độ xem tại [`docs/08-lo-trinh.md`](docs/08-lo-trinh.md).

**Trạng thái:** đã xong cả 5 giai đoạn — mua hàng, quản trị, thanh toán online (VNPay/MoMo/chuyển khoản), voucher, banner, bảo hành theo IMEI, đánh giá, hỏi đáp, yêu thích, so sánh, đổi trả/hoàn tiền, flash sale, combo, đặt trước, trả góp, nhân viên & nhật ký, báo cáo/CSV, in hóa đơn, thông báo, trang tĩnh, liên hệ, SEO. Chi tiết và các điểm còn hạn chế: [`docs/08-lo-trinh.md`](docs/08-lo-trinh.md).

## Yêu cầu

- Node.js ≥ 20.19 (đã chạy thử trên Node 26)
- npm

## Chạy lần đầu

```bash
cp .env.example .env
# Điền AUTH_SECRET trong .env:  openssl rand -base64 32
npm install
npm run setup     # tạo database SQLite (prisma/dev.db) + nạp dữ liệu mẫu
npm run dev       # http://localhost:3000
```

> `npm install` có thể hỏi duyệt script cài đặt của `better-sqlite3`, `prisma`, `@prisma/engines`, `esbuild`. Các gói này đã được duyệt trong `package.json` (`allowScripts`).

## Tài khoản mẫu

Mật khẩu chung: **`Shopnow@123`**

| Email                    | Vai trò                                    |
| ------------------------ | ------------------------------------------ |
| superadmin@shopnow.local | Super Admin                                |
| manager@shopnow.local    | Quản lý                                    |
| sales@shopnow.local      | Nhân viên bán hàng                         |
| warehouse@shopnow.local  | Nhân viên kho                              |
| khachhang@shopnow.local  | Khách hàng (có sẵn 2 địa chỉ)              |
| khachhang2@shopnow.local | Khách hàng                                 |
| bikhoa@shopnow.local     | Khách hàng bị khóa (để thử chức năng khóa) |

## Dữ liệu mẫu

6 danh mục gốc (kèm bộ thông số kỹ thuật), 18 thương hiệu, 54 sản phẩm, 189 biến thể, khoảng 2.400 serial/IMEI nhập từ một phiếu nhập kho đầu kỳ. Có sẵn một số biến thể hết hàng hoặc sắp hết, một sản phẩm ẩn và một sản phẩm nháp. Seed dùng bộ sinh số ngẫu nhiên cố định nên lần nào chạy cũng ra cùng một bộ dữ liệu.

Khuyến mãi mẫu:
- Voucher **`TECH5`** (giảm 5%, tối đa 500.000₫, đơn từ 2 triệu), **`GIAM200K`** (đơn từ 5 triệu), **`FREESHIP`**.
- Flash sale "Flash Sale cuối tuần" (Galaxy A56, Redmi Note 14 Pro, AirPods 4, sạc dự phòng Anker) — chạy 3 ngày tính từ lúc seed.
- Combo: mua iPhone 16 kèm ốp lưng (−100.000₫) hoặc củ sạc 20W (−150.000₫).
- Đặt trước: Samsung Galaxy Z Fold7 (cọc 20%).

### Dữ liệu demo số lượng lớn (tùy chọn)

```bash
npm run db:seed:demo   # chạy SAU db:seed / db:reset
```

Thêm 350 khách hàng (`*@demo.shopnow.local`, mật khẩu chung ở trên), khoảng 2.600 đơn hàng rải trong 12 tháng gần nhất (đủ trạng thái, đủ phương thức thanh toán, có dùng voucher), phiếu nhập hằng tháng kèm serial/IMEI, bảo hành, ~1.100 đánh giá, hỏi đáp, yêu thích, đổi trả/hoàn tiền, phiếu sửa chữa bảo hành, yêu cầu trả góp, tin nhắn liên hệ và thông báo — để dashboard và báo cáo có số liệu. Tồn kho, giữ hàng và serial vẫn khớp với lịch sử. Chỉ chạy được một lần sau mỗi lần seed; muốn làm lại thì `npm run db:seed && npm run db:seed:demo`.

> **Đã có database từ giai đoạn trước?** Schema không đổi, chỉ cần nạp lại dữ liệu mẫu để có voucher/flash sale/combo: `npm run db:reset` (hoặc `npm run db:seed`). Cả hai lệnh đều **xóa dữ liệu hiện có**.

## Thanh toán online

| Cách chạy | VNPay / MoMo |
|---|---|
| `npm run dev`, chưa điền khóa | Chuyển sang trang **giả lập** `/thanh-toan/gia-lap/...` với nút "Thanh toán thành công / thất bại" |
| `npm start` (production), chưa điền khóa | Ẩn VNPay/MoMo ở checkout. Đặt `PAYMENT_SIMULATION=true` trong `.env` nếu muốn dùng trang giả lập để demo (**không bật ở môi trường thật**) |
| Đã điền `VNPAY_TMN_CODE` + `VNPAY_HASH_SECRET` (hoặc khóa MoMo) | Chuyển sang cổng sandbox thật. IPN cần URL công khai: đặt `APP_URL` là địa chỉ tunnel (ngrok, cloudflared…) |

Đăng ký sandbox: VNPay tại sandbox.vnpayment.vn, MoMo tại developers.momo.vn. Thẻ test do cổng cung cấp trong email đăng ký.

Chuyển khoản: trang đặt hàng thành công hiện mã VietQR theo tài khoản trong **Admin → Cài đặt → Thanh toán**; nhân viên bấm "Xác nhận đã nhận tiền" ở chi tiết đơn.

Đơn online chưa thanh toán quá hạn (mặc định 24 giờ, đặt trước 24 giờ) được hủy bởi job: gọi định kỳ (ví dụ 10 phút/lần)

```bash
curl -X POST -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/expire-orders
```

## Email

Chưa điền `SMTP_HOST` thì email (xác nhận đơn, đổi trạng thái, xác thực tài khoản, quên mật khẩu, đổi trả…) được lưu thành file HTML trong thư mục `mail-outbox/` — mở bằng trình duyệt để xem và bấm link. Điền `SMTP_*` để gửi thật (ví dụ Mailtrap, Gmail App Password).

Đăng nhập Google: điền `AUTH_GOOGLE_ID` và `AUTH_GOOGLE_SECRET` (redirect URI `APP_URL/api/auth/callback/google`), nút Google tự hiện ở trang đăng nhập.

## Luồng nghiệm thu gợi ý

1. Khách `khachhang@…`: thêm iPhone 16 + ốp lưng vào giỏ (thấy giảm combo), nhập mã `TECH5`, đặt hàng COD. Thử thêm Galaxy A56 (giá flash sale) và thanh toán VNPay (trang giả lập).
2. Admin `superadmin@…`: **Đơn hàng** → xác nhận → giao hàng (nhập mã vận đơn, chọn IMEI) → hoàn thành. In hóa đơn/phiếu giao.
3. Khách: tra IMEI ở **Tra cứu bảo hành**, viết đánh giá trong chi tiết đơn, gửi **Yêu cầu đổi trả**.
4. Admin: duyệt đánh giá (**Đánh giá**), duyệt đổi trả → `warehouse@…` nhận hàng → `sales@…` hoàn tiền.
5. Đặt trước Galaxy Z Fold7 → cọc qua trang giả lập → admin nhập kho → **Đặt trước** → "Phân bổ hàng".
6. Xem **Báo cáo**, xuất CSV; **Nhật ký thao tác**; thử đăng nhập `warehouse@…` để thấy menu theo quyền.

## Lệnh

| Lệnh | Việc |
|---|---|
| `npm run dev` | Chạy dev server |
| `npm run build` / `npm start` | Build và chạy production |
| `npm run lint` / `npm run typecheck` | Kiểm tra code |
| `npm test` | Unit + integration test (Vitest, dùng database riêng `prisma/test.db`) |
| `npm run test:smoke` | Kiểm thử đầu-cuối qua HTTP trên server đang chạy (xem đầu file `scripts/smoke-test.sh`; chạy trên **bản sao** database) |
| `npm run db:migrate` | Tạo/áp migration khi sửa `prisma/schema.prisma` |
| `npm run db:seed` | **Xóa toàn bộ dữ liệu** rồi nạp lại dữ liệu mẫu |
| `npm run db:reset` | Xóa database, chạy lại migration và seed |
| `npm run db:seed:demo` | Nạp thêm dữ liệu demo lớn (khách, đơn hàng 12 tháng, đánh giá…) |
| `npm run db:studio` | Mở Prisma Studio để xem dữ liệu |

## Công nghệ

Next.js 16 (App Router, Cache Components) · TypeScript · Prisma 7 + SQLite · Auth.js v5 · Tailwind CSS 4 + shadcn/ui · Zod 4 · React Hook Form · Vitest.

Kiến trúc và quy ước code: [`docs/06-kien-truc.md`](docs/06-kien-truc.md).

## Chuyển sang PostgreSQL

1. Trong `prisma/schema.prisma` đổi `provider = "sqlite"` thành `"postgresql"`; xóa thư mục `prisma/migrations/` rồi chạy `npx prisma migrate dev --name init` để tạo migration mới.
2. Thay adapter trong `src/server/db/client.ts`: `@prisma/adapter-better-sqlite3` → `@prisma/adapter-pg` (`npm i @prisma/adapter-pg pg`), `DATABASE_URL="postgresql://user:pass@host:5432/shopnow"`.
3. Các câu SQL thô dùng cho giữ hàng/flash sale/voucher (`$executeRaw` trong `order.service.ts`, `order-workflow.service.ts`, `voucher.service.ts`, `return.service.ts`, `admin/inventory.admin.ts`, `admin/warranty.admin.ts`) viết theo cú pháp SQLite: đổi tên bảng/cột sang dạng có nháy kép (`"ProductVariant"`, `"stock"`), `MAX(a, b)` → `GREATEST(a, b)`, `CURRENT_TIMESTAMP` giữ nguyên.
4. Tìm kiếm có thể chuyển sang full-text của PostgreSQL (`unaccent` + `tsvector`) thay cho cột `searchText`.

## Triển khai

- `npm run build && npm start` sau lưng reverse proxy (nginx) có HTTPS; đặt `APP_URL`, `AUTH_SECRET` (đã bật `trustHost` cho Auth.js).
- Thư mục cần giữ khi deploy lại: `uploads/` (ảnh), database. Cấu hình cron gọi `/api/cron/expire-orders`.
