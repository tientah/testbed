# 08 — Lộ trình thực hiện

Dự án chia thành **5 giai đoạn**. Mỗi giai đoạn kết thúc bằng một bản **chạy được và demo được**. Mã chức năng (`FE-xx`, `AD-xx`) tham chiếu tới [02-dac-ta-chuc-nang.md](02-dac-ta-chuc-nang.md).

```mermaid
flowchart LR
    G1[GĐ1<br/>Nền tảng] --> G2[GĐ2<br/>Mua hàng MVP] --> G3[GĐ3<br/>Quản trị cơ bản] --> G4[GĐ4<br/>Mở rộng] --> G5[GĐ5<br/>Hoàn thiện]
```

## Định nghĩa "Hoàn thành" (áp dụng cho mọi công việc)

- [ ] Đáp ứng đủ tiêu chí nghiệm thu (AC) của chức năng
- [ ] Input được validate bằng Zod, quyền được kiểm tra ở server
- [ ] Có unit/integration test cho logic nghiệp vụ mới
- [ ] `npm run lint`, `npm run typecheck`, `npm test` đều qua
- [ ] Giao diện dùng được trên mobile (360px) và desktop
- [ ] Có đủ trạng thái đang tải, lỗi, rỗng
- [ ] Seed được cập nhật nếu có bảng hoặc dữ liệu mới
- [ ] Tài liệu trong `docs/` được cập nhật nếu thiết kế thay đổi

---

## Giai đoạn 1 — Nền tảng

**Mục tiêu:** khung project chạy được, có database, dữ liệu mẫu, đăng nhập và layout.

