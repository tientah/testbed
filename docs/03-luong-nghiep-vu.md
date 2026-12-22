# 03 — Luồng nghiệp vụ

Tài liệu mô tả các luồng xử lý chính, máy trạng thái và quy tắc tính toán. Sơ đồ viết bằng Mermaid (GitHub và VS Code hiển thị được).

---

## 1. Luồng đặt hàng

```mermaid
sequenceDiagram
    actor K as Khách
    participant W as Storefront
    participant S as Server
    participant DB as Database
    participant P as Cổng thanh toán

    K->>W: Bấm "Đặt hàng"
    W->>S: POST /api/checkout (giỏ, địa chỉ, ship, thanh toán, voucher, idempotencyKey)
    S->>S: Validate input (Zod)
    S->>DB: Lấy giá, tồn kho, voucher, flash sale hiện tại
    S->>S: Tính lại toàn bộ tiền (mục 4)
    S->>DB: BEGIN TRANSACTION
    S->>DB: Giữ hàng: reserved += qty (điều kiện available >= qty)
    S->>DB: Tạo Order + OrderItem (snapshot) + OrderStatusHistory
    S->>DB: Tăng lượt dùng voucher / suất flash sale
    S->>DB: Xóa các sản phẩm đã đặt khỏi giỏ
    S->>DB: COMMIT
    alt COD hoặc Chuyển khoản
        S-->>W: { orderCode }
        W-->>K: Trang đặt hàng thành công
    else VNPay / MoMo
        S->>P: Tạo URL thanh toán
        S-->>W: { paymentUrl }
        W-->>K: Chuyển tới cổng thanh toán
    end
    S--)K: Email xác nhận đơn
```

**Quy tắc**
- Một bước nào đó thất bại (hết hàng, voucher hết lượt…) thì **rollback** toàn bộ, trả lỗi kèm danh sách sản phẩm có vấn đề.
- Gửi lại cùng `idempotencyKey` trong 10 phút thì trả về đơn đã tạo, không tạo đơn mới.
- Mã đơn có dạng `SN` + `YYMMDD` + 5 ký tự ngẫu nhiên in hoa, ví dụ `SN261210A7K3Q`.

---

## 2. Trạng thái đơn hàng

Đơn hàng có hai trạng thái **độc lập**: trạng thái xử lý (`status`) và trạng thái thanh toán (`paymentStatus`).

### 2.1. Trạng thái xử lý (`status`)

```mermaid
stateDiagram-v2
    [*] --> PENDING: Khách đặt hàng
    PENDING --> CONFIRMED: Admin xác nhận
    PENDING --> CANCELLED: Khách/Admin hủy, hoặc hết hạn thanh toán
    CONFIRMED --> SHIPPING: Admin giao cho vận chuyển (chọn serial)
    CONFIRMED --> CANCELLED: Khách/Admin hủy
    SHIPPING --> COMPLETED: Giao thành công
    SHIPPING --> DELIVERY_FAILED: Giao thất bại
    DELIVERY_FAILED --> SHIPPING: Giao lại
    DELIVERY_FAILED --> CANCELLED: Hoàn về kho
    COMPLETED --> RETURNED: Toàn bộ sản phẩm đã được trả
    CANCELLED --> [*]
    COMPLETED --> [*]
    RETURNED --> [*]
```

