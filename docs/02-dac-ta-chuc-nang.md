# 02 — Đặc tả chức năng

Mỗi chức năng có mã riêng để tham chiếu trong lộ trình và khi code:

- `FE-xx`: storefront (phía khách hàng)
- `AD-xx`: admin (phía quản trị)
- **Ưu tiên:** `P1` bắt buộc cho MVP · `P2` cần có · `P3` nên có

Mỗi chức năng gồm **user story** và **tiêu chí nghiệm thu** (AC).

---

# A. STOREFRONT

## A1. Trang chủ

### FE-01 · Trang chủ — P1
> Là khách hàng, tôi muốn thấy ngay khuyến mãi và sản phẩm nổi bật để nhanh chóng tìm được món muốn mua.

**AC**
- Có slider banner (lấy từ AD-60), tự chuyển sau 5 giây, bấm được.
- Có các khối: Flash sale (nếu đang diễn ra, kèm đồng hồ đếm ngược), Sản phẩm nổi bật, Hàng mới, Bán chạy, Danh mục nổi bật, Thương hiệu.
- Mỗi khối tối đa 10 sản phẩm, có link "Xem tất cả".
- Không hiển thị sản phẩm đã ẩn hoặc đã xóa.

### FE-02 · Header và menu danh mục — P1
**AC**
- Header có logo, ô tìm kiếm, icon so sánh (kèm số lượng), wishlist, giỏ hàng (kèm số lượng), tài khoản.
- Menu danh mục nhiều cấp (mega menu trên desktop, drawer trên mobile).
- Footer có link chính sách, liên hệ, tra cứu bảo hành, tra cứu đơn hàng.

## A2. Duyệt và tìm kiếm sản phẩm

### FE-10 · Trang danh mục / danh sách sản phẩm — P1
> Là khách hàng, tôi muốn lọc laptop theo RAM, CPU và tầm giá để chỉ xem những máy phù hợp.

**AC**
- URL dạng `/danh-muc/[slug]`. Bộ lọc nằm trong query string để có thể chia sẻ link.
- Bộ lọc chung: khoảng giá, thương hiệu, số sao đánh giá, còn hàng, đang giảm giá.
- **Bộ lọc thông số** sinh tự động theo danh mục: chỉ hiện các thông số có `filterable = true` (ví dụ laptop: CPU, RAM, SSD, màn hình; điện thoại: RAM, bộ nhớ trong, hệ điều hành).
- Sắp xếp: mới nhất, bán chạy, giá tăng dần, giá giảm dần, đánh giá cao.
- Phân trang 24 sản phẩm/trang.
- Thẻ sản phẩm: ảnh, tên, giá bán, giá gốc gạch ngang, % giảm, số sao, nhãn (Hot/Mới/Trả góp 0%/Pre-order), nút So sánh, nút Yêu thích.
- Breadcrumb theo cây danh mục.

### FE-11 · Tìm kiếm — P1
**AC**
- Gõ từ 2 ký tự trở lên thì hiện gợi ý tối đa 6 sản phẩm (debounce 300ms).
- Tìm không phân biệt hoa/thường và **không phân biệt có dấu hay không dấu** ("dien thoai" ra "Điện thoại").
- Tìm trong: tên sản phẩm, thương hiệu, SKU, từ khóa.
- Trang kết quả `/tim-kiem?q=` dùng chung bộ lọc và sắp xếp với FE-10.
- Không có kết quả thì hiện gợi ý sản phẩm bán chạy.

### FE-12 · Trang thương hiệu — P2
- `/thuong-hieu/[slug]`: logo, mô tả, danh sách sản phẩm có bộ lọc.

## A3. Chi tiết sản phẩm

### FE-20 · Trang chi tiết sản phẩm — P1
> Là khách hàng, tôi muốn chọn đúng phiên bản (dung lượng, màu) và thấy giá, tồn kho của phiên bản đó.

