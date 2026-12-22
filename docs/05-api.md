# 05 — API

## 1. Nguyên tắc chung

- **Trang hiển thị** (Server Components) gọi thẳng tầng service (`src/server/services`), không đi qua HTTP.
- **Mọi thao tác ghi và mọi lời gọi từ client** đi qua REST API (Next.js Route Handlers) dưới `/api`. Dùng REST thay cho Server Actions để API rõ ràng, test được bằng HTTP và dùng lại được cho app di động sau này.
- Route handler chỉ làm 4 việc: **xác thực → kiểm tra quyền → validate bằng Zod → gọi service**. Logic nghiệp vụ nằm trong service.

### 1.1. Định dạng

- Request/response dạng JSON, ngoại trừ upload (`multipart/form-data`).
- Thời gian: chuỗi ISO 8601 (UTC).
- Tiền: số nguyên VND.

**Thành công**
```json
{ "data": { ... } }
```

**Danh sách có phân trang**
```json
{ "data": [ ... ], "meta": { "page": 1, "pageSize": 24, "total": 135, "totalPages": 6 } }
```

**Lỗi**
```json
{
  "error": {
    "code": "OUT_OF_STOCK",
    "message": "Một số sản phẩm không đủ hàng",
    "details": [{ "variantId": "clx...", "available": 1 }]
  }
}
```

### 1.2. Mã lỗi

| HTTP | `code` | Khi nào |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Dữ liệu sai định dạng. `details` là danh sách lỗi theo trường |
| 401 | `UNAUTHENTICATED` | Chưa đăng nhập |
| 403 | `FORBIDDEN` | Không đủ quyền |
| 404 | `NOT_FOUND` | |
| 409 | `CONFLICT` | Trùng dữ liệu (email, SKU, serial…) |
| 409 | `OUT_OF_STOCK` | Không đủ hàng |
| 409 | `PRICE_CHANGED` | Giá đã thay đổi so với lúc khách xem |
| 409 | `INVALID_TRANSITION` | Chuyển trạng thái không hợp lệ |
| 422 | `VOUCHER_INVALID` | Voucher không áp dụng được. `message` nêu lý do |
| 423 | `ACCOUNT_LOCKED` | Tài khoản bị khóa tạm hoặc bị chặn |
| 429 | `RATE_LIMITED` | Gọi quá nhiều lần |
| 500 | `INTERNAL_ERROR` | Lỗi không mong muốn (không lộ chi tiết ra ngoài) |

### 1.3. Xác thực và phân quyền

- Phiên đăng nhập do Auth.js quản lý qua cookie.
- Cột **Quyền** trong các bảng dưới:
  - `public`: ai cũng gọi được
  - `guest+`: khách vãng lai hoặc đã đăng nhập (giỏ hàng nhận diện qua cookie `cartId`)
  - `user`: khách đã đăng nhập
  - `admin:<quyền>`: tài khoản admin có quyền tương ứng (xem mục 4)

### 1.4. Phân trang, lọc, sắp xếp

- `?page=1&pageSize=24` (`pageSize` tối đa 100).
- `?sort=price_asc|price_desc|newest|bestseller|rating`.
- Lọc thông số: `?spec.ram=8,16&spec.screen_size=13-15.6` (danh sách giá trị cách nhau bằng dấu phẩy, khoảng số dùng `min-max`).

---

## 2. API storefront

### 2.1. Sản phẩm, danh mục

| Method | Endpoint | Quyền | Mô tả |
|---|---|---|---|
| GET | `/api/categories` | public | Cây danh mục đang bật |
| GET | `/api/categories/:slug/filters` | public | Bộ lọc khả dụng của danh mục: thương hiệu, khoảng giá, thông số `filterable` kèm danh sách giá trị và số lượng sản phẩm |
| GET | `/api/brands` | public | |
| GET | `/api/products` | public | Danh sách. Query: `category`, `brand`, `q`, `minPrice`, `maxPrice`, `rating`, `inStock`, `onSale`, `spec.*`, `sort`, `page` |
| GET | `/api/products/suggest?q=` | public | Gợi ý tìm kiếm, tối đa 6 kết quả |
| GET | `/api/products/:slug` | public | Chi tiết: biến thể, ảnh, thông số, combo, flash sale đang áp dụng |
| GET | `/api/products/:id/related` | public | Sản phẩm tương tự |
| GET | `/api/compare?ids=a,b,c` | public | Dữ liệu bảng so sánh (thông số `comparable`, đã gom nhóm) |
| GET | `/api/flash-sales/current` | public | Flash sale đang diễn ra và sắp diễn ra |
| GET | `/api/banners?position=` | public | |

