# 04 — Thiết kế database

- **Database:** SQLite (file `prisma/dev.db`), quản lý bằng Prisma.
- **Mục tiêu:** chuyển sang PostgreSQL chỉ bằng cách đổi `provider` và chạy lại migration.

## 1. Quy ước

| Quy ước | Chi tiết |
|---|---|
| Khóa chính | `id String @id @default(cuid())` |
| Tên bảng/cột | Model PascalCase, cột camelCase (mặc định của Prisma) |
| Thời gian | Mọi bảng có `createdAt`, bảng có sửa thì thêm `updatedAt @updatedAt`. Lưu UTC, hiển thị giờ `Asia/Ho_Chi_Minh` |
| Tiền | `Int` (VND) |
| Enum | `String` + hằng số TypeScript + Zod (xem mục 5) |
| Dữ liệu linh hoạt | `String` chứa JSON, parse và validate bằng Zod khi đọc |
| Xóa mềm | `deletedAt DateTime?` cho `User`, `Product`, `Category`, `Brand` |
| Slug | `String @unique`, chữ thường không dấu, nối bằng `-` |

> **Tại sao không dùng `enum` và `Json` của Prisma?** Hỗ trợ của Prisma cho hai kiểu này trên SQLite khác nhau giữa các phiên bản. Dùng `String` thì schema chạy giống hệt trên SQLite và PostgreSQL. Khi chuyển sang PostgreSQL có thể đổi sang `enum`/`Json` thật nếu muốn.

## 2. Sơ đồ quan hệ (ERD)

### 2.1. Sản phẩm và danh mục

```mermaid
erDiagram
    Category ||--o{ Category : "cha-con"
    Category ||--o{ Product : chứa
    Category ||--o{ SpecGroup : "có bộ thông số"
    SpecGroup ||--o{ SpecDefinition : gồm
    Brand ||--o{ Product : sản_xuất
    Product ||--o{ ProductImage : có
    Product ||--o{ ProductOption : "trục biến thể"
    ProductOption ||--o{ ProductOptionValue : "giá trị"
    Product ||--o{ ProductVariant : có
    ProductVariant ||--o{ VariantOptionValue : ""
    ProductOptionValue ||--o{ VariantOptionValue : ""
    Product ||--o{ ProductSpecValue : "thông số"
    SpecDefinition ||--o{ ProductSpecValue : ""
```

### 2.2. Kho và serial

```mermaid
erDiagram
    ProductVariant ||--o{ StockMovement : "lịch sử"
    ProductVariant ||--o{ SerialNumber : có
    StockReceipt ||--o{ StockReceiptItem : gồm
    StockReceiptItem }o--|| ProductVariant : ""
    StockReceipt ||--o{ SerialNumber : "nhập vào"
    Supplier ||--o{ StockReceipt : cung_cấp
```

### 2.3. Người dùng, giỏ hàng, đơn hàng

```mermaid
erDiagram
    User ||--o{ Address : có
    User ||--o| Cart : có
    Cart ||--o{ CartItem : gồm
    CartItem }o--|| ProductVariant : ""
    User ||--o{ Order : đặt
    Order ||--o{ OrderItem : gồm
    OrderItem }o--|| ProductVariant : ""
    OrderItem ||--o{ OrderItemSerial : "giao serial"
    OrderItemSerial }o--|| SerialNumber : ""
    Order ||--o{ OrderStatusHistory : "lịch sử"
    Order ||--o{ Payment : "thanh toán"
    Order ||--o{ Refund : "hoàn tiền"
    Order }o--o| Voucher : "dùng mã"
    Order ||--o{ ReturnRequest : "đổi trả"
    ReturnRequest ||--o{ ReturnItem : gồm
```

### 2.4. Bảo hành, marketing, nội dung

```mermaid
erDiagram
    SerialNumber ||--o| Warranty : "bảo hành"
    Warranty ||--o{ WarrantyTicket : "phiếu"
    WarrantyTicket ||--o{ WarrantyTicketHistory : "lịch sử"
    Voucher ||--o{ VoucherUsage : "lượt dùng"
    FlashSale ||--o{ FlashSaleItem : gồm
    FlashSaleItem }o--|| ProductVariant : ""
    Combo ||--o{ ComboItem : "phụ kiện"
    Product ||--o{ Combo : "sản phẩm chính"
    Product ||--o{ Review : "đánh giá"
    Product ||--o{ Question : "hỏi đáp"
    User ||--o{ Review : viết
    User ||--o{ Wishlist : thích
```

