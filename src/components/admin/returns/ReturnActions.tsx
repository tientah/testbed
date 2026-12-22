"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { api, errorMessage } from "@/lib/api-client";
import { formatVND } from "@/lib/format";
import { Panel } from "../ui";

export function ReceiveForm({ id, items }: { id: string; items: { id: string; label: string }[] }) {
  const router = useRouter();
  const [cond, setCond] = useState<Record<string, "RESTOCK" | "DEFECTIVE">>(Object.fromEntries(items.map((i) => [i.id, "RESTOCK"])));
  const [busy, setBusy] = useState(false);
  return (
    <Panel title="Nhận hàng trả về">
      <ul className="space-y-2 text-sm">
        {items.map((i) => (
          <li key={i.id} className="flex flex-wrap items-center justify-between gap-2">
            <span>{i.label}</span>
            <select aria-label={`Tình trạng ${i.label}`} value={cond[i.id]} onChange={(e) => setCond((m) => ({ ...m, [i.id]: e.target.value as "RESTOCK" | "DEFECTIVE" }))} className="h-9 rounded-md border bg-background px-2">
              <option value="RESTOCK">Còn tốt — nhập lại kho</option>
              <option value="DEFECTIVE">Lỗi — không bán lại</option>
            </select>
          </li>
        ))}
      </ul>
      <Button
        className="mt-3"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            await api(`/api/admin/returns/${id}/receive`, { method: "POST", body: { items: Object.entries(cond).map(([returnItemId, condition]) => ({ returnItemId, condition })) } });
            toast.success("Đã nhận hàng");
            router.refresh();
          } catch (e) {
            toast.error(errorMessage(e));
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy && <Loader2 className="animate-spin" />} Xác nhận đã nhận hàng
      </Button>
    </Panel>
  );
}

export function CompleteForm({ id, type, refundAmount, shippingFee, paymentMethod }: { id: string; type: string; refundAmount: number; shippingFee: number; paymentMethod: string }) {
  const router = useRouter();
  const [method, setMethod] = useState(paymentMethod === "VNPAY" || paymentMethod === "MOMO" ? "GATEWAY" : "BANK_TRANSFER");
  const [ship, setShip] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <Panel title={type === "REFUND" ? "Hoàn tiền & hoàn tất" : "Tạo đơn đổi hàng & hoàn tất"}>
      {type === "REFUND" ? (
        <div className="space-y-2 text-sm">
          <p>Tiền hàng hoàn: <strong>{formatVND(refundAmount)}</strong></p>
          <label className="flex items-center gap-2"><input type="checkbox" checked={ship} onChange={(e) => setShip(e.target.checked)} /> Hoàn cả phí vận chuyển ({formatVND(shippingFee)}) — khi lỗi do shop</label>
          <label className="block">Hình thức hoàn
            <select value={method} onChange={(e) => setMethod(e.target.value)} className="mt-1 block h-9 w-full rounded-md border bg-background px-2">
              <option value="BANK_TRANSFER">Chuyển khoản</option>
              <option value="GATEWAY">Hoàn qua cổng thanh toán</option>
              <option value="CASH">Tiền mặt tại cửa hàng</option>
            </select>
          </label>
          <label className="block">Ghi chú (số tài khoản, mã giao dịch…)
            <input value={note} onChange={(e) => setNote(e.target.value)} className="mt-1 block h-9 w-full rounded-md border bg-background px-2" />
          </label>
          <p className="font-semibold">Tổng hoàn: {formatVND(refundAmount + (ship ? shippingFee : 0))}</p>
        </div>
      ) : (
        <p className="text-sm">Hệ thống tạo đơn đổi hàng 0đ cùng phiên bản (giữ hàng ngay). Đơn mới xử lý như đơn thường.</p>
      )}
      <Button
        className="mt-3"
        disabled={busy}
        onClick={async () => {
          if (!window.confirm("Hoàn tất yêu cầu đổi trả? Không thể hoàn tác.")) return;
          setBusy(true);
          try {
            const r = await api<{ exchangeCode: string | null }>(`/api/admin/returns/${id}/complete`, { method: "POST", body: { refundMethod: type === "REFUND" ? method : undefined, refundShipping: ship, note } });
            toast.success(r.exchangeCode ? `Đã tạo đơn đổi ${r.exchangeCode}` : "Đã hoàn tất");
            router.refresh();
          } catch (e) {
            toast.error(errorMessage(e));
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy && <Loader2 className="animate-spin" />} Hoàn tất
      </Button>
    </Panel>
  );
}
