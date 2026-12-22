"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { FormField } from "@/components/auth/FormField";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ApiError, api, errorMessage } from "@/lib/api-client";
import type { SpecType } from "@/lib/constants";
import { fieldErrors } from "@/lib/form-errors";
import { specInputSchema } from "@/lib/validators/admin-catalog";
import { Panel, Pill } from "../ui";

export type SpecRow = { id: string; key: string; label: string; type: string; unit: string | null; options: string[]; filterable: boolean; comparable: boolean; sortOrder: number; usedBy: number };
export type SpecGroupRow = { id: string; name: string; sortOrder: number; specs: SpecRow[] };

const TYPE_LABELS: Record<SpecType, string> = { TEXT: "Văn bản", NUMBER: "Số", SELECT: "Chọn từ danh sách", BOOLEAN: "Có / Không" };

type SpecDraft = { key: string; label: string; type: SpecType; unit: string; optionsText: string; filterable: boolean; comparable: boolean; sortOrder: number };

/** Bộ thông số kỹ thuật của một danh mục gốc (AD-13) */
export function SpecManager({ categoryId, groups, canManage }: { categoryId: string; groups: SpecGroupRow[]; canManage: boolean }) {
  const router = useRouter();
  const [spec, setSpec] = useState<{ groupId: string; id: string | null; draft: SpecDraft } | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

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

  const addGroup = async () => {
    const name = prompt("Tên nhóm thông số (vd: Màn hình, Pin)");
    if (name?.trim()) await call(() => api(`/api/admin/categories/${categoryId}/spec-groups`, { method: "POST", body: { name: name.trim(), sortOrder: groups.length + 1 } }), "Đã thêm nhóm");
  };
  const renameGroup = async (g: SpecGroupRow) => {
    const name = prompt("Tên nhóm", g.name);
    if (name?.trim()) await call(() => api(`/api/admin/spec-groups/${g.id}`, { method: "PATCH", body: { name: name.trim(), sortOrder: g.sortOrder } }), "Đã đổi tên");
  };

  async function saveSpec(e: React.FormEvent) {
    e.preventDefault();
    if (!spec) return;
    const d = spec.draft;
    const body = {
      key: d.key,
      label: d.label,
      type: d.type,
      unit: d.unit || null,
      options: d.optionsText.split("\n").map((s) => s.trim()).filter(Boolean),
      filterable: d.filterable,
      comparable: d.comparable,
      sortOrder: d.sortOrder,
    };
    const parsed = specInputSchema.safeParse(body);
    if (!parsed.success) return setErrors(fieldErrors(parsed.error));
    setBusy(true);
    try {
      await api(spec.id ? `/api/admin/specs/${spec.id}` : `/api/admin/spec-groups/${spec.groupId}/specs`, { method: spec.id ? "PATCH" : "POST", body: parsed.data });
      toast.success("Đã lưu thông số");
      setSpec(null);
      router.refresh();
    } catch (err) {
      const field = err instanceof ApiError ? (err.details as { field?: string } | undefined)?.field : undefined;
      if (field) setErrors({ [field]: errorMessage(err) });
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const setD = (p: Partial<SpecDraft>) => setSpec((s) => (s ? { ...s, draft: { ...s.draft, ...p } } : s));

  return (
    <div className="space-y-4">
      {groups.map((g) => (
        <Panel
          key={g.id}
          title={g.name}
          actions={
            canManage && (
              <span className="flex gap-1">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setErrors({});
                    setSpec({ groupId: g.id, id: null, draft: { key: "", label: "", type: "TEXT", unit: "", optionsText: "", filterable: false, comparable: true, sortOrder: g.specs.length + 1 } });
                  }}
                >
                  <Plus /> Thông số
                </Button>
                <Button size="icon-sm" variant="ghost" onClick={() => renameGroup(g)} aria-label="Đổi tên nhóm">
                  <Pencil />
                </Button>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  className="text-destructive"
                  aria-label="Xóa nhóm"
                  onClick={() => confirm(`Xóa nhóm "${g.name}"?`) && call(() => api(`/api/admin/spec-groups/${g.id}`, { method: "DELETE" }), "Đã xóa nhóm")}
                >
                  <Trash2 />
                </Button>
              </span>
            )
          }
        >
          {g.specs.length === 0 ? (
            <p className="text-sm text-muted-foreground">Chưa có thông số.</p>
          ) : (
            <ul className="divide-y text-sm">
              {g.specs.map((s) => (
                <li key={s.id} className="flex flex-wrap items-center gap-2 py-2">
                  <span className="font-medium">{s.label}</span>
                  <code className="text-xs text-muted-foreground">{s.key}</code>
                  <Pill>{TYPE_LABELS[s.type as SpecType] ?? s.type}</Pill>
                  {s.unit && <Pill tone="blue">{s.unit}</Pill>}
                  {s.filterable && <Pill tone="green">Bộ lọc</Pill>}
                  {s.comparable && <Pill tone="indigo">So sánh</Pill>}
                  {s.type === "SELECT" && <span className="text-xs text-muted-foreground">{s.options.join(", ")}</span>}
                  <span className="text-xs text-muted-foreground">· {s.usedBy} SP</span>
                  {canManage && (
                    <span className="ml-auto">
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        aria-label={`Sửa ${s.label}`}
                        onClick={() => {
                          setErrors({});
                          setSpec({ groupId: g.id, id: s.id, draft: { key: s.key, label: s.label, type: s.type as SpecType, unit: s.unit ?? "", optionsText: s.options.join("\n"), filterable: s.filterable, comparable: s.comparable, sortOrder: s.sortOrder } });
                        }}
                      >
                        <Pencil />
                      </Button>
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        className="text-destructive"
                        aria-label={`Xóa ${s.label}`}
                        onClick={() =>
                          confirm(s.usedBy ? `Thông số đang có dữ liệu ở ${s.usedBy} sản phẩm, xóa sẽ mất dữ liệu đó. Tiếp tục?` : `Xóa "${s.label}"?`) &&
                          call(() => api(`/api/admin/specs/${s.id}`, { method: "DELETE" }), "Đã xóa")
                        }
                      >
                        <Trash2 />
                      </Button>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Panel>
      ))}
      {canManage && (
        <Button variant="outline" onClick={addGroup} disabled={busy}>
          <Plus /> Thêm nhóm thông số
        </Button>
      )}

      <Dialog open={!!spec} onOpenChange={(o) => !o && setSpec(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{spec?.id ? "Sửa thông số" : "Thêm thông số"}</DialogTitle>
          </DialogHeader>
          {spec && (
            <form onSubmit={saveSpec} noValidate className="space-y-3">
              <FormField id="s-label" label="Tên hiển thị" value={spec.draft.label} onChange={(e) => setD({ label: e.target.value })} error={errors.label} />
              <FormField id="s-key" label="Mã (dùng trong URL bộ lọc, vd ram, screen_size)" value={spec.draft.key} onChange={(e) => setD({ key: e.target.value })} error={errors.key} />
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="s-type">Kiểu</Label>
                  <select id="s-type" className="h-10 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm" value={spec.draft.type} onChange={(e) => setD({ type: e.target.value as SpecType })}>
                    {Object.entries(TYPE_LABELS).map(([v, l]) => (
                      <option key={v} value={v}>
                        {l}
                      </option>
                    ))}
                  </select>
                  {errors.type && <p className="text-sm text-destructive">{errors.type}</p>}
                </div>
                <FormField id="s-unit" label="Đơn vị" value={spec.draft.unit} onChange={(e) => setD({ unit: e.target.value })} placeholder="GB, inch, mAh…" />
              </div>
              {spec.draft.type === "SELECT" && (
                <div className="space-y-1.5">
                  <Label htmlFor="s-opts">Các lựa chọn (mỗi dòng một giá trị)</Label>
                  <Textarea id="s-opts" rows={5} value={spec.draft.optionsText} onChange={(e) => setD({ optionsText: e.target.value })} />
                  {errors.options && <p className="text-sm text-destructive">{errors.options}</p>}
                </div>
              )}
              <FormField id="s-sort" label="Thứ tự" type="number" value={spec.draft.sortOrder} onChange={(e) => setD({ sortOrder: Number(e.target.value) || 0 })} />
              <label className="flex items-center gap-2 text-sm">
                <Checkbox checked={spec.draft.filterable} onCheckedChange={(c) => setD({ filterable: !!c })} /> Dùng làm bộ lọc ở trang danh mục
              </label>
              <label className="flex items-center gap-2 text-sm">
                <Checkbox checked={spec.draft.comparable} onCheckedChange={(c) => setD({ comparable: !!c })} /> Hiện khi so sánh sản phẩm
              </label>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setSpec(null)}>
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