| Trạng thái | Tên hiển thị | Ai được chuyển | Điều kiện / tác động |
|---|---|---|---|
| `PENDING` | Chờ xác nhận | — | Hàng đang được giữ (`reserved`) |
| `CONFIRMED` | Đã xác nhận | Admin, NV bán hàng | Đơn VNPay/MoMo phải `PAID` mới được xác nhận |
| `SHIPPING` | Đang giao | Admin, NV bán hàng, NV kho | Bắt buộc gán đủ serial cho sản phẩm `trackSerial`, nhập mã vận đơn. **Trừ kho thật:** `stock -= qty`, `reserved -= qty`, serial chuyển `SOLD` |
| `DELIVERY_FAILED` | Giao thất bại | Admin, NV bán hàng | Ghi lý do |
| `COMPLETED` | Hoàn thành | Admin, NV bán hàng | Ghi `deliveredAt`. Đơn COD thì `paymentStatus` chuyển `PAID`. Tạo bản ghi bảo hành cho từng serial. Mở quyền đánh giá |
| `CANCELLED` | Đã hủy | Khách (khi `PENDING`/`CONFIRMED`), Admin, hệ thống | Bắt buộc có lý do. Nhả hàng giữ (hoặc nhập lại kho và serial về `IN_STOCK` nếu hủy từ `DELIVERY_FAILED`). Trả lượt voucher và suất flash sale. Đã `PAID` thì tạo yêu cầu hoàn tiền |
| `RETURNED` | Đã trả hàng | Hệ thống | Tự chuyển khi mọi sản phẩm trong đơn đều đã được trả qua đổi trả |

**Mọi lần chuyển trạng thái** đều:
1. Kiểm tra chuyển đổi có hợp lệ theo bảng trên (hàm `canTransition(from, to, role)`).
2. Ghi một dòng `OrderStatusHistory` (trạng thái cũ, mới, người thực hiện, ghi chú, thời gian).
3. Gửi email và tạo thông báo cho khách.
4. Ghi nhật ký thao tác nếu do admin thực hiện.

### 2.2. Trạng thái thanh toán (`paymentStatus`)

```mermaid
stateDiagram-v2
    [*] --> UNPAID
    UNPAID --> PAID: IPN thành công / Admin xác nhận chuyển khoản / Giao COD thành công
    UNPAID --> FAILED: Cổng thanh toán báo lỗi
    FAILED --> PAID: Khách thanh toán lại thành công
    PAID --> PARTIALLY_REFUNDED: Hoàn một phần
    PAID --> REFUNDED: Hoàn toàn bộ
    PARTIALLY_REFUNDED --> REFUNDED
```

### 2.3. Tự hủy đơn chưa thanh toán
- Đơn VNPay/MoMo/Chuyển khoản còn `UNPAID` sau **24 giờ** (cấu hình được) thì tự chuyển `CANCELLED`, lý do "Quá hạn thanh toán".
- Thực hiện bằng job định kỳ (chạy mỗi 10 phút). Khi chạy dev, job được gọi qua route `/api/cron/expire-orders` có bảo vệ bằng secret.

---

## 3. Thanh toán online (VNPay / MoMo)

```mermaid
sequenceDiagram
    actor K as Khách
    participant S as Server
    participant P as VNPay/MoMo

    S->>P: Tạo giao dịch (orderCode, amount, returnUrl, ipnUrl, chữ ký)
    K->>P: Thanh toán
    P->>S: IPN (server-to-server)
    S->>S: Kiểm tra chữ ký, số tiền, mã đơn
    S->>S: Đã xử lý giao dịch này chưa? (idempotent)
    S->>S: Cập nhật Payment + paymentStatus
    S-->>P: Phản hồi mã thành công
    P->>K: Chuyển về returnUrl
    K->>S: GET /thanh-toan/ket-qua
    S-->>K: Hiện kết quả (đọc từ DB, KHÔNG tin tham số trên URL)
```

**Quy tắc**
- **IPN là nguồn sự thật duy nhất** về kết quả thanh toán. `returnUrl` chỉ dùng để hiển thị.
- Chữ ký sai hoặc số tiền không khớp: ghi log cảnh báo, không cập nhật đơn.
- Mỗi lần thanh toán (kể cả thanh toán lại) tạo một bản ghi `Payment` riêng, lưu toàn bộ dữ liệu cổng trả về.
- Khi phát triển ở máy cá nhân, IPN không gọi về được localhost. Có thêm nút **"Giả lập IPN thành công/thất bại"** trên trang kết quả, chỉ bật khi `NODE_ENV !== 'production'`.

**Chuyển khoản ngân hàng:** khách chuyển khoản với nội dung là mã đơn. Admin đối chiếu sao kê rồi bấm "Xác nhận đã nhận tiền".