## 3. Mô tả bảng

Ký hiệu: **PK** khóa chính · **FK** khóa ngoại · **UQ** duy nhất · **IX** có index · `?` cho phép null.

### 3.1. Người dùng

**User**
| Cột | Kiểu | Ghi chú |
|---|---|---|
| id | String PK | |
| email | String UQ | Lưu chữ thường |
| emailVerifiedAt | DateTime? | |
| passwordHash | String? | null nếu chỉ đăng nhập bằng Google |
| name | String | |
| phone | String? IX | |
| avatarUrl | String? | |
| birthday | DateTime? | |
| gender | String? | `MALE` `FEMALE` `OTHER` |
| role | String | `CUSTOMER` `SUPER_ADMIN` `MANAGER` `SALES` `WAREHOUSE` |
| status | String | `ACTIVE` `BLOCKED` |
| failedLoginCount | Int | mặc định 0 |
| sessionVersion | Int | mặc định 0. Tăng lên để vô hiệu mọi phiên đăng nhập |
| lockedUntil | DateTime? | |
| deletedAt | DateTime? | |

**Account**: tài khoản OAuth (Google), cấu trúc theo Auth.js.

> Phiên đăng nhập dùng **JWT** (bắt buộc với đăng nhập bằng mật khẩu trong Auth.js), nên không có bảng `Session`. Để hủy mọi phiên của một người dùng (đặt lại mật khẩu, khóa tài khoản), `User` có cột `sessionVersion`: tăng số này thì mọi JWT cũ không còn hợp lệ, vì `getCurrentUser()` luôn so với giá trị trong DB.

**EmailVerificationToken**: `id`, `userId` FK, `tokenHash` UQ, `expiresAt`, `usedAt?`.

**PasswordResetToken**: `id`, `userId` FK, `tokenHash` UQ, `expiresAt`, `usedAt?`.

**Address**
| Cột | Kiểu | Ghi chú |
|---|---|---|
| id | String PK | |
| userId | FK → User, IX | |
| fullName, phone | String | |
| provinceCode, provinceName | String | Mã theo danh mục hành chính |
| wardCode, wardName | String | |
| street | String | Số nhà, tên đường |
| isDefault | Boolean | Mỗi user chỉ một địa chỉ mặc định (đảm bảo ở tầng service) |

> Danh mục tỉnh/thành và phường/xã lưu trong file JSON tĩnh `data/vn-units.json`, không lưu trong database.

### 3.2. Danh mục, thương hiệu, thông số

**Category**: `id`, `parentId?` FK self, `name`, `slug` UQ, `description?`, `imageUrl?`, `icon?`, `sortOrder`, `isActive`, `metaTitle?`, `metaDescription?`, `deletedAt?`.

**Brand**: `id`, `name` UQ, `slug` UQ, `logoUrl?`, `description?`, `isActive`, `deletedAt?`.

**SpecGroup**: `id`, `categoryId` FK (danh mục gốc), `name` (vd "Màn hình"), `sortOrder`.

**SpecDefinition**
| Cột | Kiểu | Ghi chú |
|---|---|---|
| id | String PK | |
| groupId | FK → SpecGroup | |
| key | String | vd `ram`. UQ cùng `groupId` |
| label | String | vd "RAM" |
| type | String | `TEXT` `NUMBER` `SELECT` `BOOLEAN` |
| unit | String? | `GB`, `inch`, `mAh` |
| options | String? | JSON mảng lựa chọn (cho `SELECT`) |
| filterable | Boolean | Dùng làm bộ lọc |
| comparable | Boolean | Hiện khi so sánh |
| sortOrder | Int | |

**ProductSpecValue**
| Cột | Kiểu | Ghi chú |
|---|---|---|
| id | String PK | |
| productId | FK → Product | UQ (`productId`, `specId`) |
| specId | FK → SpecDefinition | IX |
| valueText | String? | Cho `TEXT`, `SELECT`, `BOOLEAN` ("true"/"false") |
| valueNumber | Float? | Cho `NUMBER`, để lọc theo khoảng. IX (`specId`, `valueNumber`) |

### 3.3. Sản phẩm

