# 01 — Tổng quan dự án ShopNow

## 1. Giới thiệu

**ShopNow** là website thương mại điện tử bán **sản phẩm công nghệ**: điện thoại, laptop, máy tính bảng, đồng hồ thông minh, tai nghe, phụ kiện.

Hệ thống gồm hai phần:

- **Storefront** — trang dành cho khách hàng: xem, so sánh, mua sản phẩm, theo dõi đơn hàng và bảo hành.
- **Admin** — trang quản trị dành cho chủ shop và nhân viên: quản lý sản phẩm, kho, đơn hàng, khuyến mãi, bảo hành, báo cáo.

## 2. Mục tiêu

| Mục tiêu | Mô tả |
|---|---|
| Bán hàng trực tuyến | Khách tìm được sản phẩm, đặt hàng và thanh toán trọn vẹn trên website |
| Phù hợp hàng công nghệ | Thông số kỹ thuật có cấu trúc, lọc theo cấu hình, so sánh, bảo hành theo serial/IMEI |
| Vận hành đơn giản | Admin xử lý đơn, tồn kho, bảo hành ở một nơi |
| Dễ chạy thử | Dùng SQLite, một lệnh là chạy được, có sẵn dữ liệu mẫu |
| Dễ mở rộng | Chuyển sang PostgreSQL và hạ tầng thật mà không phải viết lại |

## 3. Phạm vi

### Trong phạm vi
- Toàn bộ chức năng storefront và admin mô tả trong [02-dac-ta-chuc-nang.md](02-dac-ta-chuc-nang.md)
- Thanh toán COD, chuyển khoản (xác nhận thủ công), VNPay và MoMo ở môi trường **sandbox**
- Email gửi qua SMTP (dùng Mailpit hoặc Ethereal khi phát triển)
- Giao diện tiếng Việt, đơn vị tiền VND

### Ngoài phạm vi (giai đoạn này)
- Ứng dụng di động native
- Kết nối API thật với đơn vị vận chuyển (GHN, GHTK). Phí ship tính theo bảng cấu hình
- Kết nối thật với công ty tài chính cho trả góp. Chỉ có form đăng ký
- Đa ngôn ngữ, đa tiền tệ
- Marketplace nhiều người bán

## 4. Đối tượng người dùng

| Vai trò | Mô tả | Khu vực |
|---|---|---|
| **Khách vãng lai** | Chưa đăng nhập: xem, tìm kiếm, so sánh, thêm giỏ, đặt hàng (guest checkout), tra bảo hành | Storefront |
| **Khách hàng** | Đã đăng ký: thêm lịch sử đơn, sổ địa chỉ, wishlist, đánh giá, đổi trả | Storefront |
| **Super Admin** | Toàn quyền, quản lý nhân viên và cấu hình hệ thống | Admin |
| **Quản lý** | Toàn quyền nghiệp vụ, không quản lý tài khoản admin và cấu hình hệ thống | Admin |
| **Nhân viên bán hàng** | Xử lý đơn, khách hàng, đổi trả, hỏi đáp, đánh giá, trả góp | Admin |
| **Nhân viên kho** | Nhập/xuất kho, ghi serial/IMEI, bảo hành | Admin |

Ma trận phân quyền chi tiết nằm trong [02-dac-ta-chuc-nang.md](02-dac-ta-chuc-nang.md#b10-ma-trận-phân-quyền).

## 5. Công nghệ

| Thành phần | Lựa chọn | Ghi chú |
|---|---|---|
| Ngôn ngữ | TypeScript | Dùng cho toàn bộ project |
| Framework | Next.js (App Router) | Server Components, Route Handlers, Server Actions |
| Database | **SQLite** (giai đoạn test) | File `prisma/dev.db`. Sau này chuyển sang PostgreSQL |
| ORM | Prisma | Migration, seed, type-safe query |
| Giao diện | Tailwind CSS + shadcn/ui | Responsive, mobile-first |
| Form & validate | React Hook Form + Zod | Dùng chung schema Zod giữa client và server |
| Xác thực | Auth.js (NextAuth v5) | Email/mật khẩu (bcrypt) và Google OAuth |
| Biểu đồ | Recharts | Dashboard admin |
| Email | Nodemailer + React Email | Mailpit khi phát triển |
| Lưu ảnh | Thư mục `public/uploads` | Có lớp trừu tượng để sau này chuyển sang S3/Cloudinary |
| Test | Vitest (unit), Playwright (E2E) | |
| Chất lượng code | ESLint, Prettier | |

## 6. Ràng buộc và quyết định kỹ thuật chính

1. **SQLite trước, PostgreSQL sau.** Schema không dùng tính năng riêng của một loại database. Khi chuyển chỉ cần đổi `provider` và chạy lại migration.
2. **Tiền lưu dạng số nguyên VND** (`Int`). Không dùng số thực hay Decimal.
3. **Tìm kiếm tiếng Việt:** mỗi sản phẩm có cột `searchText` chứa tên, thương hiệu, từ khóa đã **bỏ dấu và chuyển về chữ thường**. Từ khóa người dùng gõ cũng được chuẩn hóa như vậy rồi tìm bằng `LIKE`/`contains`.
4. **Giá trị liệt kê (enum)** lưu dạng `String`. Tập giá trị hợp lệ được kiểm tra bằng Zod và hằng số TypeScript, để chạy được trên cả SQLite lẫn PostgreSQL.
5. **Trừ kho trong transaction** khi đặt hàng, có điều kiện `stock >= quantity` để không bán vượt tồn.
6. **Đơn hàng lưu ảnh chụp dữ liệu (snapshot)**: tên, SKU, giá, thuộc tính biến thể tại thời điểm mua. Sửa sản phẩm sau đó không làm thay đổi đơn cũ.
7. **Xóa mềm** (`deletedAt`) cho sản phẩm, danh mục, người dùng, để không làm hỏng đơn hàng và báo cáo cũ.

## 7. Thuật ngữ

| Thuật ngữ | Giải thích |
|---|---|
| Sản phẩm (Product) | Một mẫu hàng, ví dụ "iPhone 16" |
| Biến thể (Variant) | Một phiên bản cụ thể có SKU, giá và tồn kho riêng, ví dụ "iPhone 16 – 128GB – Đen" |
| SKU | Mã định danh duy nhất của một biến thể |
| Serial / IMEI | Số định danh của từng chiếc máy, dùng để tra bảo hành |
| Thông số (Spec) | Thuộc tính kỹ thuật như CPU, RAM, màn hình, gắn với danh mục |
| COD | Thanh toán khi nhận hàng |
| Guest checkout | Đặt hàng không cần tài khoản |
| Pre-order | Đặt trước sản phẩm chưa mở bán |

## 8. Danh sách tài liệu

1. [Tổng quan](01-tong-quan.md) — tài liệu này
2. [Đặc tả chức năng](02-dac-ta-chuc-nang.md)
3. [Luồng nghiệp vụ](03-luong-nghiep-vu.md)
4. [Thiết kế database](04-thiet-ke-database.md)
5. [API](05-api.md)
6. [Kiến trúc](06-kien-truc.md)
7. [Giao diện](07-giao-dien.md)
8. [Lộ trình](08-lo-trinh.md)
