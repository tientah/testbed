"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { api, errorMessage } from "@/lib/api-client";
import { INSTALLMENT_STATUS_LABELS } from "@/lib/validators/installment";

export function InstallmentRowActions({ id, status, note }: { id: string; status: string; note: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <select
      aria-label="Cập nhật trạng thái"
      disabled={busy}
      value={status}
      className="h-8 rounded-md border bg-background px-2 text-sm"
      onChange={async (e) => {
        const next = e.target.value;
        const n = window.prompt("Ghi chú (không bắt buộc)", note) ?? note;
        setBusy(true);
        try {
          await api(`/api/admin/installments/${id}`, { method: "PATCH", body: { status: next, note: n } });
          toast.success("Đã cập nhật");
          router.refresh();
        } catch (err) {
          toast.error(errorMessage(err));
        } finally {
          setBusy(false);
        }
      }}
    >
      {Object.entries(INSTALLMENT_STATUS_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  );
}
