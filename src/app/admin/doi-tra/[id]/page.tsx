import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionButton } from "@/components/admin/ActionButton";
import { PromptAction } from "@/components/admin/PromptAction";
import { CompleteForm, ReceiveForm } from "@/components/admin/returns/ReturnActions";
import { NoPermission, PageHeader, Panel, Pill } from "@/components/admin/ui";
import { ProductImage } from "@/components/common/ProductImage";
import { AppError } from "@/lib/errors";
import { formatDateTime, formatVND } from "@/lib/format";
import { hasPermission } from "@/lib/permissions";
import { RETURN_STATUS_LABELS, RETURN_TYPE_LABELS } from "@/lib/return-state";
import { requireAdminPage } from "@/server/auth/session";
import { getReturn } from "@/server/services/return.service";

export const metadata: Metadata = { title: "Chi tiết đổi trả" };

export default async function ReturnDetailPage({ params }: PageProps<"/admin/doi-tra/[id]">) {
  const { id } = await params;
  const user = await requireAdminPage(`/admin/doi-tra/${id}`);
  const canManage = hasPermission(user.role, "return:manage");
  const canReceive = canManage || hasPermission(user.role, "return:receive");
  if (!canReceive) return <NoPermission />;
  const r = await getReturn(id).catch((e) => {
    if (e instanceof AppError && e.code === "NOT_FOUND") notFound();
    throw e;
  });
  return (
    <>
      <PageHeader
        back={{ href: "/admin/doi-tra", label: "Đổi trả" }}
        title={<>Yêu cầu {r.code} <Pill tone={r.status === "COMPLETED" ? "green" : r.status === "REJECTED" ? "red" : "amber"}>{RETURN_STATUS_LABELS[r.status]}</Pill></>}
        description={<>{RETURN_TYPE_LABELS[r.type]} · đơn <Link className="text-primary hover:underline" href={`/admin/don-hang/${r.order.code}`}>{r.order.code}</Link> · gửi lúc {formatDateTime(r.createdAt)}</>}
        actions={
          canManage && r.status === "REQUESTED" && (
            <>
              <ActionButton url={`/api/admin/returns/${r.id}/approve`} variant="default" confirm="Duyệt yêu cầu này?" success="Đã duyệt">Duyệt</ActionButton>
              <PromptAction url={`/api/admin/returns/${r.id}/reject`} field="reason" title="Lý do từ chối" label="Từ chối" variant="destructive" success="Đã từ chối" />
            </>
          )
        }
      />
      <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          <Panel title="Sản phẩm">
            <ul className="divide-y text-sm">
              {r.items.map((i) => (
                <li key={i.id} className="flex items-center gap-3 py-2">
                  <ProductImage src={i.orderItem.imageUrl} alt="" sizes="48px" className="size-12" />
                  <div className="flex-1">
                    <p className="font-medium">{i.orderItem.productName} ({i.orderItem.variantName})</p>
                    <p className="text-xs text-muted-foreground">SL {i.quantity}{i.serial ? ` · Serial ${i.serial.serial}` : ""} · đơn giá {formatVND(i.orderItem.unitPrice)}</p>
                  </div>
                  {i.condition && <Pill tone={i.condition === "RESTOCK" ? "green" : "red"}>{i.condition === "RESTOCK" ? "Nhập lại kho" : "Lỗi"}</Pill>}
                </li>
              ))}
            </ul>
          </Panel>
          <Panel title="Lý do & hình ảnh">
            <p className="text-sm font-medium">{r.reason}</p>
            {r.description && <p className="mt-1 whitespace-pre-wrap text-sm">{r.description}</p>}
            {r.images.length > 0 && <div className="mt-2 flex flex-wrap gap-2">{r.images.map((u) => <a key={u} href={u} target="_blank"><ProductImage src={u} alt="Ảnh khách gửi" sizes="96px" className="size-24" /></a>)}</div>}
            {r.rejectReason && <p className="mt-2 text-sm text-destructive">Từ chối: {r.rejectReason}</p>}
          </Panel>
        </div>
        <div className="space-y-4">
          <Panel title="Khách hàng">
            <p className="text-sm">{r.user?.name ?? "Khách"} · {r.order.email}</p>
            <p className="text-sm text-muted-foreground">Thanh toán: {r.order.paymentMethod} · tổng đơn {formatVND(r.order.total)}</p>
          </Panel>
          {r.status === "APPROVED" && canReceive && <ReceiveForm id={r.id} items={r.items.map((i) => ({ id: i.id, label: `${i.orderItem.productName} × ${i.quantity}${i.serial ? ` (${i.serial.serial})` : ""}` }))} />}
          {r.status === "RECEIVED" && canManage && <CompleteForm id={r.id} type={r.type} refundAmount={r.refundAmount} shippingFee={r.order.shippingFee} paymentMethod={r.order.paymentMethod} />}
          {r.refunds.length > 0 && (
            <Panel title="Hoàn tiền">
              {r.refunds.map((f) => <p key={f.id} className="text-sm">{formatVND(f.amount)} · {f.method} · {f.createdBy?.name} · {formatDateTime(f.createdAt)}{f.note ? ` · ${f.note}` : ""}</p>)}
            </Panel>
          )}
          {r.exchangeOrders.length > 0 && (
            <Panel title="Đơn đổi hàng">
              {r.exchangeOrders.map((o) => <Link key={o.code} href={`/admin/don-hang/${o.code}`} className="block text-sm text-primary hover:underline">{o.code}</Link>)}
            </Panel>
          )}
        </div>
      </div>
    </>
  );
}
