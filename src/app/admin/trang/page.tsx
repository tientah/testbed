import type { Metadata } from "next";
import Link from "next/link";
import { ActionButton } from "@/components/admin/ActionButton";
import { EmptyRow, NoPermission, PageHeader, Pill, Table, Td, Th } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/format";
import { hasPermission } from "@/lib/permissions";
import { requireAdminPage } from "@/server/auth/session";
import { listPages } from "@/server/services/admin/page.admin";

export const metadata: Metadata = { title: "Trang tĩnh" };

export default async function PagesAdmin() {
  const user = await requireAdminPage("/admin/trang");
  if (!hasPermission(user.role, "content:manage")) return <NoPermission />;
  const rows = await listPages();
  return (
    <>
      <PageHeader title="Trang tĩnh" description="Giới thiệu, chính sách đổi trả, bảo hành, vận chuyển… hiển thị ở chân trang." actions={<Button asChild><Link href="/admin/trang/moi">Thêm trang</Link></Button>} />
      <Table>
        <thead><tr><Th>Tiêu đề</Th><Th>Đường dẫn</Th><Th>Trạng thái</Th><Th>Cập nhật</Th><Th /></tr></thead>
        <tbody>
          {rows.length === 0 && <EmptyRow colSpan={5} />}
          {rows.map((p) => (
            <tr key={p.id}>
              <Td><Link href={`/admin/trang/${p.id}`} className="font-medium text-primary hover:underline">{p.title}</Link></Td>
              <Td><a href={`/trang/${p.slug}`} target="_blank" className="font-mono text-xs hover:underline">/trang/{p.slug}</a></Td>
              <Td>{p.isPublished ? <Pill tone="green">Công khai</Pill> : <Pill tone="gray">Ẩn</Pill>}</Td>
              <Td>{formatDateTime(p.updatedAt)}</Td>
              <Td className="text-right"><ActionButton url={`/api/admin/pages/${p.id}`} method="DELETE" variant="ghost" confirm={`Xóa trang "${p.title}"?`} success="Đã xóa">Xóa</ActionButton></Td>
            </tr>
          ))}
        </tbody>
      </Table>
    </>
  );
}
