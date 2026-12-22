"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { api, errorMessage } from "@/lib/api-client";

/** Tạo giao dịch mới rồi chuyển sang cổng thanh toán (dùng cho cả "Thanh toán lại") */
export function PayButton({ code, label }: { code: string; label: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <Button
      size="lg"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          const r = await api<{ url: string }>(`/api/orders/${code}/pay`, { method: "POST" });
          window.location.href = r.url;
        } catch (e) {
          toast.error(errorMessage(e));
          setBusy(false);
        }
      }}
    >
      {busy && <Loader2 className="animate-spin" />} {label}
    </Button>
  );
}

export function SimulateButtons({ paymentId, returnTo }: { paymentId: string; returnTo: string }) {
  const [busy, setBusy] = useState(false);
  const run = async (success: boolean) => {
    setBusy(true);
    try {
      await api("/api/payments/simulate", { method: "POST", body: { paymentId, success } });
      window.location.href = returnTo;
    } catch (e) {
      toast.error(errorMessage(e));
      setBusy(false);
    }
  };
  return (
    <div className="flex flex-wrap justify-center gap-3">
      <Button size="lg" disabled={busy} onClick={() => run(true)}>Giả lập thanh toán THÀNH CÔNG</Button>
      <Button size="lg" variant="outline" disabled={busy} onClick={() => run(false)}>Giả lập THẤT BẠI</Button>
    </div>
  );
}
