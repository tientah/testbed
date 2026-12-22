# 07 — Giao diện

## 1. Định hướng thiết kế

| Hạng mục       | Quy định                                                                                                                                |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Phong cách     | Sạch, nhiều khoảng trắng, tập trung vào ảnh sản phẩm và giá. Phù hợp hàng công nghệ                                                     |
| Màu chủ đạo    | Xanh dương đậm `#1d4ed8` (nút chính, link). Đỏ `#dc2626` cho giá giảm, flash sale, nhãn % giảm. Nền xám rất nhạt `#f8fafc` cho các khối |
| Màu trạng thái | Xanh lá: thành công / còn hàng · Vàng: chờ xử lý / sắp hết · Đỏ: lỗi / hết hàng / đã hủy · Xám: nháp / ẩn                               |
| Font           | Inter (hỗ trợ tiếng Việt tốt), qua `next/font`                                                                                          |
| Bo góc         | 8px cho thẻ và nút, 12px cho modal                                                                                                      |
| Breakpoint     | `sm` 640 · `md` 768 · `lg` 1024 · `xl` 1280. Thiết kế **mobile-first**                                                                  |
| Định dạng giá  | `19.990.000₫` (dấu chấm ngăn nghìn, ký hiệu ₫ phía sau)                                                                                 |
| Định dạng ngày | `10/12/2026 14:30`                                                                                                                      |
| Icon           | `lucide-react`                                                                                                                          |
| Chế độ tối     | Chỉ có ở admin (tùy chọn)                                                                                                               |

## 2. Thành phần dùng chung

