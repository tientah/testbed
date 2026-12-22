import type { Metadata } from "next";
import Link from "next/link";
import { ActionButton } from "@/components/admin/ActionButton";
import { ListToolbar } from "@/components/admin/ListToolbar";
import { PromptAction } from "@/components/admin/PromptAction";
import { NoPermission, PageHeader, Pill } from "@/components/admin/ui";
import { Pagination } from "@/components/common/Pagination";
import { ProductImage } from "@/components/common/ProductImage";
import { formatDateTime } from "@/lib/format";
import { hasPermission } from "@/lib/permissions";
import { requireAdminPage } from "@/server/auth/session";
import { listReviews } from "@/server/services/admin/content.admin";

export const metadata: Metadata = { title: "Đánh giá" };
const STATUS: Record<string, string> = { PENDING: "Chờ duyệt", APPROVED: "Đang hiển thị", HIDDEN: "Đã ẩn" };

export default async function ReviewsAdminPage({ searchParams }: PageProps<"/admin/danh-gia">) {
  const user = await requireAdminPage("/admin/danh-gia");
  if (!hasPermission(user.role, "content:moderate")) return <NoPermission />;
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : undefined;
  const status = typeof sp.status === "string" ? sp.status : undefined;
  const rating = typeof sp.rating === "string" ? sp.rating : undefined;
  const data = await listReviews({ q, status, rating: Number(rating) || undefined, page: Number(sp.page) || 1 });
  return (
    <>
      <PageHeader title="Đánh giá sản phẩm" description={`${data.pending} đánh giá chờ duyệt`} />
      <ListToolbar
        searchPlaceholder="Nội dung, tên sản phẩm…"
        filters={[
          { key: "status", label: "Trạng thái", options: Object.entries(STATUS).map(([value, label]) => ({ value, label })) },
          { key: "rating", label: "Số sao", options: [5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: `${n} sao` })) },
        ]}
      />
      <ul className="space-y-3">
        {data.items.length === 0 && <li className="rounded-xl border p-6 text-center text-sm text-muted-foreground">Không có đánh giá</li>}
        {data.items.map((r) => (
          <li key={r.id} className="space-y-2 rounded-xl border bg-background p-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p>
                <strong>{"★".repeat(r.rating)}<span className="text-muted-foreground">{"★".repeat(5 - r.rating)}</span></strong> · {r.user.name} ·{" "}
                <Link href={`/san-pham/${r.product.slug}`} target="_blank" className="text-primary hover:underline">{r.product.name}</Link> · {formatDateTime(r.createdAt)}
              </p>
              <Pill tone={r.status === "APPROVED" ? "green" : r.status === "PENDING" ? "amber" : "gray"}>{STATUS[r.status]}</Pill>
            </div>
            <p className="whitespace-pre-wrap">{r.content}</p>
            {r.images.length > 0 && <div className="flex gap-2">{r.images.map((u) => <a key={u} href={u} target="_blank"><ProductImage src={u} alt="" sizes="64px" className="size-16" /></a>)}</div>}
            {r.reply && <p className="rounded bg-muted p-2"><strong>Phản hồi:</strong> {r.reply}</p>}
            <div className="flex flex-wrap gap-2">
              {r.status !== "APPROVED" && <ActionButton url={`/api/admin/reviews/${r.id}`} method="PATCH" body={{ status: "APPROVED" }} success="Đã duyệt">Duyệt</ActionButton>}
              {r.status !== "HIDDEN" && <ActionButton url={`/api/admin/reviews/${r.id}`} method="PATCH" body={{ status: "HIDDEN" }} success="Đã ẩn">Ẩn</ActionButton>}
              <PromptAction url={`/api/admin/reviews/${r.id}/reply`} field="content" title="Phản hồi đánh giá" label={r.reply ? "Sửa phản hồi" : "Phản hồi"} initial={r.reply ?? ""} success="Đã phản hồi" />
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-4"><Pagination page={data.page} totalPages={data.totalPages} basePath="/admin/danh-gia" searchParams={{ q, status, rating }} /></div>
    </>
  );
}
