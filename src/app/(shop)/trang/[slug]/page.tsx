import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Breadcrumb } from "@/components/common/Breadcrumb";
import { getPublishedPage } from "@/server/services/page.service";

export async function generateMetadata({ params }: PageProps<"/trang/[slug]">): Promise<Metadata> {
  const page = await getPublishedPage((await params).slug);
  return page ? { title: page.metaTitle ?? page.title, description: page.metaDescription ?? undefined } : { title: "Không tìm thấy trang" };
}

export default function StaticPage({ params }: PageProps<"/trang/[slug]">) {
  return (
    <div className="container-page max-w-3xl space-y-4 py-6">
      <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-muted" />}>
        <Content params={params} />
      </Suspense>
    </div>
  );
}

async function Content({ params }: Pick<PageProps<"/trang/[slug]">, "params">) {
  const page = await getPublishedPage((await params).slug);
  if (!page) notFound();
  return (
    <>
      <Breadcrumb items={[{ label: page.title }]} />
      <h1 className="text-2xl font-bold">{page.title}</h1>
      {/* Nội dung do quản trị viên nhập. TODO(GĐ5): làm sạch HTML khi lưu từ trình soạn thảo admin. */}
      <article className="space-y-3 text-sm leading-relaxed [&_h2]:mt-4 [&_h2]:text-lg [&_h2]:font-semibold [&_li]:ml-5 [&_ul]:list-disc" dangerouslySetInnerHTML={{ __html: page.content }} />
    </>
  );
}
