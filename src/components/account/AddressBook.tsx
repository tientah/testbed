"use client";

import { useState } from "react";
import { Loader2, MapPin, Plus } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/common/EmptyState";
import { AddressFields, EMPTY_ADDRESS, type AddressDraft } from "@/components/shop/address/AddressFields";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ApiError, api, errorMessage } from "@/lib/api-client";
import { LIMITS } from "@/lib/constants";
import { fieldErrors } from "@/lib/form-errors";
import { formatAddress, savedAddressSchema } from "@/lib/validators/address";

export type AddressItem = AddressDraft & { id: string; provinceName: string; wardName: string; isDefault: boolean };

/** Sổ địa chỉ — FE-42 */
export function AddressBook({ initial }: { initial: AddressItem[] }) {
  const [list, setList] = useState(initial);
  const [editing, setEditing] = useState<AddressItem | "new" | null>(null);
  const [draft, setDraft] = useState<AddressDraft>(EMPTY_ADDRESS);
  const [isDefault, setIsDefault] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);

  function open(target: AddressItem | "new") {
    setEditing(target);
    setErrors({});
    if (target === "new") {
      setDraft(EMPTY_ADDRESS);
      setIsDefault(list.length === 0);
    } else {
      const { fullName, phone, provinceCode, wardCode, street } = target;
      setDraft({ fullName, phone, provinceCode, wardCode, street });
      setIsDefault(target.isDefault);
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const parsed = savedAddressSchema.safeParse({ ...draft, isDefault });
    if (!parsed.success) return setErrors(fieldErrors(parsed.error));
    setBusy("save");
    try {
      if (editing === "new") {
        await api("/api/me/addresses", { method: "POST", body: parsed.data });
        setList(await api<AddressItem[]>("/api/me/addresses"));
      } else if (editing) {
        setList(await api<AddressItem[]>(`/api/me/addresses/${editing.id}`, { method: "PATCH", body: parsed.data }));
      }
      setEditing(null);
      toast.success("Đã lưu địa chỉ");
    } catch (err) {
      const field = err instanceof ApiError ? (err.details as { field?: string } | undefined)?.field : undefined;
      if (field) setErrors({ [field]: errorMessage(err) });
      else toast.error(errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  async function act(id: string, fn: () => Promise<AddressItem[]>, msg: string) {
    setBusy(id);
    try {
      setList(await fn());
      toast.success(msg);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          {list.length}/{LIMITS.maxAddresses} địa chỉ
        </p>
        <Button onClick={() => open("new")} disabled={list.length >= LIMITS.maxAddresses}>
          <Plus /> Thêm địa chỉ
        </Button>
      </div>

      {list.length === 0 ? (
        <EmptyState icon={MapPin} title="Chưa có địa chỉ nào" description="Lưu địa chỉ để đặt hàng nhanh hơn." />
      ) : (
        <ul className="divide-y rounded-xl border bg-card">
          {list.map((a) => (
            <li key={a.id} className="flex flex-wrap items-start justify-between gap-3 p-4 text-sm">
              <div>
                <p>
                  <span className="font-medium">{a.fullName}</span> · {a.phone}
                  {a.isDefault && <span className="ml-2 rounded bg-primary/10 px-1.5 py-0.5 text-xs text-primary">Mặc định</span>}
                </p>
                <p className="text-muted-foreground">{formatAddress(a)}</p>
              </div>
              <div className="flex flex-wrap gap-1">
                <Button variant="ghost" size="sm" disabled={!!busy} onClick={() => open(a)}>
                  Sửa
                </Button>
                {!a.isDefault && (
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={!!busy}
                    onClick={() => act(a.id, () => api(`/api/me/addresses/${a.id}/default`, { method: "POST" }), "Đã đặt làm mặc định")}
                  >
                    Đặt mặc định
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-destructive"
                  disabled={!!busy}
                  onClick={() => {
                    if (confirm("Xóa địa chỉ này?")) void act(a.id, () => api(`/api/me/addresses/${a.id}`, { method: "DELETE" }), "Đã xóa địa chỉ");
                  }}
                >
                  {busy === a.id ? <Loader2 className="animate-spin" /> : "Xóa"}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{editing === "new" ? "Thêm địa chỉ mới" : "Sửa địa chỉ"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={save} noValidate className="space-y-4">
            <AddressFields idPrefix="ab" value={draft} onChange={setDraft} errors={errors} />
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <Checkbox checked={isDefault} onCheckedChange={(c) => setIsDefault(!!c)} /> Đặt làm địa chỉ mặc định
            </label>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditing(null)}>
                Hủy
              </Button>
              <Button type="submit" disabled={busy === "save"}>
                {busy === "save" && <Loader2 className="animate-spin" />} Lưu địa chỉ
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
