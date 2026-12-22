import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { NoPermission, PageHeader, Panel, Pill } from "@/components/admin/ui";
import { TicketActions } from "@/components/admin/warranty/TicketForms";
import { ProductImage } from "@/components/common/ProductImage";
import { Button } from "@/components/ui/button";
import { AppError } from "@/lib/errors";
import { formatDate, formatDateTime, formatVND } from "@/lib/format";
import { hasPermission } from "@/lib/permissions";
import { WARRANTY_TICKET_LABELS } from "@/lib/warranty-state";
import { requireAdminPage } from "@/server/auth/session";
import { getTicket } from "@/server/services/admin/warranty.admin";

export const metadata: Metadata = { title: "Phiếu bảo hành" };

export default async function TicketPage({ params }: PageProps<"/admin/bao-hanh/[id]">) {
  const { id } = await params;
  const user = await requireAdminPage(`/admin/bao-hanh/${id}`);
  if (!hasPermission(user.role, "warranty:view")) return <NoPermission />;
  const t = await getTicket(id).catch((e) => {
    if (e instanceof AppError && e.code === "NOT_FOUND") notFound();
    throw e;
  });
  const w = t.warranty;
  return (
    <>
      <PageHeader
        title={<span className="flex items-center gap-2">Phiếu {t.code} <Pill tone="blue">{WARRANTY_TICKET_LABELS[t.status]}</Pill></span>}
        description={`Tiếp nhận ${formatDateTime(t.createdAt)} bởi ${t.createdBy.name}`}
        back={{ href: "/admin/bao-hanh", label: "Bảo hành" }}
        actions={<Button asChild variant="outline" size="sm"><Link href={`/in/bao-hanh/${t.id}`} target="_blank">In biên nhận</Link></Button>}
      />
      <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          <Panel title="Xử lý">
            {hasPermission(user.role, "warranty:manage") ? (
              <TicketActions ticketId={t.id} next={t.nextStatuses} variantId={w?.serial.variant.id ?? null} canReplace={!!w && !t.isPaid} />
            ) : (
              <p className="text-sm text-muted-foreground">Bạn chỉ có quyền xem.</p>
            )}
            {t.resolution && <p className="mt-3 text-sm">Kết quả: <strong>{t.resolution === "REPLACE" ? "Đổi máy mới" : "Sửa chữa"}</strong>{t.cost ? ` · Chi phí ${formatVND(t.cost)}` : ""}</p>}
          </Panel>
          <Panel title="Thông tin tiếp nhận">
            <dl className="grid grid-cols-[160px_1fr] gap-y-1.5 text-sm">
              <dt className="text-muted-foreground">Serial / IMEI</dt><dd className="font-mono">{t.serial}</dd>
              <dt className="text-muted-foreground">Sản phẩm</dt><dd>{w ? `${w.serial.variant.product.name} (${w.serial.variant.name})` : "—"}</dd>
              <dt className="text-muted-foreground">Hạn bảo hành</dt><dd>{w ? formatDate(w.endDate) : "Không có"} {t.isPaid ? <Pill tone="amber">Sửa có phí</Pill> : <Pill tone="green">Trong bảo hành</Pill>}</dd>
              {w && <><dt className="text-muted-foreground">Đơn hàng</dt><dd><Link className="text-primary hover:underline" href={`/admin/don-hang/${w.orderItem.order.code}`}>{w.orderItem.order.code}</Link></dd></>}
              <dt className="text-muted-foreground">Lỗi khách báo</dt><dd className="whitespace-pre-wrap">{t.issue}</dd>
              <dt className="text-muted-foreground">Ngoại quan</dt><dd>{t.deviceCondition ?? "—"}</dd>
              <dt className="text-muted-foreground">Phụ kiện kèm</dt><dd>{t.accessories ?? "—"}</dd>
              <dt className="text-muted-foreground">Hẹn trả</dt><dd>{t.expectedReturnAt ? formatDate(t.expectedReturnAt) : "—"}</dd>
            </dl>
            {t.images.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{t.images.map((u) => <a key={u} href={u} target="_blank"><ProductImage src={u} alt="Ảnh tình trạng máy" sizes="96px" className="size-24" /></a>)}</div>}
          </Panel>
        </div>
        <aside className="space-y-4">
          <Panel title="Khách hàng"><p className="text-sm">{t.customerName}<span className="block text-muted-foreground">{t.customerPhone}</span></p></Panel>
          <Panel title="Lịch sử">
            <ol className="space-y-3 border-l pl-4 text-sm">
              {t.history.map((h) => (
                <li key={h.id}>
                  <p className="font-medium">{WARRANTY_TICKET_LABELS[h.toStatus]}</p>
                  <p className="text-xs text-muted-foreground">{formatDateTime(h.createdAt)} · {h.actor.name}</p>
                  {h.note && <p className="text-xs">{h.note}</p>}
                </li>
              ))}
            </ol>
          </Panel>
        </aside>
      </div>
    </>
  );
}
