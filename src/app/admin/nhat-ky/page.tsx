import type { Metadata } from "next";
import { ListToolbar } from "@/components/admin/ListToolbar";
import { EmptyRow, NoPermission, PageHeader, Table, Td, Th } from "@/components/admin/ui";
import { Pagination } from "@/components/common/Pagination";
import { formatDateTime } from "@/lib/format";
import { hasPermission } from "@/lib/permissions";
import { requireAdminPage } from "@/server/auth/session";
import { listAuditLogs } from "@/server/services/admin/staff.admin";

export const metadata: Metadata = { title: "Nhật ký thao tác" };

function Json({ v }: { v: string | null }) {
  if (!v) return null;
  let text = v;
  try {
    text = JSON.stringify(JSON.parse(v), null, 1);
  } catch {}
  return <pre className="max-h-40 max-w-md overflow-auto rounded bg-muted p-1 text-[11px] whitespace-pre-wrap">{text}</pre>;
}

export default async function AuditPage({ searchParams }: PageProps<"/admin/nhat-ky">) {
  const user = await requireAdminPage("/admin/nhat-ky");
  if (!hasPermission(user.role, "audit:view")) return <NoPermission />;
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  const from = str("from"), to = str("to"), q = str("q"), entity = str("entity");
  const data = await listAuditLogs({
    action: q,
    entityType: entity,
    from: from ? new Date(`${from}T00:00:00+07:00`) : undefined,
    to: to ? new Date(`${to}T23:59:59+07:00`) : undefined,
    page: Number(sp.page) || 1,
  });
  return (
    <>
      <PageHeader title="Nhật ký thao tác" description="Mọi thay đổi quan trọng của nhân viên (giá, tồn kho, trạng thái đơn, phân quyền…)." />
      <ListToolbar searchPlaceholder="Hành động, vd order.cancelled…" dateRange filters={[{ key: "entity", label: "Đối tượng", options: data.entityTypes.map((e) => ({ value: e, label: e })) }]} />
      <Table>
        <thead><tr><Th>Thời gian</Th><Th>Nhân viên</Th><Th>Hành động</Th><Th>Đối tượng</Th><Th>Trước</Th><Th>Sau</Th></tr></thead>
        <tbody>
          {data.items.length === 0 && <EmptyRow colSpan={6} />}
          {data.items.map((l) => (
            <tr key={l.id} className="align-top">
              <Td className="whitespace-nowrap">{formatDateTime(l.createdAt)}{l.ip && <span className="block text-xs text-muted-foreground">{l.ip}</span>}</Td>
              <Td>{l.actor.name}<span className="block text-xs text-muted-foreground">{l.actor.email}</span></Td>
              <Td className="font-mono text-xs">{l.action}</Td>
              <Td className="text-xs">{l.entityType}<span className="block font-mono text-muted-foreground">{l.entityId}</span></Td>
              <Td><Json v={l.before} /></Td>
              <Td><Json v={l.after} /></Td>
            </tr>
          ))}
        </tbody>
      </Table>
      <div className="mt-4"><Pagination page={data.page} totalPages={data.totalPages} basePath="/admin/nhat-ky" searchParams={{ q, entity, from, to }} /></div>
    </>
  );
}