**Product**
| Cột | Kiểu | Ghi chú |
|---|---|---|
| id | String PK | |
| name | String | |
| slug | String UQ | |
| categoryId | FK → Category, IX | |
| brandId | FK → Brand, IX | |
| shortDescription | String? | |
| description | String? | HTML rich text, làm sạch trước khi lưu |
| keywords | String? | |
| searchText | String IX | Tên + thương hiệu + từ khóa + SKU, **bỏ dấu, chữ thường**. Cập nhật mỗi lần lưu |
| status | String IX | `DRAFT` `ACTIVE` `HIDDEN` |
| tags | String | JSON mảng: `HOT`, `NEW`, `INSTALLMENT_0` |
| warrantyMonths | Int | mặc định 12 |
| trackSerial | Boolean | |
| preorder | Boolean | |
| preorderEta | DateTime? | |
| preorderDepositType | String? | `FIXED` `PERCENT` |
| preorderDepositValue | Int? | |
| minPrice, maxPrice | Int IX | Giá thấp/cao nhất trong các biến thể đang bật. Tính lại khi lưu biến thể, dùng để lọc và sắp xếp |
| ratingAvg | Float | Tính lại khi duyệt đánh giá |
| ratingCount | Int | |
| soldCount | Int IX | Tăng khi đơn `COMPLETED` |
| isFeatured | Boolean | |
| metaTitle?, metaDescription? | String? | |
| deletedAt | DateTime? | |

**ProductImage**: `id`, `productId` FK, `url`, `alt?`, `sortOrder`, `isPrimary`.

**ProductOption**: `id`, `productId` FK, `name` (vd "Dung lượng"), `sortOrder`.

**ProductOptionValue**: `id`, `optionId` FK, `value` (vd "256GB"), `colorHex?` (cho trục màu), `sortOrder`.

**ProductVariant**
| Cột | Kiểu | Ghi chú |
|---|---|---|
| id | String PK | |
| productId | FK → Product, IX | |
| sku | String UQ | |
| name | String | Ghép từ giá trị các trục, vd "256GB / Titan Đen" |
| price | Int | Giá bán |
| compareAtPrice | Int? | Giá gốc (gạch ngang) |
| costPrice | Int? | Giá vốn bình quân, chỉ admin thấy |
| stock | Int | ≥ 0 |
| reserved | Int | ≥ 0, ≤ stock (trừ pre-order) |
| lowStockThreshold | Int? | null thì dùng giá trị trong cài đặt |
| imageUrl | String? | Ảnh riêng của biến thể |
| isActive | Boolean | |
| isDefault | Boolean | |

**VariantOptionValue**: `variantId` FK, `optionValueId` FK, PK ghép (`variantId`, `optionValueId`).

### 3.4. Kho

**Supplier**: `id`, `name`, `phone?`, `email?`, `address?`, `note?`.

**StockReceipt** (phiếu nhập và phiếu điều chỉnh)
| Cột | Kiểu | Ghi chú |
|---|---|---|
| id | String PK | |
| code | String UQ | `PN...` hoặc `DC...` |
| type | String | `IMPORT` `ADJUSTMENT` |
| supplierId | FK? → Supplier | |
| status | String | `DRAFT` `CONFIRMED` |
| note | String? | |
| createdById | FK → User | |
| confirmedAt | DateTime? | |

**StockReceiptItem**: `id`, `receiptId` FK, `variantId` FK, `quantity` (âm khi điều chỉnh giảm), `unitCost?`, `reason?`.

**StockMovement**
| Cột | Kiểu | Ghi chú |
|---|---|---|
| id | String PK | |
| variantId | FK, IX | |
| type | String | `IMPORT` `SALE` `CANCEL_RETURN` `RETURN` `ADJUSTMENT` |
| quantity | Int | ± |
| stockAfter | Int | |
| refType, refId | String? | Chứng từ liên quan (`ORDER`, `RECEIPT`, `RETURN`) |
| createdById | FK? → User | |
| createdAt | DateTime IX | |

**SerialNumber**
| Cột | Kiểu | Ghi chú |
|---|---|---|
| id | String PK | |
| serial | String UQ | Serial hoặc IMEI, chữ in hoa |
| variantId | FK, IX | |
| status | String IX | `IN_STOCK` `RESERVED` `SOLD` `RETURNED` `DEFECTIVE` |
| receiptId | FK? → StockReceipt | |

### 3.5. Giỏ hàng, wishlist

**Cart**: `id`, `userId?` FK UQ, `sessionId?` UQ, `updatedAt`.

