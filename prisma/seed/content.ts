/** Dữ liệu mẫu: người dùng, trang tĩnh */
import type { Role } from "../../src/lib/constants";

export const SEED_PASSWORD = "Shopnow@123";

export const USERS: { email: string; name: string; role: Role; phone: string; status?: "ACTIVE" | "BLOCKED" }[] = [
  { email: "superadmin@shopnow.local", name: "Quản trị hệ thống", role: "SUPER_ADMIN", phone: "0900000001" },
  { email: "manager@shopnow.local", name: "Lê Quản Lý", role: "MANAGER", phone: "0900000002" },
  { email: "sales@shopnow.local", name: "Phạm Bán Hàng", role: "SALES", phone: "0900000003" },
  { email: "warehouse@shopnow.local", name: "Hoàng Thủ Kho", role: "WAREHOUSE", phone: "0900000004" },
  { email: "khachhang@shopnow.local", name: "Nguyễn Văn An", role: "CUSTOMER", phone: "0912345678" },
  { email: "khachhang2@shopnow.local", name: "Trần Thị Bình", role: "CUSTOMER", phone: "0987654321" },
  { email: "bikhoa@shopnow.local", name: "Khách Bị Khóa", role: "CUSTOMER", phone: "0911111111", status: "BLOCKED" },
];

const p = (...lines: string[]) => lines.map((l) => `<p>${l}</p>`).join("\n");

export const PAGES: { slug: string; title: string; content: string }[] = [
  {
    slug: "gioi-thieu",
    title: "Giới thiệu ShopNow",
    content: p(
      "ShopNow là cửa hàng bán lẻ sản phẩm công nghệ chính hãng: điện thoại, laptop, máy tính bảng, đồng hồ thông minh, tai nghe và phụ kiện.",
      "Chúng tôi cam kết hàng chính hãng, giá minh bạch, bảo hành nhanh chóng.",
      "<em>Đây là nội dung mẫu, có thể chỉnh sửa trong trang quản trị.</em>",
    ),
  },
  {
    slug: "chinh-sach-doi-tra",
    title: "Chính sách đổi trả",
    content: p(
      "Khách hàng được đổi trả trong vòng <strong>7 ngày</strong> kể từ ngày nhận hàng nếu sản phẩm có lỗi do nhà sản xuất.",
      "Sản phẩm đổi trả cần còn đầy đủ hộp, phụ kiện và không có dấu hiệu va đập, vào nước.",
      "Tiền hoàn được chuyển khoản trong vòng 3–5 ngày làm việc sau khi ShopNow nhận lại hàng.",
    ),
  },
  {
    slug: "chinh-sach-bao-hanh",
    title: "Chính sách bảo hành",
    content: p(
      "Sản phẩm được bảo hành theo thời hạn ghi trên trang sản phẩm, tính từ ngày giao hàng thành công.",
      "Tra cứu tình trạng bảo hành bằng số Serial/IMEI tại trang Tra cứu bảo hành.",
      "Không bảo hành với các lỗi do người dùng: rơi vỡ, vào nước, tự ý sửa chữa.",
    ),
  },
  {
    slug: "chinh-sach-van-chuyen",
    title: "Chính sách vận chuyển",
    content: p(
      "Miễn phí giao hàng cho đơn từ 500.000₫.",
      "Nội thành Hà Nội và TP. Hồ Chí Minh: 1–2 ngày. Các tỉnh khác: 2–4 ngày.",
      "Giao nhanh trong 24 giờ: phụ phí 30.000₫.",
    ),
  },
  {
    slug: "dieu-khoan",
    title: "Điều khoản sử dụng",
    content: p("Khi sử dụng website ShopNow, bạn đồng ý với các điều khoản dưới đây.", "<em>Nội dung mẫu.</em>"),
  },
  {
    slug: "bao-mat",
    title: "Chính sách bảo mật",
    content: p(
      "ShopNow chỉ thu thập thông tin cần thiết để xử lý đơn hàng và chăm sóc khách hàng.",
      "Chúng tôi không chia sẻ thông tin cá nhân của bạn cho bên thứ ba ngoài đơn vị vận chuyển và thanh toán.",
    ),
  },
];
