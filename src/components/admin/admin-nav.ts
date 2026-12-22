/** Menu admin — mỗi mục khai báo quyền cần có; mục không đủ quyền sẽ bị ẩn. */
import type { Permission } from "@/lib/permissions";

export type AdminNavItem = {
  href: string;
  label: string;
  icon: string;
  /** Hiện nếu có ÍT NHẤT MỘT quyền trong danh sách */
  anyOf: Permission[];
  /** Giai đoạn sẽ làm chức năng này (hiện ở trang "đang phát triển") */
  phase: number;
};

export type AdminNavGroup = { label: string; items: AdminNavItem[] };

export const ADMIN_NAV: AdminNavGroup[] = [
  {
    label: "Tổng quan",
    items: [
      { href: "/admin", label: "Dashboard", icon: "dashboard", anyOf: ["dashboard:view"], phase: 3 },
      { href: "/admin/bao-cao", label: "Báo cáo", icon: "report", anyOf: ["report:view"], phase: 5 },
    ],
  },
  {
    label: "Bán hàng",
    items: [
      { href: "/admin/don-hang", label: "Đơn hàng", icon: "order", anyOf: ["order:view"], phase: 3 },
      { href: "/admin/dat-truoc", label: "Đặt trước", icon: "preorder", anyOf: ["order:view"], phase: 5 },
      { href: "/admin/doi-tra", label: "Đổi trả", icon: "return", anyOf: ["return:manage", "return:receive"], phase: 4 },
      { href: "/admin/bao-hanh", label: "Bảo hành", icon: "warranty", anyOf: ["warranty:view"], phase: 4 },
      { href: "/admin/khach-hang", label: "Khách hàng", icon: "customer", anyOf: ["customer:manage"], phase: 3 },
      { href: "/admin/tra-gop", label: "Trả góp", icon: "installment", anyOf: ["sales:manage"], phase: 5 },
    ],
  },
  {
    label: "Sản phẩm & kho",
    items: [
      { href: "/admin/san-pham", label: "Sản phẩm", icon: "product", anyOf: ["product:view"], phase: 3 },
      { href: "/admin/danh-muc", label: "Danh mục", icon: "category", anyOf: ["product:manage"], phase: 3 },
      { href: "/admin/thuong-hieu", label: "Thương hiệu", icon: "brand", anyOf: ["product:manage"], phase: 3 },
      { href: "/admin/thong-so", label: "Bộ thông số", icon: "spec", anyOf: ["product:manage"], phase: 3 },
      { href: "/admin/kho", label: "Tồn kho", icon: "inventory", anyOf: ["inventory:view"], phase: 3 },
      { href: "/admin/phieu-nhap", label: "Phiếu nhập kho", icon: "receipt", anyOf: ["inventory:manage"], phase: 3 },
      { href: "/admin/serial", label: "Serial / IMEI", icon: "serial", anyOf: ["inventory:view"], phase: 3 },
    ],
  },
  {
    label: "Marketing",
    items: [
      { href: "/admin/banner", label: "Banner", icon: "banner", anyOf: ["marketing:manage"], phase: 4 },
      { href: "/admin/voucher", label: "Mã giảm giá", icon: "voucher", anyOf: ["marketing:manage"], phase: 4 },
      { href: "/admin/flash-sale", label: "Flash sale", icon: "flash", anyOf: ["marketing:manage"], phase: 5 },
      { href: "/admin/combo", label: "Combo mua kèm", icon: "combo", anyOf: ["marketing:manage"], phase: 5 },
    ],
  },
  {
    label: "Nội dung",
    items: [
      { href: "/admin/danh-gia", label: "Đánh giá", icon: "review", anyOf: ["content:moderate"], phase: 4 },
      { href: "/admin/hoi-dap", label: "Hỏi đáp", icon: "question", anyOf: ["content:moderate"], phase: 4 },
      { href: "/admin/trang", label: "Trang tĩnh", icon: "page", anyOf: ["content:manage"], phase: 5 },
      { href: "/admin/lien-he", label: "Liên hệ", icon: "contact", anyOf: ["sales:manage"], phase: 5 },
    ],
  },
  {
    label: "Hệ thống",
    items: [
      { href: "/admin/cai-dat", label: "Cài đặt", icon: "settings", anyOf: ["settings:manage"], phase: 3 },
      { href: "/admin/nhan-vien", label: "Nhân viên", icon: "staff", anyOf: ["staff:manage"], phase: 5 },
      { href: "/admin/nhat-ky", label: "Nhật ký thao tác", icon: "audit", anyOf: ["audit:view"], phase: 5 },
    ],
  },
];

export function findNavItem(pathname: string): AdminNavItem | undefined {
  return ADMIN_NAV.flatMap((g) => g.items).find((i) => i.href === pathname);
}