**Ví dụ** `GET /api/products/iphone-16`
```json
{
  "data": {
    "id": "clx1", "name": "iPhone 16", "slug": "iphone-16",
    "brand": { "name": "Apple", "slug": "apple" },
    "images": [{ "url": "/uploads/...webp", "alt": "iPhone 16" }],
    "options": [
      { "name": "Dung lượng", "values": [{ "id": "o1", "value": "128GB" }, { "id": "o2", "value": "256GB" }] },
      { "name": "Màu", "values": [{ "id": "o3", "value": "Đen", "colorHex": "#1d1d1f" }] }
    ],
    "variants": [
      { "id": "v1", "sku": "IP16-128-BLK", "optionValueIds": ["o1", "o3"],
        "price": 19990000, "compareAtPrice": 22990000, "salePrice": null,
        "available": 12, "imageUrl": null }
    ],
    "specs": [
      { "group": "Màn hình", "items": [{ "label": "Kích thước", "value": "6.1 inch" }] }
    ],
    "warrantyMonths": 12, "preorder": false,
    "rating": { "avg": 4.7, "count": 128 }
  }
}
```

### 2.2. Đánh giá, hỏi đáp

| Method | Endpoint | Quyền | Mô tả |
|---|---|---|---|
| GET | `/api/products/:id/reviews` | public | Query: `rating`, `hasImages`, `page`. Kèm thống kê phân bố sao |
| POST | `/api/reviews` | user | `{ orderItemId, rating, content, images[] }` |
| GET | `/api/products/:id/questions` | public | Chỉ câu hỏi đã được trả lời |
| POST | `/api/products/:id/questions` | user | `{ content }`. Có rate limit |

### 2.3. Giỏ hàng

| Method | Endpoint | Quyền | Mô tả |
|---|---|---|---|
| GET | `/api/cart` | guest+ | Giỏ hàng đã tính giá, kèm `warnings` (đổi giá, hết hàng) |
| POST | `/api/cart/items` | guest+ | `{ variantId, quantity }`. Cộng dồn nếu đã có |
| PATCH | `/api/cart/items/:id` | guest+ | `{ quantity?, selected? }` |
| DELETE | `/api/cart/items/:id` | guest+ | |
| POST | `/api/cart/items/bulk` | guest+ | `{ items: [{ variantId, quantity }] }`. Dùng cho combo và mua lại |
| POST | `/api/cart/preview` | guest+ | `{ voucherCode?, provinceCode?, shippingMethod? }` → bảng tính tiền đầy đủ (xem mục 4 tài liệu 03) |

### 2.4. Thanh toán và đơn hàng

| Method | Endpoint | Quyền | Mô tả |
|---|---|---|---|
| POST | `/api/checkout` | guest+ | Tạo đơn (body ở dưới) |
| GET | `/api/payments/vnpay/ipn` | public | IPN VNPay (kiểm tra chữ ký) |
| POST | `/api/payments/momo/ipn` | public | IPN MoMo (kiểm tra chữ ký) |
| POST | `/api/orders/:code/pay` | guest+ | Tạo lại URL thanh toán cho đơn chưa thanh toán |
| POST | `/api/payments/dev/simulate` | public, **chỉ dev** | `{ orderCode, success }` giả lập IPN |
| GET | `/api/orders` | user | Đơn của tôi. Query: `status`, `page` |
| GET | `/api/orders/:code` | user | Chi tiết đơn của tôi |
| POST | `/api/orders/:code/cancel` | user | `{ reason }` |
| POST | `/api/orders/:code/reorder` | user | Thêm lại vào giỏ |
| POST | `/api/orders/lookup` | public | `{ code, phone }`. Có rate limit |

**`POST /api/checkout`**
```json
{
  "idempotencyKey": "8f6c...uuid",
  "email": "khach@example.com",
  "shippingAddress": {
    "fullName": "Nguyễn Văn A", "phone": "0912345678",
    "provinceCode": "01", "wardCode": "00004", "street": "12 Láng Hạ"
  },
  "addressId": null,
  "shippingMethod": "STANDARD",
  "paymentMethod": "VNPAY",
  "voucherCode": "TECH5",
  "vatInvoice": null,
  "note": "Giao giờ hành chính",
  "expectedTotal": 19780000
}
```
- Server tính lại tiền. Nếu khác `expectedTotal` thì trả `409 PRICE_CHANGED` kèm bảng tính mới để khách xác nhận lại.
- Phản hồi: `{ "data": { "orderCode": "SN261210A7K3Q", "paymentUrl": "https://sandbox.vnpayment.vn/..." } }` (`paymentUrl` = null với COD và chuyển khoản).

### 2.5. Tài khoản