**AC**
- URL `/san-pham/[slug]`.
- Thư viện ảnh: ảnh chính, thumbnail, phóng to. Ảnh đổi theo màu được chọn (nếu biến thể có ảnh riêng).
- **Chọn biến thể** theo từng trục (Dung lượng, Màu, Cấu hình). Tổ hợp không tồn tại hoặc hết hàng thì hiện mờ.
- Hiện giá, giá gốc, % giảm, trạng thái kho ("Còn hàng", "Chỉ còn N sản phẩm" khi ≤ 5, "Hết hàng", "Đặt trước").
- Chọn số lượng (tối đa bằng tồn kho và không quá 5/đơn cho mỗi biến thể).
- Nút: **Thêm vào giỏ**, **Mua ngay**, **Đăng ký trả góp**, **So sánh**, **Yêu thích**.
- Hiện thời hạn bảo hành, cam kết (chính hãng, đổi trả 7 ngày…).
- Tab: Mô tả (rich text) · **Thông số kỹ thuật** (bảng theo nhóm) · Đánh giá · Hỏi đáp.
- Khối "Thường được mua kèm" (FE-23), "Sản phẩm tương tự", "Đã xem gần đây".
- Có SEO: meta title/description, Open Graph, JSON-LD `Product`.

### FE-21 · Đánh giá sản phẩm — P2
**AC**
- Chỉ khách **đã mua và đơn đã Hoàn thành** mới được đánh giá, mỗi sản phẩm trong mỗi đơn đánh giá một lần.
- Nội dung: số sao 1–5 (bắt buộc), nội dung (10–1000 ký tự), tối đa 5 ảnh.
- Đánh giá mới ở trạng thái `PENDING`, admin duyệt (AD-70) rồi mới hiện.
- Có thống kê: điểm trung bình, phân bố 1–5 sao, lọc theo số sao hoặc có ảnh.
- Admin có thể phản hồi, phản hồi hiện ngay dưới đánh giá.

### FE-22 · Hỏi đáp sản phẩm — P2
**AC**
- Khách đã đăng nhập được đặt câu hỏi (10–500 ký tự).
- Câu hỏi chỉ hiện sau khi admin trả lời (AD-71).
- Hiện theo thứ tự mới nhất, phân trang.

### FE-23 · Mua kèm phụ kiện (combo) — P3
**AC**
- Hiện các combo đang hoạt động có chứa sản phẩm đang xem (AD-63).
- Khách tick chọn phụ kiện, thấy tổng tiền và số tiền tiết kiệm, bấm "Thêm tất cả vào giỏ".
- Giảm giá combo chỉ áp dụng khi giỏ có đủ các sản phẩm trong combo.

### FE-24 · So sánh sản phẩm — P2
> Là khách hàng, tôi muốn so sánh 2–4 điện thoại cạnh nhau để chọn máy phù hợp.

**AC**
- Chỉ so sánh được các sản phẩm **cùng danh mục gốc**. Thêm sản phẩm khác danh mục thì hỏi có muốn thay danh sách không.
- Tối đa 4 sản phẩm. Danh sách lưu trong localStorage.
- Thanh so sánh nổi ở cuối màn hình, hiện các sản phẩm đã chọn.
- Trang `/so-sanh?ids=`: bảng gồm ảnh, giá, đánh giá và từng thông số theo nhóm. Có tùy chọn "Chỉ hiện điểm khác nhau".

### FE-25 · Đặt trước (pre-order) — P3
**AC**
- Sản phẩm `preorder = true` hiện nút **Đặt trước** thay cho Thêm vào giỏ, kèm ngày dự kiến có hàng.
- Đơn đặt trước có thể yêu cầu cọc (số tiền cố định hoặc %, cấu hình theo sản phẩm). Phần còn lại thanh toán khi nhận hàng.
- Một đơn đặt trước chỉ chứa sản phẩm pre-order, không trộn với hàng có sẵn.

