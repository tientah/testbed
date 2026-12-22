"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowDown, ArrowUp, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { FormField } from "@/components/auth/FormField";
import { CATEGORY_ICON_NAMES, CategoryIcon } from "@/components/common/CategoryIcon";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ApiError, api, errorMessage } from "@/lib/api-client";
import { fieldErrors } from "@/lib/form-errors";
import { slugify } from "@/lib/text";
import { cn } from "@/lib/utils";
import { categoryInputSchema } from "@/lib/validators/admin-catalog";
import { SingleImageInput } from "../ImageInput";
import { Pill } from "../ui";

export type CategoryRow = {
  id: string;
  parentId: string | null;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  icon: string | null;
  isActive: boolean;
  metaTitle: string | null;
  metaDescription: string | null;
  productCount: number;
  depth: number;
};

type Draft = Omit<CategoryRow, "id" | "productCount" | "depth">;
const EMPTY: Draft = { parentId: null, name: "", slug: "", description: null, imageUrl: null, icon: null, isActive: true, metaTitle: null, metaDescription: null };

/** Cây danh mục: thêm/sửa/xóa, đổi thứ tự trong cùng cấp (AD-12) */
export function CategoryManager({ rows, canManage }: { rows: CategoryRow[]; canManage: boolean }) {
  const router = useRouter();
  const [editing, setEditing] = useState<{ id: string | null; draft: Draft } | null>(null);
  const [slugTouched, setSlugTouched] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const siblings = (r: CategoryRow) => rows.filter((x) => x.parentId === r.parentId);

  async function call(fn: () => Promise<unknown>, ok: string) {
    setBusy(true);
    try {
      await fn();
      toast.success(ok);
      router.refresh();
      return true;
    } catch (e) {
      toast.error(errorMessage(e));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function move(r: CategoryRow, d: -1 | 1) {
    const list = siblings(r).map((x) => x.id);
    const i = list.indexOf(r.id);
    [list[i], list[i + d]] = [list[i + d], list[i]];
    await call(() => api("/api/admin/categories/reorder", { method: "PUT", body: { ids: list } }), "Đã đổi thứ tự");
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    const parsed = categoryInputSchema.safeParse(editing.draft);
    if (!parsed.success) return setErrors(fieldErrors(parsed.error));
    setErrors({});
    setBusy(true);
    try {
      if (editing.id) await api(`/api/admin/categories/${editing.id}`, { method: "PATCH", body: parsed.data });
      else await api("/api/admin/categories", { method: "POST", body: parsed.data });
      toast.success("Đã lưu danh mục");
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

  const open = (id: string | null, draft: Draft) => {
    setErrors({});
    setSlugTouched(!!id);
    setEditing({ id, draft });
  };
  const set = (patch: Partial<Draft>) => setEditing((e) => (e ? { ...e, draft: { ...e.draft, ...patch } } : e));

  return (
    <div className="space-y-3">
      {canManage && (
        <Button onClick={() => open(null, EMPTY)}>
          <Plus /> Thêm danh mục gốc
        </Button>
      )}
      <ul className="divide-y rounded-xl border bg-background">
        {rows.map((r) => {
          const sib = siblings(r);
          const idx = sib.findIndex((x) => x.id === r.id);
          return (
            <li key={r.id} className={cn("flex flex-wrap items-center gap-2 px-3 py-2 text-sm", !r.isActive && "opacity-60")} style={{ paddingLeft: 12 + r.depth * 28 }}>
              <CategoryIcon name={r.icon} className="size-4 text-muted-foreground" />
              <span className="font-medium">{r.name}</span>
              <span className="text-xs text-muted-foreground">/{r.slug}</span>
              <Pill tone={r.productCount ? "blue" : "gray"}>{r.productCount} SP</Pill>
              {!r.isActive && <Pill tone="amber">Đang tắt</Pill>}
              {canManage && (
                <span className="ml-auto flex items-center gap-0.5">
                  <Button variant="ghost" size="icon-sm" disabled={busy || idx === 0} onClick={() => move(r, -1)} aria-label="Lên">
                    <ArrowUp />
                  </Button>
                  <Button variant="ghost" size="icon-sm" disabled={busy || idx === sib.length - 1} onClick={() => move(r, 1)} aria-label="Xuống">
                    <ArrowDown />
                  </Button>
                  {r.depth < 2 && (
                    <Button variant="ghost" size="sm" onClick={() => open(null, { ...EMPTY, parentId: r.id })}>
                      <Plus /> Con
                    </Button>
                  )}
                  <Button variant="ghost" size="icon-sm" onClick={() => { const { id: _i, productCount: _p, depth: _d, ...d } = r; open(r.id, d); }} aria-label={`Sửa ${r.name}`}>
                    <Pencil />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="text-destructive"
                    disabled={busy}
                    aria-label={`Xóa ${r.name}`}
                    onClick={() => confirm(`Xóa danh mục "${r.name}"?`) && call(() => api(`/api/admin/categories/${r.id}`, { method: "DELETE" }), "Đã xóa danh mục")}
                  >
                    <Trash2 />
                  </Button>
                </span>
              )}
            </li>
          );
        })}
      </ul>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing?.id ? "Sửa danh mục" : "Thêm danh mục"}</DialogTitle>
          </DialogHeader>
          {editing && (
            <form onSubmit={save} noValidate className="space-y-3">
              <FormField
                id="cat-name"
                label="Tên danh mục"
                value={editing.draft.name}
                onChange={(e) => set({ name: e.target.value, ...(slugTouched ? {} : { slug: slugify(e.target.value) }) })}
                error={errors.name}
              />
              <FormField
                id="cat-slug"
                label="Slug (đường dẫn)"
                value={editing.draft.slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  set({ slug: e.target.value });
                }}
                error={errors.slug}
              />
              <div className="space-y-1.5">
                <Label htmlFor="cat-parent">Danh mục cha</Label>
                <select
                  id="cat-parent"
                  className="h-10 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm"
                  value={editing.draft.parentId ?? ""}
                  onChange={(e) => set({ parentId: e.target.value || null })}
                >
                  <option value="">— Không (danh mục gốc) —</option>
                  {rows
                    .filter((r) => r.id !== editing.id && r.depth < 2)
                    .map((r) => (
                      <option key={r.id} value={r.id}>
                        {"— ".repeat(r.depth)}
                        {r.name}
                      </option>
                    ))}
                </select>
                {errors.parentId && <p className="text-sm text-destructive">{errors.parentId}</p>}
              </div>
              <div className="space-y-1.5">
                <Label>Biểu tượng</Label>
                <div className="flex flex-wrap gap-1.5">
                  {[null, ...CATEGORY_ICON_NAMES].map((n) => (
                    <button
                      key={n ?? "none"}
                      type="button"
                      aria-label={n ?? "Không có"}
                      aria-pressed={editing.draft.icon === n}
                      onClick={() => set({ icon: n })}
                      className={cn("grid size-9 place-items-center rounded-lg border", editing.draft.icon === n && "border-primary bg-primary/10 text-primary")}
                    >
                      {n ? <CategoryIcon name={n} className="size-4" /> : "—"}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Ảnh</Label>
                <SingleImageInput value={editing.draft.imageUrl} onChange={(url) => set({ imageUrl: url })} folder="categories" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cat-desc">Mô tả</Label>
                <Textarea id="cat-desc" value={editing.draft.description ?? ""} onChange={(e) => set({ description: e.target.value })} />
              </div>
              <FormField id="cat-mt" label="Meta title (SEO)" value={editing.draft.metaTitle ?? ""} onChange={(e) => set({ metaTitle: e.target.value })} />
              <FormField id="cat-md" label="Meta description (SEO)" value={editing.draft.metaDescription ?? ""} onChange={(e) => set({ metaDescription: e.target.value })} />
              <label className="flex items-center gap-2 text-sm">
                <Checkbox checked={editing.draft.isActive} onCheckedChange={(c) => set({ isActive: !!c })} /> Hiển thị trên cửa hàng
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
