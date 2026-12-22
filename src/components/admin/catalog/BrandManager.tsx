"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { FormField } from "@/components/auth/FormField";
import { ProductImage } from "@/components/common/ProductImage";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ApiError, api, errorMessage } from "@/lib/api-client";
import { fieldErrors } from "@/lib/form-errors";
import { slugify } from "@/lib/text";
import { brandInputSchema } from "@/lib/validators/admin-catalog";
import { SingleImageInput } from "../ImageInput";
import { Pill, Table, Td, Th } from "../ui";

export type BrandRow = { id: string; name: string; slug: string; logoUrl: string | null; description: string | null; isActive: boolean; productCount: number };
type Draft = Omit<BrandRow, "id" | "productCount">;
const EMPTY: Draft = { name: "", slug: "", logoUrl: null, description: null, isActive: true };

export function BrandManager({ rows, canManage }: { rows: BrandRow[]; canManage: boolean }) {
  const router = useRouter();
  const [editing, setEditing] = useState<{ id: string | null; draft: Draft } | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const set = (p: Partial<Draft>) => setEditing((e) => (e ? { ...e, draft: { ...e.draft, ...p } } : e));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    const parsed = brandInputSchema.safeParse(editing.draft);
    if (!parsed.success) return setErrors(fieldErrors(parsed.error));
    setBusy(true);
    try {
      await api(editing.id ? `/api/admin/brands/${editing.id}` : "/api/admin/brands", { method: editing.id ? "PATCH" : "POST", body: parsed.data });
      toast.success("Đã lưu thương hiệu");
      setEditing(null);
      router.refresh();
    } catch (err) {
      const field = err instanceof ApiError ? (err.details as { field?: string } | undefined)?.field : undefined;
      if (field) setErrors({ [field]: errorMessage(err) });
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function remove(b: BrandRow) {
    if (!confirm(`Xóa thương hiệu "${b.name}"?`)) return;
    try {
      await api(`/api/admin/brands/${b.id}`, { method: "DELETE" });
      toast.success("Đã xóa");
      router.refresh();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  }

  return (
    <div className="space-y-3">
      {canManage && (
        <Button onClick={() => { setErrors({}); setEditing({ id: null, draft: EMPTY }); }}>
          <Plus /> Thêm thương hiệu
        </Button>
      )}
      <Table>
        <thead>
          <tr>
            <Th>Logo</Th>
            <Th>Tên</Th>
            <Th>Slug</Th>
            <Th>Sản phẩm</Th>
            <Th>Trạng thái</Th>
            {canManage && <Th />}
          </tr>
        </thead>
        <tbody>
          {rows.map((b) => (
            <tr key={b.id}>
              <Td>
                <ProductImage src={b.logoUrl} alt="" sizes="40px" className="size-10" />
              </Td>
              <Td className="font-medium">{b.name}</Td>
              <Td className="text-muted-foreground">{b.slug}</Td>
              <Td>{b.productCount}</Td>
              <Td>{b.isActive ? <Pill tone="green">Đang hiện</Pill> : <Pill tone="amber">Đang tắt</Pill>}</Td>
              {canManage && (
                <Td className="text-right whitespace-nowrap">
                  <Button variant="ghost" size="icon-sm" aria-label={`Sửa ${b.name}`} onClick={() => { const { id, productCount: _p, ...d } = b; setErrors({}); setEditing({ id, draft: d }); }}>
                    <Pencil />
                  </Button>
                  <Button variant="ghost" size="icon-sm" className="text-destructive" aria-label={`Xóa ${b.name}`} onClick={() => remove(b)}>
                    <Trash2 />
                  </Button>
                </Td>
              )}
            </tr>
          ))}
        </tbody>
      </Table>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing?.id ? "Sửa thương hiệu" : "Thêm thương hiệu"}</DialogTitle>
          </DialogHeader>
          {editing && (
            <form onSubmit={save} noValidate className="space-y-3">
              <FormField id="b-name" label="Tên" value={editing.draft.name} onChange={(e) => set({ name: e.target.value, ...(editing.id ? {} : { slug: slugify(e.target.value) }) })} error={errors.name} />
              <FormField id="b-slug" label="Slug" value={editing.draft.slug} onChange={(e) => set({ slug: e.target.value })} error={errors.slug} />
              <div className="space-y-1.5">
                <Label>Logo</Label>
                <SingleImageInput value={editing.draft.logoUrl} onChange={(url) => set({ logoUrl: url })} folder="brands" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="b-desc">Mô tả</Label>
                <Textarea id="b-desc" value={editing.draft.description ?? ""} onChange={(e) => set({ description: e.target.value })} />
              </div>
              <label className="flex items-center gap-2 text-sm">
                <Checkbox checked={editing.draft.isActive} onCheckedChange={(c) => set({ isActive: !!c })} /> Hiển thị
              </label>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setEditing(null)}>
                  Hủy
                </Button>
                <Button type="submit" disabled={busy}>
                  {busy && <Loader2 className="animate-spin" />} Lưu
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