### FE-26 · Đăng ký trả góp — P3
**AC**
- Form gồm: họ tên, số điện thoại, CCCD (không bắt buộc), sản phẩm/biến thể, kỳ hạn (3/6/9/12 tháng), số tiền trả trước.
- Hiện bảng ước tính số tiền trả mỗi tháng (lãi suất cấu hình trong AD-80, mặc định 0%).
- Gửi xong thì tạo yêu cầu ở trạng thái `NEW`, hiện thông báo "Shop sẽ liên hệ trong 24h".

## A4. Giỏ hàng và thanh toán

### FE-30 · Giỏ hàng — P1
**AC**
- Khách vãng lai: giỏ lưu theo cookie `cartId` (lưu trong database). Khi đăng nhập, **gộp** giỏ khách vào giỏ tài khoản (cộng dồn số lượng, không vượt tồn kho).
- Thêm, sửa số lượng, xóa, chọn/bỏ chọn sản phẩm để thanh toán.
- Mỗi lần mở giỏ thì kiểm tra lại giá và tồn kho. Có thay đổi thì báo cho khách.
- Hiện tạm tính, giảm giá, phí vận chuyển (ước tính), tổng cộng.
- Có mini-cart (drawer) khi bấm icon giỏ.

### FE-31 · Mã giảm giá — P2
**AC**
- Nhập mã ở giỏ hoặc trang thanh toán. Chỉ áp **một mã/đơn**.
- Kiểm tra: còn hạn, còn lượt dùng, đạt đơn tối thiểu, đúng phạm vi (toàn shop / danh mục / sản phẩm), khách chưa vượt giới hạn lượt dùng mỗi người.
- Sai thì báo lý do cụ thể ("Đơn tối thiểu 5.000.000đ", "Mã đã hết lượt"…).
- Mã giảm theo % thì có mức giảm tối đa.

### FE-32 · Thanh toán (checkout) — P1
> Là khách hàng, tôi muốn đặt hàng nhanh với địa chỉ đã lưu và chọn cách thanh toán phù hợp.

**AC**
- Trang `/thanh-toan` gồm các bước: **Thông tin nhận hàng → Vận chuyển → Thanh toán → Xác nhận**.
- **Thông tin nhận hàng:** họ tên, SĐT (10 số, đầu 0), email (bắt buộc với khách vãng lai), Tỉnh/Thành → Phường/Xã, địa chỉ chi tiết. Khách đã đăng nhập chọn được từ sổ địa chỉ.
- **Vận chuyển:** Tiêu chuẩn / Nhanh. Phí tính theo vùng và tổng tiền (miễn phí khi vượt ngưỡng), xem AD-80.
- **Thanh toán:** COD, Chuyển khoản ngân hàng, VNPay, MoMo. COD bị tắt khi đơn vượt hạn mức cấu hình (mặc định 50.000.000đ).
- Có tùy chọn **xuất hóa đơn VAT**: tên công ty, mã số thuế, địa chỉ.
- Ghi chú đơn hàng (tối đa 500 ký tự).
- Bấm **Đặt hàng** thì server **kiểm tra lại toàn bộ** giá, tồn kho, voucher, phí ship rồi mới tạo đơn. Không tin số liệu từ client.
- Chống bấm trùng: mỗi lần checkout có idempotency key.
- Thành công thì chuyển tới `/dat-hang-thanh-cong/[code]` (COD, chuyển khoản) hoặc cổng thanh toán (VNPay, MoMo).

### FE-33 · Trang đặt hàng thành công — P1
- Hiện mã đơn, tóm tắt đơn, hướng dẫn thanh toán (thông tin tài khoản và nội dung chuyển khoản = mã đơn, kèm mã QR VietQR nếu chọn chuyển khoản).

### FE-34 · Tra cứu đơn hàng (không cần đăng nhập) — P2
- Nhập mã đơn và số điện thoại để xem trạng thái và lịch sử đơn.

## A5. Tài khoản khách hàng

