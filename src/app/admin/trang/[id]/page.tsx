import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageForm } from "@/components/admin/content/PageForm";
import { NoPermission, PageHeader } from "@/components/admin/ui";
import { hasPermission } from "@/lib/permissions";
import { requireAdminPage } from "@/server/auth/session";
import { getPage } from "@/server/services/admin/page.admin";

export const metadata: Metadata = { title: "Sửa trang" };

export default async function EditPage({ params }: PageProps<"/admin/trang/[id]">) {
  const { id } = await params;
  const user = await requireAdminPage(`/admin/trang/${id}`);
  if (!hasPermission(user.role, "content:manage")) return <NoPermission />;
  if (id === "moi") {
    return (
      <>
        <PageHeader back={{ href: "/admin/trang", label: "Trang tĩnh" }} title="Thêm trang" />
        <PageForm id={null} initial={{ slug: "", title: "", content: "", metaTitle: null, metaDescription: null, isPublished: true }} />
      </>
    );
  }
  const p = await getPage(id);
  if (!p) notFound();
  return (
    <>
      <PageHeader back={{ href: "/admin/trang", label: "Trang tĩnh" }} title={p.title} />
      <PageForm id={p.id} initial={{ slug: p.slug, title: p.title, content: p.content, metaTitle: p.metaTitle, metaDescription: p.metaDescription, isPublished: p.isPublished }} />
    </>
  );
}