| Thành phần | Mô tả |
|---|---|
| `ProductCard` | Ảnh tỉ lệ 1:1, nhãn góc trên (−15%, Hot, Mới, Trả góp 0%), tên (tối đa 2 dòng), giá bán đỏ, giá gốc gạch ngang, số sao và số lượt đánh giá, 2–3 thông số nổi bật (vd "8GB · 256GB · 6.1""). Hover desktop hiện nút So sánh và Yêu thích |
| `Price` | Giá bán, giá gốc, % giảm. Có 3 cỡ: sm, md, lg |
| `VariantPicker` | Mỗi trục một hàng nút. Trục màu hiện chấm màu và tên. Tổ hợp không có hoặc hết hàng: mờ, gạch chéo |
| `QuantityInput` | Nút − / số / +, giới hạn min và max |
| `StockBadge` | Còn hàng / Chỉ còn N / Hết hàng / Đặt trước |
| `RatingStars` | Hiện sao lẻ (vd 4.5) |
| `CompareBar` | Thanh cố định cuối màn hình khi có ≥ 1 sản phẩm so sánh: ô sản phẩm, nút "So sánh ngay", "Xóa tất cả" |
| `CartDrawer` | Drawer bên phải: danh sách sản phẩm, tạm tính, nút "Xem giỏ hàng" và "Thanh toán" |
| `FilterPanel` | Sidebar trên desktop, bottom sheet trên mobile. Nhóm lọc thu gọn được, chip hiện bộ lọc đang chọn kèm nút xóa |
| `EmptyState` | Ảnh minh họa, tiêu đề, mô tả, nút hành động |
| `StatusBadge` | Badge màu theo trạng thái đơn, thanh toán, đổi trả, bảo hành |
| `Timeline` | Lịch sử trạng thái dạng dọc |
| `DataTable` (admin) | Tìm kiếm, lọc, sắp xếp, phân trang server, chọn nhiều dòng, thao tác hàng loạt, ẩn/hiện cột |
| `ImageUploader` (admin) | Kéo thả nhiều ảnh, xem trước, sắp xếp, chọn ảnh chính, tiến trình upload |
| `RichTextEditor` (admin) | Tiptap: tiêu đề, in đậm, danh sách, bảng, ảnh, link, video YouTube |
| `ConfirmDialog` | Xác nhận thao tác nguy hiểm (xóa, hủy đơn) |

**Trạng thái của mọi trang có tải dữ liệu:** đang tải (skeleton), lỗi (thông báo và nút thử lại), rỗng (`EmptyState`).

---

## 3. Màn hình storefront

### 3.1. Header và footer

```
┌───────────────────────────────────────────────────────────────────────────┐
│ Hotline 1900 xxxx · Tra cứu đơn · Tra bảo hành · Hệ thống cửa hàng       │ ← thanh trên (ẩn trên mobile)
├───────────────────────────────────────────────────────────────────────────┤
│ [LOGO]  [☰ Danh mục]  [🔍 Bạn cần tìm gì?................]  ⇄2  ♡  🛒3  👤 │
└───────────────────────────────────────────────────────────────────────────┘
```
- Mobile: logo, icon tìm kiếm (mở ô tìm toàn màn hình), giỏ, menu ☰.
- Header dính trên cùng khi cuộn.
- Footer 4 cột: Về ShopNow · Chính sách · Hỗ trợ khách hàng · Kết nối và phương thức thanh toán.

### 3.2. Trang chủ `/`

```
┌───────────────────────────────────────────────────┬───────────────┐
│ Menu danh mục  │        SLIDER BANNER            │ Banner phụ 1  │
│ (chỉ desktop)  │                                 │ Banner phụ 2  │
├───────────────────────────────────────────────────┴───────────────┤
│ ⚡ FLASH SALE   Kết thúc sau 02:15:47                   Xem tất cả │
│ [card][card][card][card][card]  ← cuộn ngang, có thanh "Đã bán 8/20"│
├────────────────────────────────────────────────────────────────────┤
│ DANH MỤC NỔI BẬT   (icon) Điện thoại  Laptop  Tablet  Đồng hồ  ...  │
├────────────────────────────────────────────────────────────────────┤
│ ĐIỆN THOẠI NỔI BẬT     [Apple] [Samsung] [Xiaomi] ← tab thương hiệu │
│ [card][card][card][card][card]                                      │
├────────────────────────────────────────────────────────────────────┤
│ LAPTOP NỔI BẬT  ...                                                 │
│ HÀNG MỚI VỀ  ...                                                    │
│ THƯƠNG HIỆU  (logo các hãng)                                        │
│ CAM KẾT: Chính hãng · Bảo hành 12 tháng · Đổi trả 7 ngày · Ship 2h  │
└────────────────────────────────────────────────────────────────────┘
```

### 3.3. Trang danh mục `/danh-muc/[slug]`

```
Trang chủ › Laptop › Laptop gaming
┌────────────────┬────────────────────────────────────────────────────┐
│ BỘ LỌC         │ Laptop gaming (128 sản phẩm)                       │
│ ▾ Hãng         │ Đang lọc: [RAM 16GB ✕] [Asus ✕]   Xóa tất cả       │
│  ☐ Asus (24)   │ Sắp xếp: [Bán chạy ▾]                              │
│  ☐ MSI (18)    │ ┌────┐┌────┐┌────┐┌────┐                           │
│ ▾ Giá          │ │card││card││card││card│                           │
│  [ 10tr ]–[ 30tr ]│ └────┘└────┘└────┘└────┘                        │
│ ▾ CPU          │ ...                                                │
│ ▾ RAM          │                                                    │
│ ▾ Ổ cứng       │          « 1 2 3 4 5 »                             │
│ ▾ Màn hình     │                                                    │
└────────────────┴────────────────────────────────────────────────────┘
```
- Mobile: nút "Bộ lọc (2)" và "Sắp xếp" dính ở đầu danh sách, mở bottom sheet. Lưới 2 cột.
- Đổi bộ lọc thì URL cập nhật, không tải lại cả trang.

### 3.4. Chi tiết sản phẩm `/san-pham/[slug]`

```
┌──────────────────────────────┬──────────────────────────────────────┐
│                              │ iPhone 16 128GB                      │
│        ẢNH CHÍNH             │ ★★★★★ 4.7 (128 đánh giá) · Đã bán 1,2k│
│                              │ 19.990.000₫  ̶2̶2̶.̶9̶9̶0̶.̶0̶0̶0̶₫̶  -13%      │
│ [▫][▫][▫][▫][▫] thumbnail    │                                      │
│                              │ Dung lượng: [128GB] [256GB] [512GB]  │
│                              │ Màu: (●Đen) (○Trắng) (●Hồng)          │
│                              │ ✓ Còn hàng   🛡 Bảo hành 12 tháng     │
│                              │ Số lượng: [− 1 +]                    │
│                              │ [   MUA NGAY   ] [ Thêm vào giỏ ]     │
│                              │ [ Trả góp 0% ]  ⇄ So sánh  ♡ Yêu thích│
│                              │ ┌ Ưu đãi ─────────────────────────┐   │
│                              │ │ • Giảm thêm 5% với mã TECH5     │   │
│                              │ │ • Miễn phí ship đơn từ 500k     │   │
│                              │ └─────────────────────────────────┘   │
├──────────────────────────────┴──────────────────────────────────────┤
│ MUA KÈM GIÁ SỐC: ☑[Ốp lưng −100k] ☐[Sạc 20W −50k]  Tổng: ... [Thêm] │
├─────────────────────────────────────────────────────────────────────┤
│ [Mô tả] [Thông số kỹ thuật] [Đánh giá (128)] [Hỏi đáp (12)]        │
│  ┌ Màn hình ─────────────────────────────┐                          │
│  │ Kích thước     6.1 inch               │                          │
│  │ Công nghệ      OLED                   │                          │
│  └───────────────────────────────────────┘                          │
├─────────────────────────────────────────────────────────────────────┤
│ SẢN PHẨM TƯƠNG TỰ   [card][card][card][card]                        │
│ ĐÃ XEM GẦN ĐÂY      [card][card][card][card]                        │
└─────────────────────────────────────────────────────────────────────┘
```
- Mobile: ảnh cuộn ngang (swipe), thanh **"Thêm vào giỏ / Mua ngay" dính ở đáy màn hình**.
- Đổi biến thể thì cập nhật giá, tồn kho, ảnh, và query `?v=<sku>` trên URL (để chia sẻ đúng phiên bản).

### 3.5. So sánh `/so-sanh`

```
                    │ [ảnh] iPhone 16  ✕ │ [ảnh] Galaxy S25 ✕ │ [+ Thêm sản phẩm] │
Giá                 │ 19.990.000₫        │ 18.490.000₫        │                   │
Đánh giá            │ ★ 4.7              │ ★ 4.6              │                   │
[☐ Chỉ hiện điểm khác nhau]
── Màn hình ──────────────────────────────────────────────────────────────────
Kích thước          │ 6.1 inch           │ 6.2 inch           │
Tần số quét         │ 60 Hz              │ 120 Hz   ← tô nổi bật khi khác nhau │
── Hiệu năng ─────────────────────────────────────────────────────────────────
...
                    │ [Thêm vào giỏ]     │ [Thêm vào giỏ]     │
```
- Cột đầu và hàng tên sản phẩm dính khi cuộn. Mobile hiện tối đa 2 sản phẩm, cuộn ngang để xem thêm.

### 3.6. Giỏ hàng `/gio-hang`

```
┌────────────────────────────────────────────────┬───────────────────────┐
│ ☑ Chọn tất cả (3)                     🗑 Xóa    │ Mã giảm giá           │
│ ☑ [ảnh] iPhone 16 · 128GB/Đen                  │ [TECH5     ] [Áp dụng] │
│        19.990.000₫     [− 1 +]   19.990.000₫ 🗑 │ ✓ Giảm 500.000₫        │
│   ⚠ Giá đã thay đổi từ 20.490.000₫             │───────────────────────│
│ ☑ [ảnh] Ốp lưng · Trong suốt  (combo −100k)    │ Tạm tính  20.380.000₫ │
│ ☐ [ảnh] Tai nghe · Hết hàng (mờ)               │ Giảm giá    −600.000₫ │
│                                                │ Phí ship   Tính sau   │
│                                                │ TỔNG      19.780.000₫ │
│                                                │ [   THANH TOÁN (2)   ]│
└────────────────────────────────────────────────┴───────────────────────┘
```
Giỏ trống: `EmptyState` với nút "Tiếp tục mua sắm" và danh sách gợi ý.

### 3.7. Thanh toán `/thanh-toan`

```
 ① Thông tin ─── ② Vận chuyển ─── ③ Thanh toán ─── ④ Xác nhận
┌────────────────────────────────────────────────┬───────────────────────┐
│ ① THÔNG TIN NHẬN HÀNG                          │ ĐƠN HÀNG (2)          │
│ ( ) Địa chỉ đã lưu: Nguyễn Văn A, 0912… [Đổi]  │ [ảnh] iPhone 16 ×1    │
│ Họ tên [        ]  SĐT [          ]            │ [ảnh] Ốp lưng ×1      │
│ Email  [                    ]                  │───────────────────────│
│ Tỉnh/TP [ ▾ ]  Phường/Xã [ ▾ ]                 │ Tạm tính              │
│ Địa chỉ [                         ]            │ Giảm giá              │
│ ② VẬN CHUYỂN                                   │ Phí ship              │
│ (●) Tiêu chuẩn 2–4 ngày  Miễn phí              │ TỔNG                  │
│ ( ) Nhanh trong 24h      30.000₫               │                       │
│ ③ THANH TOÁN                                   │ [     ĐẶT HÀNG      ] │
│ ( ) COD  ( ) Chuyển khoản  (●) VNPay  ( ) MoMo │ Bằng việc đặt hàng,   │
│ ☐ Xuất hóa đơn VAT                             │ bạn đồng ý Điều khoản │
│ Ghi chú [                         ]            │                       │
└────────────────────────────────────────────────┴───────────────────────┘
```
- Desktop: tất cả các bước trên **một trang** (các khối nối tiếp nhau). Mobile: từng bước, có nút "Tiếp tục".
- Lỗi validate hiện ngay dưới trường, cuộn tới lỗi đầu tiên.
- Nút Đặt hàng bị vô hiệu và hiện spinner trong lúc gửi.

### 3.8. Các trang khác

| Trang | Nội dung chính |
|---|---|
| Đặt hàng thành công | Icon ✓, mã đơn (có nút sao chép), tóm tắt, hướng dẫn thanh toán + QR VietQR (chuyển khoản), nút "Xem đơn hàng" / "Tiếp tục mua sắm" |
| Kết quả thanh toán | Thành công: như trên. Thất bại: lý do, nút "Thanh toán lại", "Đổi sang COD" |
| Tra cứu đơn hàng | Form mã đơn + SĐT → thẻ đơn và timeline |
| Tra cứu bảo hành | Ô nhập serial/IMEI lớn ở giữa → thẻ kết quả: sản phẩm, ngày mua, hạn bảo hành, thanh tiến độ thời gian còn lại, lịch sử phiếu |
| Trả góp | Chọn sản phẩm/biến thể, kỳ hạn, trả trước (thanh trượt) → bảng ước tính → form thông tin |
| Đăng nhập / Đăng ký | Thẻ ở giữa màn hình, nút "Tiếp tục với Google", form, link chuyển qua lại |
| Tài khoản | Sidebar (desktop) hoặc tab (mobile): Hồ sơ · Địa chỉ · Đơn hàng · Yêu thích · Đổi trả · Bảo hành · Thông báo · Đăng xuất |
| Đơn hàng của tôi | Tab trạng thái, mỗi đơn là một thẻ: mã, ngày, trạng thái, ảnh sản phẩm, tổng tiền, nút (Hủy / Thanh toán lại / Mua lại / Đánh giá / Đổi trả) |
| Chi tiết đơn | Timeline ngang các bước, thông tin nhận hàng, sản phẩm kèm serial, bảng tiền, các nút hành động |
| Trang tĩnh | Tiêu đề và nội dung rich text, mục lục bên trái (desktop) |
| 404 / 500 | Thông báo thân thiện, ô tìm kiếm, link về trang chủ |

---

## 4. Màn hình admin

### 4.1. Bố cục chung

```
┌──────────────┬──────────────────────────────────────────────────────┐
│ ShopNow Admin│ Đơn hàng                       🔔3   [Avatar ▾]      │
│              ├──────────────────────────────────────────────────────┤
│ 📊 Dashboard │                                                      │
│ 📦 Sản phẩm ▸│                 NỘI DUNG                             │
│ 🏬 Kho      ▸│                                                      │
│ 🧾 Đơn hàng  │                                                      │
│ ↩ Đổi trả    │                                                      │
│ 🛡 Bảo hành  │                                                      │
│ 👥 Khách hàng│                                                      │
│ 📣 Marketing▸│                                                      │
│ 💬 Nội dung ▸│                                                      │
│ 📈 Báo cáo   │                                                      │
│ ⚙ Hệ thống  ▸│                                                      │
└──────────────┴──────────────────────────────────────────────────────┘
```
- Menu chỉ hiện các mục người dùng có quyền. Số lượng việc chờ xử lý hiện dạng badge cạnh menu (đơn chờ xác nhận, đổi trả mới…).
- Sidebar thu gọn được. Trên tablet và mobile, sidebar thành drawer.
- Thông báo kết quả thao tác bằng toast. Form có thay đổi chưa lưu thì cảnh báo khi rời trang.

### 4.2. Dashboard

```
[Hôm nay ▾] [7 ngày] [30 ngày] [Tùy chọn 📅]
┌───────────┐┌───────────┐┌───────────┐┌───────────┐
│Doanh thu  ││Đơn mới    ││Chờ xử lý  ││Khách mới  │
│125,4tr ↑12%││ 48 ↑5%   ││ 12        ││ 9 ↓3%     │
└───────────┘└───────────┘└───────────┘└───────────┘
┌──────────────────────────────────┐┌─────────────────────┐
│ Biểu đồ doanh thu & số đơn       ││ Cần xử lý            │
│ (cột: doanh thu, đường: số đơn)  ││ • 5 SP sắp hết hàng │
│                                  ││ • 2 yêu cầu đổi trả │
└──────────────────────────────────┘│ • 4 câu hỏi mới     │
┌────────────────┐┌────────────────┐│ • 3 đánh giá chờ    │
│ Top sản phẩm   ││ Top khách hàng │└─────────────────────┘
└────────────────┘└────────────────┘
```

### 4.3. Danh sách và chi tiết

| Màn hình | Bố cục |
|---|---|
| **Danh sách** (sản phẩm, đơn, khách…) | Tiêu đề + nút "Thêm mới" · thanh tìm kiếm và bộ lọc · tab trạng thái (với đơn hàng) · `DataTable` · thanh thao tác hàng loạt khi chọn dòng |
| **Form sản phẩm** | Hai cột. Trái: Thông tin chung → Ảnh → Biến thể → Thông số → Mô tả → SEO. Phải (dính khi cuộn): Trạng thái, Danh mục, Thương hiệu, Nhãn, Bảo hành, Pre-order, nút **Lưu**. Thanh lưu dính ở đáy trên mobile |
| **Biến thể** (trong form sản phẩm) | Khối "Trục biến thể": thêm trục, nhập giá trị dạng tag → nút "Tạo biến thể" → bảng: tên tổ hợp, SKU, giá bán, giá gốc, tồn kho, ảnh, bật/tắt. Có ô "Áp dụng giá cho tất cả" |
| **Chi tiết đơn** | Đầu trang: mã đơn, badge trạng thái và thanh toán, các nút chuyển trạng thái hợp lệ, nút In. Trái: sản phẩm (kèm serial), bảng tiền, timeline. Phải: khách hàng, địa chỉ, thanh toán, vận chuyển, VAT, ghi chú nội bộ |
| **Modal giao hàng** | Mỗi sản phẩm `trackSerial` có ô chọn serial (tìm kiếm hoặc quét mã vạch, chỉ hiện serial `IN_STOCK` của đúng biến thể), đếm "1/1 đã chọn". Ô đơn vị vận chuyển, mã vận đơn. Nút xác nhận chỉ bật khi chọn đủ |
| **Phiếu nhập** | Chọn nhà cung cấp → thêm dòng (tìm biến thể theo tên/SKU, số lượng, giá nhập) → với `trackSerial`: ô textarea dán serial (mỗi dòng một serial), báo trùng hoặc thiếu ngay → Lưu nháp / Xác nhận |
| **Phiếu bảo hành** | Ô nhập serial → thẻ thông tin máy và bảo hành (xanh: còn hạn, đỏ: hết hạn) → form tiếp nhận → trang chi tiết có timeline và nút chuyển trạng thái |
| **Cài đặt** | Tab: Cửa hàng · Vận chuyển · Thanh toán · Trả góp · Kho & đơn hàng |
| **Bản in** | Trang riêng không có layout admin, CSS `@media print`, khổ A4 hoặc A5 |

---

## 5. Danh sách màn hình

| # | Màn hình | Đường dẫn | Chức năng |
|---|---|---|---|
| 1 | Trang chủ | `/` | FE-01 |
| 2 | Danh mục | `/danh-muc/[slug]` | FE-10 |
| 3 | Thương hiệu | `/thuong-hieu/[slug]` | FE-12 |
| 4 | Tìm kiếm | `/tim-kiem` | FE-11 |
| 5 | Chi tiết sản phẩm | `/san-pham/[slug]` | FE-20–25 |
| 6 | So sánh | `/so-sanh` | FE-24 |
| 7 | Giỏ hàng | `/gio-hang` | FE-30, FE-31 |
| 8 | Thanh toán | `/thanh-toan` | FE-32 |
| 9 | Kết quả thanh toán | `/thanh-toan/ket-qua` | FE-32 |
| 10 | Đặt hàng thành công | `/dat-hang-thanh-cong/[code]` | FE-33 |
| 11 | Tra cứu đơn | `/tra-cuu-don-hang` | FE-34 |
| 12 | Tra cứu bảo hành | `/bao-hanh` | FE-50 |
| 13 | Trả góp | `/tra-gop` | FE-26 |
| 14 | Trang tĩnh | `/trang/[slug]` | FE-62 |
| 15 | Liên hệ | `/lien-he` | FE-62 |
| 16–20 | Đăng nhập, đăng ký, quên MK, đặt lại MK, xác thực email | `/dang-nhap`… | FE-40 |
| 21–28 | Tài khoản: hồ sơ, địa chỉ, đơn hàng, chi tiết đơn, yêu thích, đổi trả, bảo hành, thông báo | `/tai-khoan/**` | FE-41–46, FE-61 |
| 29 | Admin — Dashboard | `/admin` | AD-01 |
| 30–34 | Admin — Sản phẩm (danh sách, form), danh mục, thương hiệu, thông số | `/admin/san-pham`… | AD-10–15 |
| 35–37 | Admin — Tồn kho, phiếu nhập, serial | `/admin/kho`… | AD-20–22 |
| 38–40 | Admin — Đơn hàng (danh sách, chi tiết, in) | `/admin/don-hang` | AD-30–32 |
| 41 | Admin — Đổi trả | `/admin/doi-tra` | AD-33 |
| 42 | Admin — Bảo hành | `/admin/bao-hanh` | AD-40 |
| 43 | Admin — Khách hàng | `/admin/khach-hang` | AD-50 |
| 44–48 | Admin — Banner, voucher, flash sale, combo, trả góp | `/admin/banner`… | AD-60–64 |
| 49–52 | Admin — Đánh giá, hỏi đáp, trang tĩnh, liên hệ | `/admin/danh-gia`… | AD-70–73 |
| 53 | Admin — Báo cáo | `/admin/bao-cao` | AD-02 |
| 54–56 | Admin — Cài đặt, nhân viên, nhật ký | `/admin/cai-dat`… | AD-80, 90, 91 |