---

## 4. Quy tắc tính tiền

Mọi số tiền là **số nguyên VND**. Kết quả phép chia và phần trăm được **làm tròn xuống** đến đồng.

Thứ tự tính:

```
1. Đơn giá mỗi dòng  = giá flash sale (nếu đang diễn ra và còn suất) ?? giá bán biến thể
2. Thành tiền dòng   = đơn giá × số lượng
3. Tạm tính          = Σ thành tiền dòng
4. Giảm combo        = Σ mức giảm của phụ kiện trong các combo đủ điều kiện
5. Giảm voucher      = tính trên (thành tiền các dòng thuộc phạm vi voucher) − phần giảm combo của các dòng đó
                       PERCENT: min(floor(cơ sở × %), mức giảm tối đa)
                       FIXED:   min(giá trị, cơ sở)
6. Phí vận chuyển    = phí theo vùng + phụ phí giao nhanh; nếu (Tạm tính − giảm) ≥ ngưỡng miễn phí thì miễn phần phí theo vùng, phụ phí giao nhanh vẫn tính
                       Voucher FREESHIP: phí ship = max(0, phí ship − giá trị voucher)
7. Tổng cộng         = Tạm tính − Giảm combo − Giảm voucher + Phí vận chuyển   (≥ 0)
```

**Quy tắc khác**
- Điều kiện "đơn tối thiểu" của voucher so với **Tạm tính** (trước mọi giảm giá).
- Giá trong flash sale **không cộng dồn** với giảm combo. Dòng đang được flash sale thì không tính vào combo.
- Voucher có áp được cho sản phẩm flash sale hay không: mỗi voucher có cờ `applyToSaleItems` (mặc định `false`).
- Mỗi dòng `OrderItem` lưu phần giảm giá được **phân bổ** cho dòng đó (tỉ lệ theo thành tiền, dòng cuối nhận phần dư). Dữ liệu này dùng để tính tiền hoàn khi đổi trả từng phần.
- Toàn bộ logic nằm trong một module thuần `lib/pricing.ts` (không gọi database) để dễ viết unit test. Giỏ hàng, checkout và admin dùng chung module này.

**Ví dụ**

| Dòng | Đơn giá | SL | Thành tiền |
|---|---:|---:|---:|
| iPhone 16 128GB | 19.990.000 | 1 | 19.990.000 |
| Ốp lưng (combo giảm 100.000) | 390.000 | 1 | 390.000 |
| **Tạm tính** | | | **20.380.000** |
| Giảm combo | | | −100.000 |
| Voucher `TECH5` (5%, tối đa 500.000) | | | −500.000 |
| Phí ship (≥ ngưỡng 500.000 → miễn phí) | | | 0 |
| **Tổng cộng** | | | **19.780.000** |

(5% × 20.280.000 = 1.014.000 > mức tối đa, nên chỉ giảm 500.000.)

---

## 5. Đổi trả

```mermaid
stateDiagram-v2
    [*] --> REQUESTED: Khách gửi yêu cầu (≤ 7 ngày từ ngày giao)
    REQUESTED --> APPROVED: Admin duyệt
    REQUESTED --> REJECTED: Admin từ chối (có lý do)
    APPROVED --> RECEIVED: Shop nhận được hàng trả
    RECEIVED --> COMPLETED: Đã hoàn tiền / đã gửi hàng đổi
    REQUESTED --> CANCELLED: Khách hủy yêu cầu
    REJECTED --> [*]
    COMPLETED --> [*]
    CANCELLED --> [*]
```

**Quy tắc**
- Mỗi sản phẩm chỉ trả được tối đa số lượng đã mua trừ số lượng đã trả trước đó.
- Sản phẩm `trackSerial`: khách chọn đúng serial cần trả.
- **Khi `RECEIVED`**, nhân viên chọn tình trạng từng sản phẩm:
  - *Nhập lại kho* → `stock += qty`, serial về `IN_STOCK`, ghi `StockMovement` loại `RETURN`.
  - *Lỗi* → serial chuyển `DEFECTIVE`, không cộng tồn.