### FE-40 · Đăng ký, đăng nhập — P1
**AC**
- Đăng ký: họ tên, email, SĐT, mật khẩu (≥ 8 ký tự, có chữ và số). Gửi email xác thực. Chưa xác thực vẫn mua được nhưng có nhắc.
- Đăng nhập bằng email + mật khẩu hoặc Google.
- Sai mật khẩu 5 lần liên tiếp thì khóa đăng nhập 15 phút.
- Quên mật khẩu: gửi link đặt lại, hết hạn sau 30 phút, chỉ dùng được một lần.
- Đăng xuất.

### FE-41 · Hồ sơ cá nhân — P1
- Sửa họ tên, SĐT, ngày sinh, giới tính, avatar. Đổi mật khẩu (cần nhập mật khẩu cũ).

### FE-42 · Sổ địa chỉ — P1
- Thêm, sửa, xóa tối đa 10 địa chỉ, đặt một địa chỉ mặc định.

### FE-43 · Đơn hàng của tôi — P1
**AC**
- Danh sách đơn có tab lọc theo trạng thái.
- Chi tiết đơn: sản phẩm, giá, địa chỉ, thanh toán, **timeline trạng thái**, serial/IMEI của máy đã giao.
- **Hủy đơn** khi đơn còn ở `PENDING` hoặc `CONFIRMED`, bắt buộc chọn lý do.
- **Thanh toán lại** với đơn VNPay/MoMo chưa thanh toán (còn trong 24 giờ).
- **Mua lại**: thêm toàn bộ sản phẩm trong đơn vào giỏ.

### FE-44 · Yêu thích (wishlist) — P2
- Thêm/bỏ từ thẻ sản phẩm hoặc trang chi tiết. Trang danh sách có nút thêm vào giỏ.
- Khách chưa đăng nhập bấm yêu thích thì chuyển tới trang đăng nhập.