| Method | Endpoint | Quyền | Mô tả |
|---|---|---|---|
| POST | `/api/auth/register` | public | `{ name, email, phone, password }` |
| POST | `/api/auth/verify-email` | public | `{ token }` |
| POST | `/api/auth/forgot-password` | public | `{ email }`. Luôn trả 200 để không lộ email nào đã đăng ký |
| POST | `/api/auth/reset-password` | public | `{ token, password }` |
| * | `/api/auth/[...nextauth]` | public | Đăng nhập, đăng xuất, OAuth (Auth.js) |
| GET / PATCH | `/api/me` | user | Hồ sơ |
| POST | `/api/me/password` | user | `{ currentPassword, newPassword }` |
| GET / POST | `/api/me/addresses` | user | |
| PATCH / DELETE | `/api/me/addresses/:id` | user | |
| GET | `/api/me/wishlist` | user | |
| PUT / DELETE | `/api/me/wishlist/:productId` | user | Thêm / bỏ |
| GET | `/api/me/warranties` | user | Thiết bị và bảo hành của tôi |
| GET / POST | `/api/me/returns` | user | Yêu cầu đổi trả |
| POST | `/api/me/returns/:code/cancel` | user | |
| GET | `/api/me/notifications` | user | |
| POST | `/api/me/notifications/read` | user | `{ ids[] }` hoặc `{ all: true }` |

### 2.6. Tiện ích khác

| Method | Endpoint | Quyền | Mô tả |
|---|---|---|---|
| GET | `/api/warranty/lookup?serial=` | public | Tra bảo hành. Có rate limit |
| POST | `/api/installments` | public | Đăng ký trả góp. Có rate limit |
| POST | `/api/installments/estimate` | public | `{ price, downPayment, termMonths }` → số tiền mỗi tháng |
| POST | `/api/contact` | public | Form liên hệ |
| GET | `/api/locations/provinces` | public | |
| GET | `/api/locations/provinces/:code/wards` | public | |
| POST | `/api/uploads` | user | Ảnh đánh giá / đổi trả. Tối đa 5 file, 5MB mỗi file |

---

## 3. API admin

Tiền tố `/api/admin`. Mọi endpoint đều kiểm tra quyền và ghi `AuditLog` khi có thay đổi dữ liệu.

| Nhóm | Endpoint | Quyền |
|---|---|---|
| **Dashboard** | `GET /dashboard/summary?from&to` · `GET /dashboard/revenue?from&to&groupBy=day\|week\|month` · `GET /dashboard/top-products` · `GET /dashboard/top-customers` · `GET /dashboard/alerts` | `dashboard:view` (doanh thu cần thêm `report:revenue`) |
| **Báo cáo** | `GET /reports/sales?groupBy=category\|brand\|payment` · `GET /reports/vouchers` · `GET /reports/:type/export` | `report:view` |
| **Sản phẩm** | `GET, POST /products` · `GET, PATCH, DELETE /products/:id` · `POST /products/bulk` (ẩn/hiện/xóa/gắn nhãn) · `POST /products/:id/variants/generate` · `PUT /products/:id/variants` · `PUT /products/:id/specs` · `PUT /products/:id/images` (thứ tự, ảnh chính) | `product:view`, `product:manage` |
| **Nhập/xuất** | `GET /products/export` · `POST /products/import` (trả về lỗi theo dòng, `?dryRun=true` để chỉ kiểm tra) | `product:manage` |
| **Danh mục** | `GET, POST /categories` · `PATCH, DELETE /categories/:id` · `PUT /categories/reorder` | `product:manage` |
| **Thông số** | `GET, POST /categories/:id/spec-groups` · `PATCH, DELETE /spec-groups/:id` · `POST /spec-groups/:id/specs` · `PATCH, DELETE /specs/:id` | `product:manage` |
| **Thương hiệu** | `GET, POST /brands` · `PATCH, DELETE /brands/:id` | `product:manage` |
| **Upload** | `POST /uploads` | admin bất kỳ |
| **Kho** | `GET /inventory?filter=low\|out` · `GET /inventory/:variantId/movements` · `GET, POST /stock-receipts` · `GET, PATCH /stock-receipts/:id` · `POST /stock-receipts/:id/confirm` · `GET, POST /suppliers` | `inventory:view`, `inventory:manage` |
| **Serial** | `GET /serials?q&status&variantId` · `GET /serials/:serial` · `GET /variants/:id/available-serials` | `inventory:view` |
| **Đơn hàng** | `GET /orders` · `GET /orders/:id` · `POST /orders/:id/transition` · `POST /orders/:id/confirm-payment` · `PATCH /orders/:id/note` · `GET /orders/print?ids=` · `POST /orders/:id/allocate-preorder` | `order:view`, `order:manage`, `order:ship` |
| **Đổi trả** | `GET /returns` · `GET /returns/:id` · `POST /returns/:id/transition` | `return:manage` (nhận hàng: `return:receive`) |
| **Bảo hành** | `GET, POST /warranty-tickets` · `GET /warranty-tickets/:id` · `POST /warranty-tickets/:id/transition` · `GET /warranty-tickets/:id/print` | `warranty:manage` |
| **Khách hàng** | `GET /customers` · `GET /customers/:id` · `POST /customers/:id/block` · `POST /customers/:id/unblock` | `customer:manage` |
| **Banner** | `GET, POST /banners` · `PATCH, DELETE /banners/:id` | `marketing:manage` |
| **Voucher** | `GET, POST /vouchers` · `PATCH, DELETE /vouchers/:id` · `GET /vouchers/:id/usages` | `marketing:manage` |
| **Flash sale** | `GET, POST /flash-sales` · `PATCH, DELETE /flash-sales/:id` | `marketing:manage` |
| **Combo** | `GET, POST /combos` · `PATCH, DELETE /combos/:id` | `marketing:manage` |
| **Trả góp** | `GET /installments` · `PATCH /installments/:id` | `sales:manage` |
| **Đánh giá** | `GET /reviews` · `POST /reviews/:id/approve` · `POST /reviews/:id/hide` · `POST /reviews/:id/reply` | `content:moderate` |
| **Hỏi đáp** | `GET /questions` · `POST /questions/:id/answer` · `POST /questions/:id/hide` | `content:moderate` |
| **Trang tĩnh** | `GET /pages` · `PUT /pages/:slug` | `content:manage` |
| **Liên hệ** | `GET /contacts` · `PATCH /contacts/:id` | `sales:manage` |
| **Cài đặt** | `GET /settings` · `PUT /settings/:key` | `settings:manage` |
| **Nhân viên** | `GET, POST /staff` · `PATCH /staff/:id` · `POST /staff/:id/reset-password` | `staff:manage` |
| **Nhật ký** | `GET /audit-logs?actorId&entityType&entityId&from&to` | `audit:view` |