- **Khi `COMPLETED`**:
  - *Trả hàng hoàn tiền:* số tiền hoàn = Σ (đơn giá − giảm giá đã phân bổ) × số lượng trả. Phí ship không hoàn, trừ khi lỗi do shop (nhân viên tick chọn). Tạo bản ghi `Refund` và cập nhật `paymentStatus`.
  - *Đổi hàng:* tạo một đơn mới giá 0đ (loại `EXCHANGE`), liên kết với yêu cầu đổi trả, đi theo luồng xử lý đơn bình thường.
  - Bảo hành gắn với serial đã trả bị vô hiệu.
- Mọi sản phẩm trong đơn đã được trả hết thì đơn chuyển `RETURNED`.

---

## 6. Bảo hành

### 6.1. Tạo bảo hành
- Khi đơn chuyển `COMPLETED`, với mỗi serial đã giao tạo một bản ghi `Warranty`:
  `startDate = deliveredAt`, `endDate = startDate + warrantyMonths` của sản phẩm.
- Sản phẩm không `trackSerial` thì không tạo bản ghi riêng. Bảo hành tra theo mã đơn.

### 6.2. Phiếu bảo hành

```mermaid
stateDiagram-v2
    [*] --> RECEIVED: Tiếp nhận máy
    RECEIVED --> PROCESSING: Bắt đầu kiểm tra/sửa
    RECEIVED --> REJECTED: Từ chối (lỗi người dùng, rơi vỡ, vào nước…)
    PROCESSING --> WAITING_PARTS: Chờ linh kiện
    WAITING_PARTS --> PROCESSING
    PROCESSING --> DONE: Đã xử lý xong
    DONE --> RETURNED: Khách đã nhận lại máy
    REJECTED --> RETURNED: Trả máy cho khách
    RETURNED --> [*]
```

- Mã phiếu: `BH` + `YYMMDD` + 4 số thứ tự trong ngày.
- Tạo phiếu khi máy hết hạn bảo hành vẫn được, nhưng phiếu được đánh dấu `isPaid = true` và có chi phí.
- Mỗi lần đổi trạng thái thì ghi lịch sử và gửi email cho khách.
- Kết quả xử lý có thể là *Sửa chữa* hoặc *Đổi máy mới*. Đổi máy mới thì serial cũ chuyển `DEFECTIVE`, chọn serial mới từ kho (`SOLD`), bảo hành **chuyển sang serial mới với ngày hết hạn giữ nguyên**.

---

## 7. Quản lý kho

### 7.1. Ba con số tồn kho của một biến thể

| Số liệu | Ý nghĩa |
|---|---|
| `stock` | Số hàng đang thực sự có trong kho |
| `reserved` | Số hàng đang giữ cho các đơn `PENDING`/`CONFIRMED` |
| `available = stock − reserved` | Số hàng còn bán được, hiển thị cho khách |

### 7.2. Bảng tác động

| Sự kiện | `stock` | `reserved` | Serial | `StockMovement` |
|---|---|---|---|---|
| Xác nhận phiếu nhập | +qty | | Tạo mới `IN_STOCK` | `IMPORT` |
| Đặt hàng | | +qty | | |
| Hủy đơn khi `PENDING`/`CONFIRMED` | | −qty | | |
| Chuyển `SHIPPING` | −qty | −qty | `IN_STOCK → SOLD` | `SALE` |
| Hủy từ `DELIVERY_FAILED` | +qty | | `SOLD → IN_STOCK` | `CANCEL_RETURN` |
| Đổi trả: nhập lại kho | +qty | | `SOLD → IN_STOCK` | `RETURN` |
| Đổi trả: hàng lỗi | | | `SOLD → DEFECTIVE` | |
| Phiếu điều chỉnh | ±qty | | Tùy chọn `DEFECTIVE` | `ADJUSTMENT` |

