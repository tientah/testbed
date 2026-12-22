import type { Metadata } from "next";
import { NoPermission, PageHeader } from "@/components/admin/ui";
import { NewTicketForm } from "@/components/admin/warranty/TicketForms";
import { hasPermission } from "@/lib/permissions";
import { requireAdminPage } from "@/server/auth/session";

export const metadata: Metadata = { title: "Tiếp nhận bảo hành" };

export default async function NewTicketPage() {
  const user = await requireAdminPage("/admin/bao-hanh/moi");
  if (!hasPermission(user.role, "warranty:manage")) return <NoPermission />;
  return (
    <>
      <PageHeader title="Tiếp nhận máy bảo hành" back={{ href: "/admin/bao-hanh", label: "Bảo hành" }} />
      <NewTicketForm />
    </>
  );
}
