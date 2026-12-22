import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ReturnRequestForm } from "@/components/account/ReturnRequestForm";
import { AppError } from "@/lib/errors";
import { formatDate } from "@/lib/format";
import { requireUserPage } from "@/server/auth/session";
import { returnableItems } from "@/server/services/return.service";

export const metadata: Metadata = { title: "Yêu cầu đổi trả" };

export default function NewReturnPage({ searchParams }: PageProps<"/tai-khoan/doi-tra/moi">) {
  return (
    <section className="space-y-4">
      <h1 className="text-xl font-bold">Yêu cầu đổi trả</h1>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-muted" />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </section>
  );
}

async function Content({ searchParams }: Pick<PageProps<"/tai-khoan/doi-tra/moi">, "searchParams">) {
  const order = (await searchParams).order;
  const user = await requireUserPage("/tai-khoan/doi-tra");
  if (typeof order !== "string") notFound();
  const r = await returnableItems(user.id, order.toUpperCase()).catch((e) => {
    if (e instanceof AppError && e.code === "NOT_FOUND") notFound();
    throw e;
  });
  if (!r.order.eligible) {
    return (
      <p className="rounded-xl border bg-card p-4 text-sm">
        Đơn <strong>{r.order.code}</strong> không còn trong thời hạn đổi trả{r.order.deadline ? ` (hạn ${formatDate(r.order.deadline)})` : ""}. Nếu sản phẩm lỗi, vui lòng dùng{" "}
        <Link href="/bao-hanh" className="text-primary underline">dịch vụ bảo hành</Link>.
      </p>
    );
  }
  return (
    <div className="space-y-3 rounded-xl border bg-card p-4 sm:p-6">
      <p className="text-sm text-muted-foreground">Đơn <strong className="text-foreground">{r.order.code}</strong> · hạn đổi trả đến {formatDate(r.order.deadline!)}</p>
      <ReturnRequestForm orderCode={r.order.code} items={r.items} />
    </div>
  );
}