**Ví dụ** `POST /api/admin/orders/:id/transition`
```json
{
  "to": "SHIPPING",
  "note": "Giao GHN",
  "carrier": "GHN",
  "trackingCode": "GHN123456",
  "serials": [{ "orderItemId": "oi1", "serialIds": ["s1"] }]
}
```
Lỗi có thể gặp: `INVALID_TRANSITION`, `VALIDATION_ERROR` (thiếu serial hoặc serial không ở trạng thái `IN_STOCK`), `FORBIDDEN`.

---

## 4. Danh sách quyền

Quyền gán theo vai trò trong code (`src/lib/permissions.ts` — file thuần, client dùng để ẩn/hiện menu, server dùng trong `requirePermission()`), không lưu trong database.

| Quyền | SUPER_ADMIN | MANAGER | SALES | WAREHOUSE |
|---|:-:|:-:|:-:|:-:|
| `dashboard:view` | ✅ | ✅ | ✅ | |
| `report:view`, `report:revenue` | ✅ | ✅ | | |
| `product:view` | ✅ | ✅ | ✅ | ✅ |
| `product:manage` | ✅ | ✅ | | |
| `inventory:view` | ✅ | ✅ | ✅ | ✅ |
| `inventory:manage` | ✅ | ✅ | | ✅ |
| `order:view` | ✅ | ✅ | ✅ | ✅ |
| `order:manage` (xác nhận, hủy, thanh toán) | ✅ | ✅ | ✅ | |
| `order:ship` (giao hàng, chọn serial) | ✅ | ✅ | ✅ | ✅ |
| `return:manage` | ✅ | ✅ | ✅ | |
| `return:receive` | ✅ | ✅ | ✅ | ✅ |
| `warranty:view` | ✅ | ✅ | ✅ | ✅ |
| `warranty:manage` | ✅ | ✅ | | ✅ |
| `customer:manage` | ✅ | ✅ | ✅ | |
| `marketing:manage` | ✅ | ✅ | | |
| `sales:manage` (trả góp, liên hệ) | ✅ | ✅ | ✅ | |
| `content:moderate` (đánh giá, hỏi đáp) | ✅ | ✅ | ✅ | |
| `content:manage` (trang tĩnh) | ✅ | ✅ | | |
| `settings:manage` | ✅ | | | |
| `staff:manage` | ✅ | | | |
| `audit:view` | ✅ | ✅ | | |

---

## 5. Rate limit

| Endpoint | Giới hạn |
|---|---|
| Đăng nhập | 10 lần / 15 phút / IP (cộng với khóa tài khoản sau 5 lần sai) |
| Đăng ký, quên mật khẩu | 5 lần / giờ / IP |
| Tra cứu đơn, tra bảo hành | 10 lần / phút / IP |
| Đặt câu hỏi, gửi đánh giá, liên hệ, trả góp | 5 lần / 10 phút / người dùng hoặc IP |
| Checkout | 10 lần / phút / phiên |

Vượt giới hạn: trả `429` kèm header `Retry-After`.