### FE-45 · Đổi trả, hoàn tiền — P2
**AC**
- Gửi yêu cầu cho đơn `COMPLETED` trong vòng **7 ngày** kể từ ngày giao.
- Chọn sản phẩm và số lượng, loại yêu cầu (Đổi / Trả hàng hoàn tiền), lý do, mô tả, tối đa 5 ảnh.
- Theo dõi trạng thái yêu cầu (xem luồng ở [03](03-luong-nghiep-vu.md#5-đổi-trả)).

### FE-46 · Bảo hành của tôi — P2
- Danh sách thiết bị đã mua kèm serial/IMEI, ngày hết hạn bảo hành, các phiếu bảo hành đã tạo.

## A6. Bảo hành

### FE-50 · Tra cứu bảo hành — P2
> Là khách hàng, tôi muốn nhập IMEI để biết máy còn bảo hành đến ngày nào.

**AC**
- Trang `/bao-hanh`, nhập serial/IMEI, không cần đăng nhập.
- Kết quả: tên sản phẩm, ngày mua, ngày hết hạn, trạng thái (Còn hạn / Hết hạn), lịch sử phiếu bảo hành. **Không hiện** thông tin cá nhân của người mua.
- Giới hạn 10 lần tra/phút/IP.

## A7. Thông báo và nội dung

### FE-60 · Email — P2
Gửi email khi: đăng ký (xác thực), quên mật khẩu, đặt hàng thành công, đơn được xác nhận, đang giao, giao thành công, đơn bị hủy, thanh toán thành công, cập nhật đổi trả, cập nhật bảo hành.

### FE-61 · Thông báo trên web — P3
- Icon chuông, danh sách thông báo, đánh dấu đã đọc. Tạo cùng các sự kiện ở FE-60.

### FE-62 · Trang nội dung tĩnh — P2
- Giới thiệu, Chính sách đổi trả, Chính sách bảo hành, Chính sách vận chuyển, Điều khoản, Bảo mật, Liên hệ (form liên hệ lưu vào database).

---

# B. ADMIN

Toàn bộ trang admin nằm dưới `/admin`, yêu cầu đăng nhập bằng tài khoản có vai trò admin. Mọi thao tác thêm/sửa/xóa đều ghi **nhật ký thao tác** (AD-91).

## B1. Dashboard

### AD-01 · Dashboard — P1
**AC**
- Thẻ số liệu: doanh thu hôm nay, số đơn mới, đơn chờ xử lý, số khách mới, so sánh với kỳ trước (%).
- Biểu đồ doanh thu và số đơn theo ngày/tuần/tháng, chọn được khoảng thời gian.
- Top 10 sản phẩm bán chạy, top 10 khách hàng.
- Cảnh báo: sản phẩm sắp hết hàng, yêu cầu đổi trả mới, câu hỏi chưa trả lời, đánh giá chờ duyệt, phiếu bảo hành mới.
- **Doanh thu** chỉ tính đơn `COMPLETED`, trừ phần đã hoàn tiền.

### AD-02 · Báo cáo — P3
- Doanh thu theo danh mục, thương hiệu, phương thức thanh toán.
- Hiệu quả mã giảm giá (số lượt dùng, tổng tiền giảm).
- Xuất báo cáo ra CSV/Excel.

## B2. Sản phẩm

### AD-10 · Danh sách sản phẩm — P1
- Bảng có tìm kiếm, lọc theo danh mục, thương hiệu, trạng thái, tình trạng kho. Phân trang.
- Thao tác hàng loạt: ẩn/hiện, xóa, gắn nhãn.

### AD-11 · Thêm/sửa sản phẩm — P1
**AC**
- **Thông tin chung:** tên, slug (tự sinh, sửa được), danh mục, thương hiệu, mô tả ngắn, mô tả chi tiết (rich text), từ khóa tìm kiếm, nhãn (Hot, Mới, Trả góp 0%), trạng thái (Nháp / Đang bán / Ẩn).
- **Ảnh:** upload nhiều ảnh (jpg/png/webp, ≤ 5MB/ảnh), kéo thả sắp xếp, chọn ảnh đại diện. Tự resize và chuyển sang webp.
- **Thông số kỹ thuật:** form sinh tự động theo **bộ thông số của danh mục** (AD-13). Mỗi thông số có kiểu riêng (text, số, chọn từ danh sách, có/không).
- **Biến thể:** khai báo các trục (ví dụ Dung lượng: 128GB, 256GB · Màu: Đen, Trắng) rồi **sinh tổ hợp tự động**. Mỗi biến thể có SKU, giá bán, giá gốc, tồn kho ban đầu, ảnh riêng (tùy chọn), bật/tắt. Sản phẩm không có biến thể thì vẫn có đúng 1 biến thể mặc định.
- **Bảo hành:** số tháng bảo hành, có quản lý serial/IMEI hay không (`trackSerial`).
- **Pre-order:** bật/tắt, ngày dự kiến có hàng, mức cọc.
- **SEO:** meta title, meta description.
- SKU là duy nhất toàn hệ thống. Giá bán phải > 0 và ≤ giá gốc.

### AD-12 · Danh mục — P1
- Cây danh mục nhiều cấp (tối đa 3 cấp), kéo thả sắp xếp, có ảnh và icon, bật/tắt.
- Không xóa được danh mục còn sản phẩm hoặc còn danh mục con.

### AD-13 · Bộ thông số kỹ thuật theo danh mục — P1
**AC**
- Mỗi danh mục gốc (Điện thoại, Laptop…) có **nhóm thông số** (Màn hình, Hiệu năng, Pin…) và **thông số** trong từng nhóm.
- Mỗi thông số có: tên, kiểu (`TEXT`, `NUMBER`, `SELECT`, `BOOLEAN`), đơn vị (GB, inch, mAh), danh sách lựa chọn (với `SELECT`), `filterable` (dùng làm bộ lọc), `comparable` (hiện khi so sánh), thứ tự.
- Danh mục con kế thừa bộ thông số của danh mục gốc.

### AD-14 · Thương hiệu — P1
- Thêm, sửa, xóa: tên, slug, logo, mô tả, bật/tắt.

### AD-15 · Nhập/xuất sản phẩm bằng file — P3
- Xuất danh sách sản phẩm và biến thể ra CSV/Excel.
- Nhập từ file mẫu: kiểm tra từng dòng, hiện danh sách lỗi theo dòng, chỉ ghi vào database khi không còn lỗi.

## B3. Kho

### AD-20 · Tồn kho — P1
- Bảng tồn kho theo biến thể: SKU, tồn thực tế, đang giữ cho đơn chưa giao, có thể bán, ngưỡng cảnh báo.
- Lọc "Sắp hết" (≤ ngưỡng) và "Hết hàng".

### AD-21 · Phiếu nhập/xuất/điều chỉnh kho — P2
**AC**
- **Phiếu nhập:** nhà cung cấp, danh sách biến thể, số lượng, giá nhập, ghi chú. Với sản phẩm `trackSerial` thì **bắt buộc nhập đủ serial/IMEI** (dán danh sách hoặc quét mã vạch). Serial là duy nhất.
- **Phiếu điều chỉnh:** tăng/giảm tồn kèm lý do (kiểm kê, hư hỏng…).
- Mọi thay đổi tồn kho đều tạo bản ghi **lịch sử kho** (`StockMovement`): loại, số lượng ±, tồn sau thay đổi, người thao tác, chứng từ liên quan.
- Phiếu đã xác nhận thì không sửa được, chỉ tạo phiếu điều chỉnh khác.

### AD-22 · Quản lý serial/IMEI — P2
- Danh sách serial: trạng thái (`IN_STOCK`, `RESERVED`, `SOLD`, `RETURNED`, `DEFECTIVE`), biến thể, phiếu nhập, đơn hàng.
- Tìm theo serial, xem lịch sử.

## B4. Đơn hàng

### AD-30 · Danh sách đơn — P1
- Lọc theo trạng thái, trạng thái thanh toán, phương thức thanh toán, khoảng ngày; tìm theo mã đơn, SĐT, email.
- Số lượng đơn hiện trên từng tab trạng thái.

### AD-31 · Chi tiết và xử lý đơn — P1
**AC**
- Hiện đầy đủ: khách, địa chỉ, sản phẩm (snapshot), tiền, thanh toán, VAT, ghi chú, timeline.
- Các nút chuyển trạng thái **chỉ hiện khi hợp lệ** theo máy trạng thái ([03](03-luong-nghiep-vu.md#2-trạng-thái-đơn-hàng)).
- Khi chuyển sang `SHIPPING`: với sản phẩm `trackSerial`, **bắt buộc chọn đủ serial/IMEI** cho từng sản phẩm. Nhập mã vận đơn và đơn vị vận chuyển.
- Khi chuyển sang `COMPLETED`: tự tạo bản ghi bảo hành cho từng serial (ngày bắt đầu = ngày giao).
- Xác nhận đã nhận chuyển khoản (đổi trạng thái thanh toán sang `PAID`).
- Ghi chú nội bộ (khách không thấy).
- Hủy đơn phải có lý do. Hủy thì **hoàn lại tồn kho**, trả lại lượt dùng voucher.

### AD-32 · In hóa đơn, phiếu giao hàng — P2
- Trang in (A4 và A5) có thông tin shop, mã đơn, mã vạch, danh sách sản phẩm, serial, tổng tiền, số tiền COD cần thu.
- In hàng loạt nhiều đơn.

### AD-33 · Đổi trả — P2
- Danh sách và chi tiết yêu cầu, ảnh khách gửi.
- Xử lý: Duyệt / Từ chối (kèm lý do) → Đã nhận hàng trả → Hoàn tất (hoàn tiền hoặc gửi hàng đổi).
- Khi nhận hàng trả: chọn nhập lại kho (serial về `IN_STOCK`) hoặc đánh dấu lỗi (`DEFECTIVE`).

## B5. Bảo hành

### AD-40 · Phiếu bảo hành — P2
**AC**
- Tạo phiếu bằng cách tìm serial/IMEI. Hệ thống hiện thông tin máy và hạn bảo hành, cảnh báo nếu đã hết hạn (vẫn tạo được phiếu sửa có phí).
- Thông tin phiếu: mô tả lỗi, tình trạng máy khi nhận, phụ kiện kèm theo, ảnh, chi phí (nếu ngoài bảo hành), ngày hẹn trả.
- Trạng thái: `RECEIVED → PROCESSING → (WAITING_PARTS) → DONE → RETURNED`, hoặc `REJECTED`.
- Mỗi lần đổi trạng thái thì gửi email cho khách.
- In phiếu biên nhận.

## B6. Khách hàng

### AD-50 · Quản lý khách hàng — P1
- Danh sách khách: tìm theo tên, email, SĐT. Có tổng số đơn, tổng chi tiêu, ngày đăng ký.
- Chi tiết khách: thông tin, địa chỉ, lịch sử đơn, đánh giá, phiếu bảo hành.
- Khóa/mở tài khoản. Khách bị khóa không đăng nhập được.

## B7. Marketing

### AD-60 · Banner — P2
- Vị trí (slider trang chủ, banner phụ, banner danh mục), ảnh desktop và mobile, link, thời gian hiển thị, thứ tự, bật/tắt.

### AD-61 · Mã giảm giá — P2
**AC**
- Mã (chữ in hoa, duy nhất), loại (`PERCENT` / `FIXED` / `FREESHIP`), giá trị, mức giảm tối đa (với %), đơn tối thiểu.
- Phạm vi: toàn shop / danh mục / sản phẩm cụ thể.
- Tổng lượt dùng, lượt dùng mỗi khách, ngày bắt đầu và kết thúc, bật/tắt.
- Xem lịch sử sử dụng.

### AD-62 · Flash sale — P3
**AC**
- Tên, thời gian bắt đầu và kết thúc, danh sách biến thể kèm **giá sale** và **số suất** giới hạn.
- Trong thời gian diễn ra, giá sale thay cho giá bán. Hết suất thì quay về giá thường.
- Không cho tạo hai flash sale cùng chứa một biến thể với thời gian trùng nhau.

### AD-63 · Combo mua kèm — P3
- Sản phẩm chính và danh sách phụ kiện kèm mức giảm cho từng phụ kiện, thời gian hiệu lực, bật/tắt.

### AD-64 · Yêu cầu trả góp — P3
- Danh sách yêu cầu, trạng thái `NEW → CONTACTED → APPROVED / REJECTED`, ghi chú nội bộ.

## B8. Nội dung

### AD-70 · Duyệt đánh giá — P2
- Danh sách đánh giá lọc theo trạng thái và số sao. Duyệt, ẩn, phản hồi.

### AD-71 · Hỏi đáp — P2
- Danh sách câu hỏi chưa trả lời ở đầu. Trả lời, ẩn.

### AD-72 · Trang tĩnh — P2
- Sửa nội dung các trang ở FE-62 bằng rich text editor.

### AD-73 · Liên hệ — P3
- Xem tin nhắn từ form liên hệ, đánh dấu đã xử lý.

## B9. Cấu hình và hệ thống

### AD-80 · Cài đặt shop — P1
- Thông tin shop: tên, logo, hotline, email, địa chỉ, mạng xã hội.
- **Vận chuyển:** phí theo vùng (Nội thành HN/HCM, Ngoại thành, Tỉnh khác), phí giao nhanh, ngưỡng miễn phí ship.
- **Thanh toán:** bật/tắt từng phương thức, thông tin tài khoản ngân hàng, hạn mức COD, khóa sandbox VNPay/MoMo.
- **Trả góp:** lãi suất theo kỳ hạn.
- **Kho:** ngưỡng cảnh báo sắp hết mặc định, thời gian tự hủy đơn online chưa thanh toán (mặc định 24 giờ).

### AD-90 · Nhân viên và phân quyền — P2
- Thêm nhân viên (email, họ tên, vai trò), khóa/mở tài khoản, đặt lại mật khẩu.
- Chỉ Super Admin truy cập được.

### AD-91 · Nhật ký thao tác — P2
- Ai, lúc nào, hành động gì, trên đối tượng nào, dữ liệu trước và sau (JSON). Lọc theo người, loại đối tượng, thời gian. Không xóa được.

## B10. Ma trận phân quyền

| Chức năng | Super Admin | Quản lý | NV bán hàng | NV kho |
|---|:-:|:-:|:-:|:-:|
| Dashboard, báo cáo | ✅ | ✅ | 👁 (không xem doanh thu) | ❌ |
| Sản phẩm, danh mục, thương hiệu, thông số | ✅ | ✅ | 👁 | 👁 |
| Kho, phiếu nhập, serial | ✅ | ✅ | 👁 | ✅ |
| Đơn hàng — xem, xác nhận, hủy | ✅ | ✅ | ✅ | 👁 |
| Đơn hàng — giao hàng (chọn serial) | ✅ | ✅ | ✅ | ✅ |
| Đổi trả | ✅ | ✅ | ✅ | Nhận hàng trả |
| Bảo hành | ✅ | ✅ | 👁 | ✅ |
| Khách hàng | ✅ | ✅ | ✅ | ❌ |
| Marketing (banner, voucher, flash sale, combo) | ✅ | ✅ | ❌ | ❌ |
| Trả góp, đánh giá, hỏi đáp, liên hệ | ✅ | ✅ | ✅ | ❌ |
| Trang tĩnh | ✅ | ✅ | ❌ | ❌ |
| Cài đặt shop | ✅ | ❌ | ❌ | ❌ |
| Nhân viên, nhật ký thao tác | ✅ | 👁 nhật ký | ❌ | ❌ |

✅ toàn quyền · 👁 chỉ xem · ❌ không truy cập

---

# C. Yêu cầu phi chức năng

| Mã | Yêu cầu |
|---|---|
| NF-01 | **Responsive:** dùng tốt từ màn hình 360px trở lên |
| NF-02 | **Hiệu năng:** trang danh sách và chi tiết sản phẩm có LCP < 2.5s trên môi trường dev build production. Ảnh dùng `next/image`, lazy load |
| NF-03 | **SEO:** URL tiếng Việt không dấu, meta tags, Open Graph, `sitemap.xml`, `robots.txt`, JSON-LD cho sản phẩm và breadcrumb |
| NF-04 | **Bảo mật:** mật khẩu bcrypt (cost 12), cookie session `httpOnly` + `secure` + `sameSite=lax`, kiểm tra quyền ở **server** cho mọi API, validate input bằng Zod, chống CSRF (Auth.js và Server Actions), làm sạch HTML rich text khi hiển thị |
| NF-05 | **Giới hạn tần suất (rate limit):** đăng nhập, đăng ký, quên mật khẩu, tra bảo hành, tra đơn, đặt câu hỏi |
| NF-06 | **Upload:** kiểm tra MIME thật (đọc magic bytes), giới hạn dung lượng, đổi tên file ngẫu nhiên |
| NF-07 | **Toàn vẹn dữ liệu:** đặt hàng, hủy đơn, nhập kho, đổi trả chạy trong transaction |
| NF-08 | **Khả năng truy cập:** dùng được bằng bàn phím, có `alt` cho ảnh, độ tương phản đạt WCAG AA |
| NF-09 | **Kiểm thử:** unit test cho logic tính giá, voucher, phí ship, máy trạng thái đơn. E2E cho luồng mua hàng và xử lý đơn |
| NF-10 | **Dữ liệu mẫu:** seed ≥ 6 danh mục, ≥ 10 thương hiệu, ≥ 50 sản phẩm có biến thể và thông số, tài khoản mẫu cho từng vai trò |
