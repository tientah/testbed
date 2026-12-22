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
import { api, errorMessage } from "@/lib/api-client";
import { formatDateTime } from "@/lib/format";
import { fieldErrors } from "@/lib/form-errors";
import { bannerInputSchema } from "@/lib/validators/admin-marketing";
import { SingleImageInput } from "../ImageInput";
import { EmptyRow, Pill, Table, Td, Th } from "../ui";
import { toLocalInput } from "./VoucherManager";

export type BannerRow = {
  id: string;
  position: string;
  title: string;
  imageUrl: string;
  mobileImageUrl: string | null;
  link: string | null;
  categoryId: string | null;
  categoryName?: string | null;
  startsAt: Date | string | null;
  endsAt: Date | string | null;
  sortOrder: number;
  isActive: boolean;
};

const POS: Record<string, string> = { HOME_SLIDER: "Trang chủ — slider lớn", HOME_SIDE: "Trang chủ — bên cạnh slider", CATEGORY: "Đầu trang danh mục" };

export function BannerManager({ rows, categories }: { rows: BannerRow[]; categories: { id: string; name: string }[] }) {
  const router = useRouter();
  const [edit, setEdit] = useState<{ id: string | null; d: BannerRow } | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const set = (p: Partial<BannerRow>) => setEdit((e) => (e ? { ...e, d: { ...e.d, ...p } } : e));
  const sel = "h-10 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm";

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!edit) return;
    const d = { ...edit.d, startsAt: edit.d.startsAt || null, endsAt: edit.d.endsAt || null };
    const parsed = bannerInputSchema.safeParse(d);
    if (!parsed.success) return setErrors(fieldErrors(parsed.error));
    setErrors({});
    setBusy(true);
    try {
      await api(edit.id ? `/api/admin/banners/${edit.id}` : "/api/admin/banners", { method: edit.id ? "PATCH" : "POST", body: parsed.data });
      toast.success("Đã lưu banner");
      setEdit(null);
      router.refresh();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="mb-3 flex justify-end">
        <Button onClick={() => { setErrors({}); setEdit({ id: null, d: { id: "", position: "HOME_SLIDER", title: "", imageUrl: "", mobileImageUrl: null, link: "", categoryId: null, startsAt: null, endsAt: null, sortOrder: 0, isActive: true } }); }}><Plus /> Thêm banner</Button>
      </div>
      <Table>
        <thead><tr><Th>Ảnh</Th><Th>Tiêu đề</Th><Th>Vị trí</Th><Th>Thời gian</Th><Th className="text-right">Thứ tự</Th><Th>Trạng thái</Th><Th /></tr></thead>
        <tbody>
          {rows.length === 0 && <EmptyRow colSpan={7} text="Chưa có banner — trang chủ đang dùng banner mặc định" />}
          {rows.map((b) => (
            <tr key={b.id}>
              <Td><ProductImage src={b.imageUrl} alt="" sizes="120px" className="h-12 w-28" /></Td>
              <Td>{b.title}{b.link && <span className="block text-xs text-muted-foreground">{b.link}</span>}</Td>
              <Td>{POS[b.position]}{b.categoryName && <span className="block text-xs text-muted-foreground">{b.categoryName}</span>}</Td>
              <Td className="text-xs">{b.startsAt ? formatDateTime(b.startsAt) : "—"} → {b.endsAt ? formatDateTime(b.endsAt) : "—"}</Td>
              <Td className="text-right">{b.sortOrder}</Td>
              <Td>{b.isActive ? <Pill tone="green">Bật</Pill> : <Pill>Tắt</Pill>}</Td>
              <Td className="text-right whitespace-nowrap">
                <Button size="icon-sm" variant="ghost" aria-label={`Sửa ${b.title}`} onClick={() => { setErrors({}); setEdit({ id: b.id, d: b }); }}><Pencil /></Button>
                <Button size="icon-sm" variant="ghost" aria-label={`Xóa ${b.title}`} onClick={async () => {
                  if (!confirm(`Xóa banner "${b.title}"?`)) return;
                  try { await api(`/api/admin/banners/${b.id}`, { method: "DELETE" }); router.refresh(); } catch (e) { toast.error(errorMessage(e)); }
                }}><Trash2 /></Button>
              </Td>
            </tr>
          ))}
        </tbody>
      </Table>

      <Dialog open={!!edit} onOpenChange={(o) => !o && setEdit(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader><DialogTitle>{edit?.id ? "Sửa banner" : "Thêm banner"}</DialogTitle></DialogHeader>
          {edit && (
            <form id="banner-form" onSubmit={save} noValidate className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2"><FormField id="b-title" label="Tiêu đề (cũng dùng làm mô tả ảnh)" value={edit.d.title} onChange={(e) => set({ title: e.target.value })} error={errors.title} /></div>
              <div className="space-y-1.5">
                <Label htmlFor="b-pos">Vị trí</Label>
                <select id="b-pos" className={sel} value={edit.d.position} onChange={(e) => set({ position: e.target.value })}>
                  {Object.entries(POS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </div>
              {edit.d.position === "CATEGORY" ? (
                <div className="space-y-1.5">
                  <Label htmlFor="b-cat">Danh mục</Label>
                  <select id="b-cat" className={sel} value={edit.d.categoryId ?? ""} onChange={(e) => set({ categoryId: e.target.value || null })}>
                    <option value="">— Chọn —</option>
                    {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                  {errors.categoryId && <p className="text-sm text-destructive">{errors.categoryId}</p>}
                </div>
              ) : <div />}
              <div className="space-y-1.5">
                <span className="text-sm font-medium">Ảnh (máy tính) — gợi ý 1200×400</span>
                <SingleImageInput folder="banners" value={edit.d.imageUrl || null} onChange={(url) => set({ imageUrl: url ?? "" })} />
                {errors.imageUrl && <p className="text-sm text-destructive">{errors.imageUrl}</p>}
              </div>
              <div className="space-y-1.5">
                <span className="text-sm font-medium">Ảnh điện thoại (tùy chọn)</span>
                <SingleImageInput folder="banners" value={edit.d.mobileImageUrl} onChange={(url) => set({ mobileImageUrl: url })} />
              </div>
              <FormField id="b-link" label="Liên kết khi bấm (/danh-muc/... hoặc https://...)" value={edit.d.link ?? ""} onChange={(e) => set({ link: e.target.value })} error={errors.link} />
              <FormField id="b-order" label="Thứ tự" inputMode="numeric" value={edit.d.sortOrder} onChange={(e) => set({ sortOrder: Number(e.target.value.replace(/[^\d-]/g, "")) || 0 })} />
              <FormField id="b-start" label="Bắt đầu (tùy chọn)" type="datetime-local" value={toLocalInput(edit.d.startsAt)} onChange={(e) => set({ startsAt: e.target.value || null })} />
              <FormField id="b-end" label="Kết thúc (tùy chọn)" type="datetime-local" value={toLocalInput(edit.d.endsAt)} onChange={(e) => set({ endsAt: e.target.value || null })} error={errors.endsAt} />
              <label className="flex items-center gap-2 text-sm"><Checkbox checked={edit.d.isActive} onCheckedChange={(c) => set({ isActive: !!c })} /> Đang bật</label>
            </form>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEdit(null)}>Hủy</Button>
            <Button type="submit" form="banner-form" disabled={busy}>{busy && <Loader2 className="animate-spin" />} Lưu</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
