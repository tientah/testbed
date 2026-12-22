"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2, Search } from "lucide-react";
import { toast } from "sonner";
import { FormField } from "@/components/auth/FormField";
import { Button } from "@/components/ui/button";
import { api, errorMessage } from "@/lib/api-client";

export function OrderLookupForm({ initialCode = "" }: { initialCode?: string }) {
  const router = useRouter();
  const [code, setCode] = useState(initialCode);
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
          const r = await api<{ code: string }>("/api/orders/lookup", { method: "POST", body: { code, phone } });
          router.push(`/tra-cuu-don-hang?code=${r.code}`);
          router.refresh();
        } catch (err) {
          toast.error(errorMessage(err));
        } finally {
          setBusy(false);
        }
      }}
    >
      <FormField id="lk-code" label="Mã đơn hàng" placeholder="SN261210ABCDE" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} />
      <FormField id="lk-phone" label="Số điện thoại nhận hàng" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
      <Button type="submit" className="h-10" disabled={busy || !code || !phone}>{busy ? <Loader2 className="animate-spin" /> : <Search />} Tra cứu</Button>
    </form>
  );
}

export function SerialLookupForm({ initial = "" }: { initial?: string }) {
  const router = useRouter();
  const [q, setQ] = useState(initial);
  return (
    <form
      role="search"
      className="flex gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (q.trim()) router.push(`/bao-hanh?q=${encodeURIComponent(q.trim().toUpperCase())}`);
      }}
    >
      <label htmlFor="wl-q" className="sr-only">Serial / IMEI</label>
      <input id="wl-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nhập số serial hoặc IMEI (bấm *#06# trên điện thoại)" className="h-11 flex-1 rounded-lg border border-input bg-background px-3 text-sm" />
      <Button type="submit" className="h-11"><Search /> Tra cứu</Button>
    </form>
  );
}
