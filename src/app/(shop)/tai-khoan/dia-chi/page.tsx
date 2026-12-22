import type { Metadata } from "next";
import { Suspense } from "react";
import { AddressBook } from "@/components/account/AddressBook";
import { requireUserPage } from "@/server/auth/session";
import { listAddresses } from "@/server/services/address.service";

export const metadata: Metadata = { title: "Sổ địa chỉ" };

export default function AddressesPage() {
  return (
    <section className="space-y-4 rounded-xl border bg-card p-4 sm:p-6">
      <h1 className="text-xl font-bold">Sổ địa chỉ</h1>
      <Suspense fallback={<div className="h-48 animate-pulse rounded-xl bg-muted" />}>
        <Addresses />
      </Suspense>
    </section>
  );
}

async function Addresses() {
  const user = await requireUserPage("/tai-khoan/dia-chi");
  return <AddressBook initial={await listAddresses(user.id)} />;
}