**CartItem**: `id`, `cartId` FK, `variantId` FK, `quantity`, `selected` Boolean, `lastSeenPrice` Int? (giá lúc khách xem gần nhất — để báo "giá đã thay đổi" một lần). UQ (`cartId`, `variantId`).

**Wishlist**: `userId` FK, `productId` FK, `createdAt`. PK ghép.

### 3.6. Đơn hàng

**Order**
| Cột | Kiểu | Ghi chú |
|---|---|---|
| id | String PK | |
| code | String UQ | `SN261210A7K3Q` |
| type | String | `NORMAL` `PREORDER` `EXCHANGE` |
| userId | FK? → User, IX | null với khách vãng lai |
| email | String | |
| status | String IX | Xem [03 mục 2.1](03-luong-nghiep-vu.md#21-trạng-thái-xử-lý-status) |
| paymentStatus | String IX | `UNPAID` `PAID` `FAILED` `PARTIALLY_REFUNDED` `REFUNDED` |
| paymentMethod | String | `COD` `BANK_TRANSFER` `VNPAY` `MOMO` |
| shippingMethod | String | `STANDARD` `EXPRESS` |
| shippingAddress | String | JSON snapshot: họ tên, SĐT, tỉnh, phường, đường |
| shippingPhone | String IX | Tách riêng để tra cứu đơn |
| subtotal | Int | |
| comboDiscount | Int | |
| voucherDiscount | Int | |
| shippingFee | Int | |
| total | Int | |
| depositAmount | Int? | Tiền cọc (pre-order) |
| voucherId | FK? → Voucher | |
| voucherCode | String? | Snapshot |
| vatInvoice | String? | JSON: tên công ty, MST, địa chỉ |
| customerNote | String? | |
| internalNote | String? | |
| carrier, trackingCode | String? | |
| cancelReason | String? | |
| idempotencyKey | String? UQ | |
| parentReturnId | FK? → ReturnRequest | Với đơn `EXCHANGE` |
| paymentDueAt | DateTime? | Hạn thanh toán online |
| confirmedAt, shippedAt, deliveredAt, cancelledAt | DateTime? | |
| createdAt | DateTime IX | |

**OrderItem**
| Cột | Kiểu | Ghi chú |
|---|---|---|
| id | String PK | |
| orderId | FK, IX | |
| variantId | FK? → ProductVariant | |
| productId | String | Snapshot |
| productName, variantName, sku, imageUrl | String | Snapshot |
| unitPrice | Int | Giá thực tế áp dụng (có thể là giá flash sale) |
| quantity | Int | |
| lineTotal | Int | |
| discountAllocated | Int | Phần giảm giá phân bổ cho dòng này |
| flashSaleItemId | String? | |
| warrantyMonths | Int | Snapshot |
| returnedQuantity | Int | mặc định 0 |

**OrderItemSerial**: `orderItemId` FK, `serialId` FK UQ. PK ghép.

**OrderStatusHistory**: `id`, `orderId` FK IX, `fromStatus?`, `toStatus`, `note?`, `actorId?` FK → User, `createdAt`.

**Payment**
| Cột | Kiểu | Ghi chú |
|---|---|---|
| id | String PK | |
| orderId | FK, IX | |
| method | String | |
| amount | Int | |
| status | String | `PENDING` `SUCCESS` `FAILED` |
| providerTxnId | String? UQ | Mã giao dịch phía cổng thanh toán |
| rawResponse | String? | JSON đầy đủ |
| paidAt | DateTime? | |

**Refund**: `id`, `orderId` FK, `returnRequestId?` FK, `amount`, `method` (`BANK_TRANSFER` `GATEWAY` `CASH`), `note?`, `createdById` FK, `createdAt`.

### 3.7. Đổi trả

**ReturnRequest**
| Cột | Kiểu | Ghi chú |
|---|---|---|
| id | String PK | |
| code | String UQ | `DT...` |
| orderId | FK, IX | |
| userId | FK? | |
| type | String | `EXCHANGE` `REFUND` |
| status | String IX | `REQUESTED` `APPROVED` `REJECTED` `RECEIVED` `COMPLETED` `CANCELLED` |
| reason | String | |
| description | String? | |
| images | String | JSON mảng URL |
| rejectReason | String? | |
| refundShipping | Boolean | |

**ReturnItem**: `id`, `returnId` FK, `orderItemId` FK, `quantity`, `serialId?` FK, `condition?` (`RESTOCK` `DEFECTIVE`).

### 3.8. Bảo hành

**Warranty**: `id`, `serialId` FK UQ, `orderItemId` FK, `productName` (snapshot), `startDate`, `endDate` IX, `isVoid` Boolean.

**WarrantyTicket**
| Cột | Kiểu | Ghi chú |
|---|---|---|
| id | String PK | |
| code | String UQ | `BH2612100001` |
| warrantyId | FK? | null nếu máy không mua tại shop |
| serial | String IX | |
| customerName, customerPhone | String | |
| issue | String | Mô tả lỗi |
| deviceCondition | String? | |
| accessories | String? | |
| images | String | JSON |
| status | String IX | `RECEIVED` `PROCESSING` `WAITING_PARTS` `DONE` `RETURNED` `REJECTED` |
| resolution | String? | `REPAIR` `REPLACE` |
| isPaid | Boolean | Sửa ngoài bảo hành |
| cost | Int? | |
| expectedReturnAt | DateTime? | |
| createdById | FK → User | |

**WarrantyTicketHistory**: `id`, `ticketId` FK, `fromStatus?`, `toStatus`, `note?`, `actorId` FK, `createdAt`.

### 3.9. Marketing

**Voucher**
| Cột | Kiểu | Ghi chú |
|---|---|---|
| id | String PK | |
| code | String UQ | In hoa |
| description | String? | |
| type | String | `PERCENT` `FIXED` `FREESHIP` |
| value | Int | % (1–100) hoặc số tiền |
| maxDiscount | Int? | |
| minOrderValue | Int | |
| scope | String | `ALL` `CATEGORY` `PRODUCT` |
| scopeIds | String | JSON mảng id |
| applyToSaleItems | Boolean | |
| usageLimit | Int? | null = không giới hạn |
| usedCount | Int | |
| perUserLimit | Int | mặc định 1 |
| startsAt, endsAt | DateTime | |
| isActive | Boolean | |

**VoucherUsage**: `id`, `voucherId` FK, `userId?` FK, `orderId` FK UQ, `phone` (đếm lượt dùng cho khách vãng lai), `discount`, `createdAt`.

**FlashSale**: `id`, `name`, `startsAt` IX, `endsAt` IX, `isActive`.

**FlashSaleItem**: `id`, `flashSaleId` FK, `variantId` FK, `salePrice`, `quota`, `soldCount`. UQ (`flashSaleId`, `variantId`).

**Combo**: `id`, `name`, `mainProductId` FK, `startsAt?`, `endsAt?`, `isActive`.

**ComboItem**: `id`, `comboId` FK, `productId` FK, `discountAmount`.

**Banner**: `id`, `position` (`HOME_SLIDER` `HOME_SIDE` `CATEGORY`), `title`, `imageUrl`, `mobileImageUrl?`, `link?`, `categoryId?`, `startsAt?`, `endsAt?`, `sortOrder`, `isActive`.

**InstallmentRequest**: `id`, `fullName`, `phone`, `idNumber?`, `variantId` FK, `price`, `downPayment`, `termMonths`, `monthlyEstimate`, `status` (`NEW` `CONTACTED` `APPROVED` `REJECTED`), `note?`, `handledById?`.

### 3.10. Nội dung và tương tác

**Review**
| Cột | Kiểu | Ghi chú |
|---|---|---|
| id | String PK | |
| productId | FK, IX | |
| userId | FK | |
| orderItemId | FK UQ | Mỗi dòng đơn chỉ đánh giá một lần |
| rating | Int | 1–5 |
| content | String | |
| images | String | JSON |
| status | String IX | `PENDING` `APPROVED` `HIDDEN` |
| reply | String? | |
| repliedAt | DateTime? | |

**Question**: `id`, `productId` FK IX, `userId` FK, `content`, `answer?`, `answeredById?`, `answeredAt?`, `status` (`PENDING` `ANSWERED` `HIDDEN`).

**Notification**: `id`, `userId` FK IX, `type`, `title`, `body`, `link?`, `readAt?`, `createdAt`.

**Page**: `id`, `slug` UQ, `title`, `content` (HTML), `metaTitle?`, `metaDescription?`, `isPublished`.

**ContactMessage**: `id`, `name`, `email`, `phone?`, `subject`, `message`, `status` (`NEW` `HANDLED`).

### 3.11. Hệ thống

**Setting**: `key` PK, `value` (JSON). Các key: `shop`, `shipping`, `payment`, `installment`, `inventory`, `order`.

**AuditLog**
| Cột | Kiểu | Ghi chú |
|---|---|---|
| id | String PK | |
| actorId | FK → User, IX | |
| action | String | `CREATE` `UPDATE` `DELETE` `STATUS_CHANGE` `LOGIN` … |
| entityType | String IX | `Product`, `Order`… |
| entityId | String IX | |
| before, after | String? | JSON |
| ip | String? | |
| createdAt | DateTime IX | |

**IdempotencyKey**: `key` PK, `orderId`, `createdAt` (dọn sau 24 giờ).

**RateLimit**: `key` PK (vd `login:ip:1.2.3.4`), `count`, `resetAt`. Dùng tạm cho môi trường test. Khi lên production thì chuyển sang Redis.

## 4. Index quan trọng

| Bảng | Index | Phục vụ |
|---|---|---|
| Product | (`status`, `categoryId`, `deletedAt`) | Trang danh mục |
| Product | `minPrice`, `soldCount`, `createdAt`, `ratingAvg` | Sắp xếp |
| Product | `searchText` | Tìm kiếm (`LIKE '%x%'` không dùng được index, nhưng ổn với vài nghìn sản phẩm) |
| ProductSpecValue | (`specId`, `valueText`), (`specId`, `valueNumber`) | Lọc theo thông số |
| Order | (`status`, `createdAt`), (`userId`, `createdAt`), `shippingPhone` | Danh sách đơn, tra cứu |
| StockMovement | (`variantId`, `createdAt`) | Lịch sử kho |
| SerialNumber | `serial` UQ, (`variantId`, `status`) | Tra bảo hành, chọn serial khi giao |

> Khi chuyển sang PostgreSQL và số sản phẩm lớn: thêm extension `pg_trgm` (hoặc `unaccent` + full-text search) cho cột `searchText`.

## 5. Hằng số trạng thái

Tất cả nằm trong `src/lib/constants.ts`, ví dụ:

```ts
export const ORDER_STATUS = [
  'PENDING', 'CONFIRMED', 'SHIPPING', 'DELIVERY_FAILED',
  'COMPLETED', 'CANCELLED', 'RETURNED',
] as const;
export type OrderStatus = (typeof ORDER_STATUS)[number];
export const orderStatusSchema = z.enum(ORDER_STATUS);
```

Không bao giờ ghi một chuỗi trạng thái "tự do" vào database. Mọi giá trị đều đi qua schema Zod tương ứng.

## 6. Ví dụ dữ liệu thông số

Danh mục **Laptop**:

| Nhóm | key | label | type | unit | filterable | comparable |
|---|---|---|---|---|:-:|:-:|
| Hiệu năng | `cpu` | CPU | SELECT | | ✅ | ✅ |
| Hiệu năng | `ram` | RAM | NUMBER | GB | ✅ | ✅ |
| Hiệu năng | `gpu` | Card đồ họa | TEXT | | | ✅ |
| Lưu trữ | `storage` | Ổ cứng | NUMBER | GB | ✅ | ✅ |
| Màn hình | `screen_size` | Kích thước | NUMBER | inch | ✅ | ✅ |
| Màn hình | `resolution` | Độ phân giải | SELECT | | | ✅ |
| Màn hình | `refresh_rate` | Tần số quét | NUMBER | Hz | ✅ | ✅ |
| Pin | `battery` | Pin | TEXT | Wh | | ✅ |
| Khác | `weight` | Trọng lượng | NUMBER | kg | | ✅ |
| Khác | `os` | Hệ điều hành | SELECT | | ✅ | ✅ |

> Thông số khác nhau giữa các biến thể (vd dung lượng của điện thoại) **đã nằm ở trục biến thể**, không khai báo lại trong thông số sản phẩm. Khi lọc theo "Bộ nhớ trong", hệ thống tìm trong `ProductOptionValue` của trục có tên tương ứng.

## 7. Chuyển sang PostgreSQL

1. Đổi `datasource db { provider = "postgresql" }` và `DATABASE_URL`.
2. Xóa thư mục `prisma/migrations`, chạy `prisma migrate dev --name init`.
3. Chạy lại seed hoặc dùng script chuyển dữ liệu `scripts/sqlite-to-pg.ts` (sẽ viết khi cần).
4. Tùy chọn: chuyển các cột trạng thái sang `enum`, cột JSON sang `Json`, thêm `pg_trgm` cho tìm kiếm, chuyển `RateLimit` sang Redis.