**Chống bán vượt tồn trên SQLite**
```sql
UPDATE ProductVariant
SET reserved = reserved + :qty
WHERE id = :id AND (stock - reserved) >= :qty;
-- số dòng bị ảnh hưởng = 0  →  hết hàng  →  rollback
```
Lệnh cập nhật có điều kiện này chạy đúng trên cả SQLite và PostgreSQL, không cần khóa dòng riêng.

### 7.3. Cảnh báo hết hàng
- `available ≤ lowStockThreshold` (theo biến thể, mặc định lấy từ cài đặt) thì hiện ở Dashboard và trang tồn kho.

---

## 8. Pre-order

1. Admin bật `preorder` cho sản phẩm, đặt ngày dự kiến có hàng và mức cọc.
2. Khách đặt trước: đơn có `type = PREORDER`, **không giữ hàng** (lúc này chưa có hàng), bắt buộc thanh toán cọc online (VNPay/MoMo). Hạn thanh toán cọc 24 giờ.
3. Hàng về: admin tạo phiếu nhập, sau đó bấm "Phân bổ hàng cho đơn đặt trước". Hệ thống giữ hàng cho các đơn đã cọc theo **thứ tự thời gian đặt**, đơn nào được giữ thì chuyển `CONFIRMED`.
4. Phần còn lại thanh toán theo COD khi giao.
5. Khách hủy đơn pre-order đã cọc: hoàn cọc (thủ công, ghi bản ghi `Refund`).

---

## 9. Trả góp (form đăng ký)

```
Khách gửi form → InstallmentRequest (NEW) → nhân viên gọi điện (CONTACTED)
  → đồng ý (APPROVED): nhân viên tạo đơn thay khách, ghi chú "Trả góp qua <công ty>"
  → không đủ điều kiện / khách đổi ý (REJECTED)
```

Ước tính trả mỗi tháng (hiển thị cho khách tham khảo):
```
Số tiền vay   = Giá sản phẩm − Trả trước
Trả mỗi tháng = ceil(Số tiền vay × (1 + lãi suất kỳ hạn) / Số tháng)
```

---

## 10. Giỏ hàng

- Giỏ lưu trong database (`Cart`, `CartItem`):
  - Khách vãng lai: `Cart.sessionId` lấy từ cookie `cartId` (UUID, sống 30 ngày).
  - Đã đăng nhập: `Cart.userId`.
- **Gộp giỏ khi đăng nhập:** với mỗi dòng ở giỏ khách, nếu giỏ tài khoản đã có cùng biến thể thì cộng số lượng (giới hạn bởi `available` và tối đa 5), chưa có thì chuyển dòng sang. Gộp xong thì xóa giỏ khách.
- Giỏ chỉ lưu `variantId` và `quantity`. **Giá luôn được tính lại** khi hiển thị.
- Giỏ khách không hoạt động quá 30 ngày thì bị dọn bởi job định kỳ.

---

## 11. Xác thực và tài khoản

| Luồng | Quy tắc |
|---|---|
| Đăng ký | Tạo `User` (role `CUSTOMER`), gửi email chứa token xác thực (hết hạn sau 24 giờ) |
| Đăng nhập sai | Đếm số lần sai liên tiếp. Đủ 5 lần thì `lockedUntil = now + 15 phút` |
| Quên mật khẩu | Token ngẫu nhiên 32 byte, **lưu dạng hash** trong DB, hết hạn sau 30 phút, dùng một lần. Đặt lại mật khẩu xong thì hủy mọi phiên đăng nhập khác |
| Google OAuth | Email Google trùng tài khoản đã xác thực thì liên kết vào tài khoản đó. Trùng tài khoản chưa xác thực thì yêu cầu đăng nhập bằng mật khẩu trước |
| Tài khoản bị khóa | `status = BLOCKED` thì từ chối đăng nhập và hủy phiên hiện có |
| Truy cập admin | Middleware chặn `/admin/**` nếu role là `CUSTOMER`. Mỗi API admin kiểm tra quyền chi tiết theo ma trận phân quyền |
