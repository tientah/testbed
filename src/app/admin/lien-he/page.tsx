import type { Metadata } from "next";
import { ActionButton } from "@/components/admin/ActionButton";
import { ListToolbar } from "@/components/admin/ListToolbar";
import { NoPermission, PageHeader, Pill } from "@/components/admin/ui";
import { Pagination } from "@/components/common/Pagination";
import { formatDateTime } from "@/lib/format";
import { hasPermission } from "@/lib/permissions";
import { CONTACT_STATUS_LABELS } from "@/lib/validators/content";
import { requireAdminPage } from "@/server/auth/session";
import { listContacts } from "@/server/services/admin/page.admin";

export const metadata: Metadata = { title: "Liên hệ" };

export default async function ContactsAdmin({ searchParams }: PageProps<"/admin/lien-he">) {
  const user = await requireAdminPage("/admin/lien-he");
  if (!hasPermission(user.role, "sales:manage")) return <NoPermission />;
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : undefined;
  const status = typeof sp.status === "string" ? sp.status : undefined;
  const data = await listContacts({ q, status, page: Number(sp.page) || 1 });
  return (
    <>
      <PageHeader title="Tin nhắn liên hệ" />
      <ListToolbar searchPlaceholder="Tên, email, chủ đề…" filters={[{ key: "status", label: "Trạng thái", options: Object.entries(CONTACT_STATUS_LABELS).map(([value, label]) => ({ value, label })) }]} />
      <ul className="space-y-3">
        {data.items.length === 0 && <li className="rounded-xl border p-6 text-center text-sm text-muted-foreground">Không có tin nhắn</li>}
        {data.items.map((m) => (
          <li key={m.id} className="space-y-1 rounded-xl border bg-background p-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p><strong>{m.subject}</strong> · {m.name} · <a className="text-primary" href={`mailto:${m.email}`}>{m.email}</a>{m.phone ? ` · ${m.phone}` : ""}</p>
              <Pill tone={m.status === "DONE" ? "green" : m.status === "NEW" ? "amber" : "blue"}>{CONTACT_STATUS_LABELS[m.status]}</Pill>
            </div>
            <p className="whitespace-pre-wrap">{m.message}</p>
            <p className="text-xs text-muted-foreground">{formatDateTime(m.createdAt)}</p>
            <div className="flex gap-2">
              {m.status !== "IN_PROGRESS" && m.status !== "DONE" && <ActionButton url={`/api/admin/contacts/${m.id}`} method="PATCH" body={{ status: "IN_PROGRESS" }}>Đang xử lý</ActionButton>}
              {m.status !== "DONE" && <ActionButton url={`/api/admin/contacts/${m.id}`} method="PATCH" body={{ status: "DONE" }} success="Đã xử lý">Đã xử lý</ActionButton>}
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-4"><Pagination page={data.page} totalPages={data.totalPages} basePath="/admin/lien-he" searchParams={{ q, status }} /></div>
    </>
  );
}
