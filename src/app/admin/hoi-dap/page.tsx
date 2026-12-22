import type { Metadata } from "next";
import Link from "next/link";
import { ActionButton } from "@/components/admin/ActionButton";
import { ListToolbar } from "@/components/admin/ListToolbar";
import { PromptAction } from "@/components/admin/PromptAction";
import { NoPermission, PageHeader, Pill } from "@/components/admin/ui";
import { Pagination } from "@/components/common/Pagination";
import { formatDateTime } from "@/lib/format";
import { hasPermission } from "@/lib/permissions";
import { requireAdminPage } from "@/server/auth/session";
import { listQuestions } from "@/server/services/admin/content.admin";

export const metadata: Metadata = { title: "Hỏi đáp" };
const STATUS: Record<string, string> = { PENDING: "Chờ trả lời", ANSWERED: "Đã trả lời", HIDDEN: "Đã ẩn" };

export default async function QuestionsAdminPage({ searchParams }: PageProps<"/admin/hoi-dap">) {
  const user = await requireAdminPage("/admin/hoi-dap");
  if (!hasPermission(user.role, "content:moderate")) return <NoPermission />;
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : undefined;
  const status = typeof sp.status === "string" ? sp.status : undefined;
  const data = await listQuestions({ q, status, page: Number(sp.page) || 1 });
  return (
    <>
      <PageHeader title="Hỏi đáp sản phẩm" />
      <ListToolbar searchPlaceholder="Nội dung, tên sản phẩm…" filters={[{ key: "status", label: "Trạng thái", options: Object.entries(STATUS).map(([value, label]) => ({ value, label })) }]} />
      <ul className="space-y-3">
        {data.items.length === 0 && <li className="rounded-xl border p-6 text-center text-sm text-muted-foreground">Không có câu hỏi</li>}
        {data.items.map((x) => (
          <li key={x.id} className="space-y-2 rounded-xl border bg-background p-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p>{x.user.name} · <Link href={`/san-pham/${x.product.slug}#hoi-dap`} target="_blank" className="text-primary hover:underline">{x.product.name}</Link> · {formatDateTime(x.createdAt)}</p>
              <Pill tone={x.status === "ANSWERED" ? "green" : x.status === "PENDING" ? "amber" : "gray"}>{STATUS[x.status]}</Pill>
            </div>
            <p className="font-medium">{x.content}</p>
            {x.answer && <p className="rounded bg-muted p-2"><strong>{x.answeredBy?.name ?? "ShopNow"}:</strong> {x.answer}</p>}
            <div className="flex gap-2">
              <PromptAction url={`/api/admin/questions/${x.id}/answer`} field="content" title="Trả lời câu hỏi" label={x.answer ? "Sửa câu trả lời" : "Trả lời"} initial={x.answer ?? ""} variant={x.answer ? "outline" : "default"} success="Đã trả lời" />
              {x.status !== "HIDDEN" && <ActionButton url={`/api/admin/questions/${x.id}/hide`} confirm="Ẩn câu hỏi này?" success="Đã ẩn">Ẩn</ActionButton>}
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-4"><Pagination page={data.page} totalPages={data.totalPages} basePath="/admin/hoi-dap" searchParams={{ q, status }} /></div>
    </>
  );
}