| # | Công việc | Chức năng |
|---|---|---|
| ✅ 1.1 | Khởi tạo Next.js + TypeScript strict, Tailwind, shadcn/ui, ESLint, Prettier, Vitest | |
| ✅ 1.2 | Tạo cấu trúc thư mục theo [06-kien-truc.md](06-kien-truc.md#2-cấu-trúc-thư-mục) | |
| ✅ 1.3 | `src/env.ts` validate biến môi trường, `.env.example` | |
| ✅ 1.4 | Prisma + SQLite: schema đầy đủ các bảng ở [04](04-thiet-ke-database.md), migration đầu tiên | |
| ✅ 1.5 | `lib/`: `constants.ts`, `errors.ts`, `text.ts` (bỏ dấu, slugify), `format.ts` — kèm unit test | |
| ✅ 1.6 | `server/http.ts` (bọc route handler), `server/db.ts` | |
| ✅ 1.7 | Seed: danh mục (Điện thoại, Laptop, Tablet, Đồng hồ, Tai nghe, Phụ kiện), bộ thông số, ≥ 10 thương hiệu, ≥ 50 sản phẩm có biến thể và thông số, ảnh mẫu, tài khoản mẫu cho 5 vai trò, cài đặt mặc định, trang tĩnh | NF-10 |
| ✅ 1.8 | Auth.js: đăng ký, đăng nhập email/mật khẩu, đăng xuất, khóa sau 5 lần sai | FE-40 (một phần) |
| ✅ 1.9 | `permissions.ts`, `requireUser()`, `requirePermission()`, proxy chặn `/admin` | AD-90 (một phần) |
| ✅ 1.10 | Layout storefront (header, footer, menu danh mục), layout auth, layout admin (sidebar theo quyền) | FE-02 |
| ✅ 1.11 | Bảng `RateLimit` và hàm `rateLimit(key, limit, window)` | NF-05 |

**Trạng thái:** ✅ Hoàn thành ngày 10/12/2026.

**Kết quả demo:** chạy `npm run db:reset && npm run dev`, đăng nhập bằng tài khoản mẫu, khách hàng thấy layout shop, admin vào được `/admin` với menu đúng theo vai trò.

---

## Giai đoạn 2 — Mua hàng (MVP)

**Mục tiêu:** khách tìm, xem và **đặt được đơn COD** trọn vẹn.

| # | Công việc | Chức năng |
|---|---|---|
| 2.1 | ✅ `product.service`: danh sách có lọc (giá, thương hiệu, thông số), sắp xếp, phân trang. Hàm tính `searchText`, `minPrice`/`maxPrice` | FE-10 |
| 2.2 | ✅ API và giao diện bộ lọc động theo danh mục | FE-10 |
| 2.3 | ✅ Tìm kiếm không dấu, gợi ý khi gõ | FE-11 |
| 2.4 | ✅ Trang chủ (banner, các khối sản phẩm) | FE-01 |
| 2.5 | ✅ Trang chi tiết: ảnh, `VariantPicker`, giá, tồn kho, tab mô tả và thông số, sản phẩm tương tự, đã xem gần đây | FE-20 |
| 2.6 | ✅ `lib/pricing.ts` (tạm tính, phí ship theo vùng; chừa sẵn chỗ cho voucher, combo, flash sale) — **unit test đầy đủ** | |
| 2.7 | ✅ Giỏ hàng: cookie `cartId`, thêm/sửa/xóa, gộp giỏ khi đăng nhập, kiểm tra lại giá và tồn kho, `CartDrawer` | FE-30 |
| 2.8 | ✅ Dữ liệu tỉnh/thành, phường/xã và API địa chỉ | |
| 2.9 | ✅ Checkout COD: form, `order.service.createOrder` (transaction, giữ hàng có điều kiện, snapshot, idempotency) — **integration test cả trường hợp đặt đồng thời** | FE-32 |
| 2.10 | ✅ Trang đặt hàng thành công | FE-33 |
| 2.11 | ✅ Hồ sơ, sổ địa chỉ | FE-41, FE-42 |
| 2.12 | ✅ Đơn hàng của tôi: danh sách, chi tiết, timeline, hủy đơn (nhả hàng giữ) | FE-43 |
| 2.13 | ✅ `lib/order-state.ts` — máy trạng thái đơn hàng, kèm unit test | |

**Trạng thái:** ✅ Hoàn thành ngày 10/12/2026. Ghi chú: banner động để GĐ5; "Mua ngay" thêm vào giỏ rồi mở trang giỏ hàng; thêm trang nội dung `/trang/[slug]` và trang thương hiệu `/thuong-hieu/[slug]`.

**Kết quả demo:** khách vào trang chủ → lọc laptop RAM 16GB → chọn biến thể → thêm giỏ → đặt hàng COD → xem đơn và hủy đơn. Tồn kho "có thể bán" giảm khi đặt, tăng lại khi hủy.

---

## Giai đoạn 3 — Quản trị cơ bản

**Mục tiêu:** chủ shop **tự quản lý sản phẩm và xử lý đơn** trên admin.

| # | Công việc | Chức năng |
|---|---|---|
| 3.1 | ✅ `DataTable` dùng chung (phân trang server, lọc, chọn nhiều dòng) | |
| 3.2 | ✅ Storage cục bộ + `sharp`, `ImageUploader` | NF-06 |
| 3.3 | ✅ Danh mục (cây, kéo thả), thương hiệu | AD-12, AD-14 |
| 3.4 | ✅ Bộ thông số theo danh mục | AD-13 |
| 3.5 | ✅ Danh sách sản phẩm và thao tác hàng loạt | AD-10 |
| 3.6 | ✅ Form sản phẩm: thông tin chung, ảnh, sinh biến thể, thông số động, rich text, SEO | AD-11 |
| 3.7 | ✅ Danh sách đơn, chi tiết đơn, chuyển trạng thái, ghi chú nội bộ, hủy đơn | AD-30, AD-31 |
| 3.8 | ✅ Tồn kho: bảng tồn, lịch sử `StockMovement`, cảnh báo sắp hết | AD-20 |
| 3.9 | ✅ Phiếu nhập kho và phiếu điều chỉnh (đã kèm serial/IMEI — làm sớm từ 4.8) | AD-21 (một phần) |
| 3.10 | ✅ Khách hàng: danh sách, chi tiết, khóa/mở | AD-50 |
| 3.11 | ✅ Dashboard: thẻ số liệu, biểu đồ doanh thu, top sản phẩm/khách, cảnh báo | AD-01 |
| 3.12 | ✅ Cài đặt shop (thông tin, vận chuyển, thanh toán, kho) | AD-80 |
| 3.13 | ✅ `AuditLog` ghi tự động cho mọi thao tác admin | AD-91 (ghi log) |
| 3.14 | ✅ Xóa cache trang storefront (`revalidateTag`) khi admin sửa dữ liệu | |

**Kết quả demo:** admin tạo sản phẩm mới có biến thể và thông số → sản phẩm hiện ở storefront → khách đặt hàng → admin xác nhận → giao → hoàn thành → doanh thu cập nhật trên dashboard.

**Trạng thái:** ✅ Hoàn thành ngày 10/12/2026. Ghi chú: bảng admin dùng component `Table` + `ListToolbar` (lọc qua URL) thay cho một `DataTable` chung; danh mục sắp xếp bằng nút lên/xuống thay cho kéo thả (dễ dùng bằng bàn phím); serial/IMEI ở phiếu nhập, chọn IMEI khi giao và trang `/admin/serial` đã làm luôn ở GĐ3; ảnh upload lưu ở `uploads/` và phục vụ qua route `/uploads/...`.

---

## Giai đoạn 4 — Mở rộng

**Mục tiêu:** các tính năng giúp **bán được nhiều hơn** và các nghiệp vụ riêng của **hàng công nghệ**.

| # | Công việc | Chức năng |
|---|---|---|
| **Thanh toán và thông báo** | | |
| 4.1 | ✅ Chuyển khoản + VietQR, admin xác nhận đã nhận tiền | FE-32, AD-31 |
| 4.2 | ✅ VNPay sandbox: tạo URL, IPN, trang kết quả, thanh toán lại, giả lập IPN khi dev | FE-32, FE-43 |
| 4.3 | ✅ MoMo sandbox (cùng interface `PaymentProvider`) | FE-32 |
| 4.4 | ✅ Job tự hủy đơn quá hạn thanh toán | |
| 4.5 | ✅ Mailer + template, email cho mọi sự kiện, xác thực email, quên mật khẩu, đăng nhập Google | FE-60, FE-40 |
| **Khuyến mãi** | | |
| 4.6 | ✅ Voucher: admin CRUD, áp mã ở giỏ/checkout, `pricing.ts` + test | AD-61, FE-31 |
| 4.7 | ✅ Banner | AD-60 |
| **Hàng công nghệ** | | |
| 4.8 | ✅ Serial/IMEI: nhập serial trong phiếu nhập, chọn serial khi giao, trang tra serial | AD-21, AD-22, AD-31 |
| 4.9 | ✅ Tạo bảo hành khi đơn hoàn thành, trang tra cứu bảo hành, "Bảo hành của tôi" | FE-50, FE-46 |
| 4.10 | ✅ Phiếu bảo hành (admin) + email + in biên nhận | AD-40 |
| 4.11 | ✅ So sánh sản phẩm | FE-24 |
| **Tương tác** | | |
| 4.12 | ✅ Đánh giá (khách) + duyệt và phản hồi (admin) | FE-21, AD-70 |
| 4.13 | ✅ Hỏi đáp | FE-22, AD-71 |
| 4.14 | ✅ Wishlist | FE-44 |
| 4.15 | ✅ Đổi trả: khách gửi yêu cầu, admin xử lý, nhập lại kho, hoàn tiền, đơn đổi hàng | FE-45, AD-33 |
| 4.16 | ✅ Tra cứu đơn không cần đăng nhập | FE-34 |

**Kết quả demo:** khách thanh toán VNPay sandbox với voucher → admin giao hàng và chọn IMEI → đơn hoàn thành → khách tra bảo hành bằng IMEI → khách đánh giá → khách yêu cầu đổi trả → admin hoàn tiền.

**Trạng thái:** ✅ Hoàn thành ngày 10/12/2026. Ghi chú:
- Chưa cấu hình khóa VNPay/MoMo thì khi chạy `npm run dev` (hoặc `PAYMENT_SIMULATION=true`) dùng trang giả lập `/thanh-toan/gia-lap/...` thay cho cổng thật; không bật giả lập thì phương thức online tự ẩn ở checkout.
- Chưa cấu hình SMTP thì email được ghi thành file HTML trong `mail-outbox/`.
- Job hủy đơn quá hạn là endpoint `POST /api/cron/expire-orders` (Bearer `CRON_SECRET`), cần một cron bên ngoài gọi định kỳ.
- Đổi trả: kho nhận hàng (`return:receive`), quản lý/bán hàng hoàn tất (`return:manage`). Hoàn tiền ghi nhận thủ công (bản ghi `Refund`), không gọi API hoàn tiền của cổng.
- So sánh lưu danh sách ở trình duyệt (`localStorage`, tối đa 4 sản phẩm).

---

## Giai đoạn 5 — Hoàn thiện

**Mục tiêu:** đủ mọi chức năng, ổn định, sẵn sàng chuyển lên production.

| # | Công việc | Chức năng |
|---|---|---|
| 5.1 | ✅ Flash sale (đếm ngược, giới hạn suất) | AD-62, FE-01 |
| 5.2 | ✅ Combo mua kèm | AD-63, FE-23 |
| 5.3 | ✅ Pre-order: đặt cọc, phân bổ hàng khi về | FE-25, AD-31 |
| 5.4 | ✅ Đăng ký trả góp + quản lý yêu cầu | FE-26, AD-64 |
| 5.5 | ✅ Quản lý nhân viên, xem nhật ký thao tác | AD-90, AD-91 |
| 5.6 | ✅ Báo cáo + xuất CSV/Excel | AD-02 |
| 5.7 | ✅ Nhập/xuất sản phẩm bằng file | AD-15 |
| 5.8 | ✅ In hóa đơn, phiếu giao hàng (đơn lẻ và hàng loạt) | AD-32 |
| 5.9 | ✅ Thông báo trên web | FE-61 |
| 5.10 | ✅ Trang tĩnh (admin sửa), form liên hệ | FE-62, AD-72, AD-73 |
| 5.11 | ✅ Trang thương hiệu | FE-12 |
| 5.12 | ✅ SEO: metadata, Open Graph, JSON-LD, `sitemap.xml`, `robots.txt` | NF-03 |
| 5.13 | ✅ Rà soát bảo mật: rate limit đủ các endpoint, làm sạch HTML, header bảo mật, kiểm tra quyền mọi API | NF-04, NF-05 |
| 5.14 | ⚠️ Rà soát hiệu năng: index, ảnh, cache, kích thước bundle — đã có index DB, ảnh WebP (sharp), cache theo tag; chưa đo kích thước bundle / Lighthouse | NF-02 |
| 5.15 | ⚠️ Rà soát khả năng truy cập — form có label/thông báo lỗi gắn `aria`, nút icon có `aria-label`; chưa chạy công cụ kiểm tra tự động (axe) | NF-08 |
| 5.16 | ⚠️ Bộ E2E Playwright cho luồng khách hàng và admin — thay bằng kiểm thử đầu-cuối qua HTTP `scripts/smoke-test.sh` (chưa cài Playwright) | NF-09 |
| 5.17 | ✅ README: cài đặt, tài khoản mẫu, cách test thanh toán sandbox, cách chuyển sang PostgreSQL. Dockerfile (tùy chọn) | |

**Kết quả demo:** toàn bộ chức năng ở tài liệu 02 hoạt động. Bộ test E2E chạy qua.

**Trạng thái:** ✅ Hoàn thành ngày 10/12/2026 — riêng 5.14, 5.15 mới rà soát thủ công và 5.16 làm ở mức kiểm thử HTTP (⚠️). Ghi chú:
- Flash sale chỉ áp khi còn đủ suất cho cả số lượng của dòng; hết suất giữa chừng lúc đặt → báo đổi giá. Hủy đơn trả lại suất.
- Combo: sản phẩm phụ được giảm khi trong giỏ có sản phẩm chính, số lượng giảm ≤ số lượng sản phẩm chính.
- Đặt trước: đơn chỉ gồm 1 sản phẩm, cọc qua VNPay/MoMo trong 24 giờ, không giữ hàng; "Phân bổ hàng" ở `/admin/dat-truoc`; phần còn lại thu COD khi giao.
- Nhập/xuất sản phẩm bằng file: xuất bảng giá CSV, nhập lại để cập nhật giá bán / giá gốc / trạng thái theo SKU (có bước xem trước). Tạo sản phẩm mới và tồn kho vẫn làm qua form và phiếu nhập.
- Báo cáo xuất CSV (mở bằng Excel): đơn hàng theo khoảng ngày, tồn kho, bảng giá. Lợi nhuận gộp ước tính theo giá vốn hiện tại.
- Thông báo web: chuông trên header (làm mới 60 giây/lần) + trang `/tai-khoan/thong-bao`.
- Bảo mật: header bảo mật trong `next.config.ts`, rate limit cho mọi form công khai (đánh giá, hỏi đáp, đổi trả, trả góp, liên hệ, tra cứu, upload).

---

## Rủi ro và cách xử lý

| Rủi ro | Ảnh hưởng | Cách xử lý |
|---|---|---|
| IPN VNPay/MoMo không gọi về được localhost | Không test được thanh toán online | Nút giả lập IPN khi dev; hoặc dùng tunnel (ngrok, cloudflared) khi cần test thật |
| SQLite khóa khi nhiều thao tác ghi cùng lúc | Lỗi `SQLITE_BUSY` khi test tải | `busy timeout`, transaction ngắn. Không bật WAL (làm hỏng file khi `prisma migrate reset`). Khi cần chịu tải thật thì chuyển PostgreSQL |
| Logic giá phức tạp (voucher + combo + flash sale) dễ sai | Tính sai tiền | Gom vào `pricing.ts` thuần, unit test bao phủ mọi tổ hợp, ví dụ tính tay trong tài liệu 03 |
| Bán vượt tồn khi nhiều khách đặt cùng lúc | Thiếu hàng giao | Cập nhật có điều kiện `available >= qty` trong transaction + integration test đặt đồng thời |
| Phạm vi lớn, dễ kéo dài | Chậm có bản dùng được | Làm theo giai đoạn. Sau GĐ2 và GĐ3 đã có shop dùng được. Chức năng P3 có thể lùi lại |
| Dữ liệu thông số nhập không đồng nhất | Bộ lọc kém chính xác | Ưu tiên kiểu `SELECT` và `NUMBER` có đơn vị, hạn chế `TEXT` cho thông số dùng để lọc |

## Theo dõi tiến độ

Mỗi công việc trong bảng trên là một mục cần làm (task / issue). Đánh dấu ✅ vào cột "#" khi hoàn thành, hoặc tạo issue trên GitHub với tên `[GĐx] x.y <tên công việc>`.
