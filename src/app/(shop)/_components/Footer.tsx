import Link from "next/link";
import { Logo } from "@/components/common/Logo";
import { getSetting } from "@/server/services/settings.service";

const COLUMNS = [
  {
    title: "Về ShopNow",
    links: [
      { href: "/trang/gioi-thieu", label: "Giới thiệu" },
      { href: "/lien-he", label: "Liên hệ" },
      { href: "/trang/dieu-khoan", label: "Điều khoản sử dụng" },
      { href: "/trang/bao-mat", label: "Chính sách bảo mật" },
    ],
  },
  {
    title: "Chính sách",
    links: [
      { href: "/trang/chinh-sach-doi-tra", label: "Đổi trả" },
      { href: "/trang/chinh-sach-bao-hanh", label: "Bảo hành" },
      { href: "/trang/chinh-sach-van-chuyen", label: "Vận chuyển" },
    ],
  },
  {
    title: "Hỗ trợ khách hàng",
    links: [
      { href: "/tra-cuu-don-hang", label: "Tra cứu đơn hàng" },
      { href: "/bao-hanh", label: "Tra cứu bảo hành" },
      { href: "/tra-gop", label: "Mua trả góp" },
    ],
  },
];

export async function Footer() {
  const shop = await getSetting("shop");

  return (
    <footer className="mt-16 border-t bg-surface">
      <div className="container-page grid gap-8 py-10 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-3 text-sm text-muted-foreground">
          <Logo />
          <p>{shop.address}</p>
          <p>
            Hotline: <span className="font-medium text-foreground">{shop.hotline}</span>
            <br />
            Email: <span className="font-medium text-foreground">{shop.email}</span>
          </p>
        </div>
        {COLUMNS.map((col) => (
          <div key={col.title}>
            <h2 className="mb-3 text-sm font-semibold">{col.title}</h2>
            <ul className="space-y-2 text-sm text-muted-foreground">
              {col.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="hover:text-primary">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t py-4 text-center text-xs text-muted-foreground">
        © {shop.name}. Dự án mẫu — dữ liệu và giá chỉ mang tính minh họa.
      </div>
    </footer>
  );
}
