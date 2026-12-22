"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Loader2, Plus, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { FormField } from "@/components/auth/FormField";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ApiError, api, errorMessage } from "@/lib/api-client";
import { PRODUCT_TAGS } from "@/lib/constants";
import { fieldErrors } from "@/lib/form-errors";
import { slugify } from "@/lib/text";
import { cn } from "@/lib/utils";
import { cartesian, productInputSchema, type ProductInput } from "@/lib/validators/admin-product";
import { ImageListInput } from "../ImageInput";
import { RichTextEditor } from "../RichTextEditor";
import { Panel } from "../ui";

type Variant = ProductInput["variants"][number];
type SpecDefGroup = { id: string; name: string; specs: { id: string; key: string; label: string; type: string; unit: string | null; options: string[] }[] };

const TAG_LABELS: Record<string, string> = { HOT: "Hot", NEW: "Mới", INSTALLMENT_0: "Trả góp 0%" };
const sel = "h-10 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm";
const cell = "h-8 w-full min-w-20 rounded-md border border-input bg-transparent px-2 text-sm";

export const EMPTY_PRODUCT: ProductInput = {
  name: "",
  slug: "",
  categoryId: "",
  brandId: "",
  shortDescription: "",
  description: "",
  keywords: "",
  tags: [],
  status: "DRAFT",
  warrantyMonths: 12,
  trackSerial: false,
  isFeatured: false,
  preorder: false,
  preorderEta: null,
  preorderDepositType: null,
  preorderDepositValue: null,
  metaTitle: "",
  metaDescription: "",
  images: [],
  options: [],
  variants: [{ optionValues: [], sku: "", price: 0, compareAtPrice: null, costPrice: null, initialStock: 0, lowStockThreshold: null, imageUrl: null, isActive: true }],
  specs: {},
};

const toInt = (s: string) => (s.trim() === "" ? null : Number(s.replace(/\D/g, "")));

/** Form thêm / sửa sản phẩm — AD-11 */
export function ProductForm({
  productId,
  initial,
  categories,
  brands,
  stockByVariant: initialStock = {},
  canManage,
}: {
  productId?: string;
  initial: ProductInput;
  categories: { id: string; name: string; depth: number }[];
  brands: { id: string; name: string }[];
  stockByVariant?: Record<string, { stock: number; reserved: number }>;
  canManage: boolean;
}) {
  const router = useRouter();
  const [f, setF] = useState<ProductInput>(initial);
  const [stockByVariant, setStock] = useState(initialStock);
  const [slugTouched, setSlugTouched] = useState(!!productId);
  const [specDefs, setSpecDefs] = useState<SpecDefGroup[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  // Ô nhập giá trị trục (chuỗi phân cách dấu phẩy) — giữ riêng để gõ thoải mái
  const [optionText, setOptionText] = useState(() => initial.options.map((o) => o.values.map((v) => v.value).join(", ")));

  const set = (p: Partial<ProductInput>) => setF((x) => ({ ...x, ...p }));

  useEffect(() => {
    if (!f.categoryId) return;
    let cancelled = false;
    api<SpecDefGroup[]>(`/api/admin/products/spec-defs?categoryId=${f.categoryId}`).then(
      (g) => !cancelled && setSpecDefs(g),
      () => {},
    );
    return () => {
      cancelled = true;
    };
  }, [f.categoryId]);

  const baseSku = useMemo(() => f.variants[0]?.sku.split("-")[0] || slugify(f.name).replace(/-/g, "").toUpperCase().slice(0, 10), [f.variants, f.name]);

  function setOption(i: number, patch: Partial<ProductInput["options"][number]>) {
    set({ options: f.options.map((o, j) => (j === i ? { ...o, ...patch } : o)) });
  }

  function applyOptionText(i: number, text: string) {
    const next = [...optionText];
    next[i] = text;
    setOptionText(next);
    const values = [...new Set(text.split(",").map((s) => s.trim()).filter(Boolean))];
    const old = f.options[i]?.values ?? [];
    setOption(i, { values: values.map((value) => ({ value, colorHex: old.find((o) => o.value === value)?.colorHex ?? null })) });
  }

  /** Sinh lại danh sách biến thể theo các trục, giữ nguyên biến thể có cùng tổ hợp */
  function generateVariants() {
    const combos = f.options.length ? cartesian(f.options.map((o) => o.values.map((v) => v.value))) : [[]];
    if (combos.length > 200) return toast.error("Quá nhiều tổ hợp (tối đa 200)");
    const byKey = new Map(f.variants.map((v) => [v.optionValues.join("|"), v]));
    const template = f.variants[0];
    const variants: Variant[] = combos.map((combo) => {
      const hit = byKey.get(combo.join("|"));
      if (hit) return hit;
      const suffix = combo.map((c) => slugify(c).replace(/-/g, "").toUpperCase()).join("-");
      return {
        optionValues: combo,
        sku: suffix ? `${baseSku}-${suffix}` : baseSku,
        price: template?.price ?? 0,
        compareAtPrice: template?.compareAtPrice ?? null,
        costPrice: template?.costPrice ?? null,
        initialStock: 0,
        lowStockThreshold: null,
        imageUrl: null,
        isActive: true,
      };
    });
    const removed = f.variants.filter((v) => !combos.some((c) => c.join("|") === v.optionValues.join("|")) && v.id);
    if (removed.length) toast.info(`${removed.length} biến thể cũ không còn trong tổ hợp sẽ bị xóa (hoặc tắt nếu đã có đơn/kho) khi lưu`);
    set({ variants });
  }

  function setVariant(i: number, patch: Partial<Variant>) {
    set({ variants: f.variants.map((v, j) => (j === i ? { ...v, ...patch } : v)) });
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = productInputSchema.safeParse(f);
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      toast.error(parsed.error.issues[0]?.message ?? "Vui lòng kiểm tra lại thông tin");
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      const r = await api<{ id: string }>(productId ? `/api/admin/products/${productId}` : "/api/admin/products", { method: productId ? "PATCH" : "POST", body: parsed.data });
      toast.success("Đã lưu sản phẩm");
      if (!productId) router.push(`/admin/san-pham/${r.id}`);
      else {
        // Nạp lại để biến thể mới có id (lần lưu sau không tạo trùng)
        const fresh = await api<{ input: ProductInput; stockByVariant: Record<string, { stock: number; reserved: number }> }>(`/api/admin/products/${productId}`);
        setF(fresh.input);
        setOptionText(fresh.input.options.map((o) => o.values.map((v) => v.value).join(", ")));
        setStock(fresh.stockByVariant);
        router.refresh();
      }
    } catch (err) {
      const field = err instanceof ApiError ? (err.details as { field?: string } | undefined)?.field : undefined;
      if (field) setErrors({ [field]: errorMessage(err) });
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  const err = (k: string) => errors[k];
  const variantErr = Object.entries(errors).find(([k]) => k.startsWith("variants"))?.[1];

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4 xl:grid-cols-[1fr_320px]">
      <fieldset disabled={!canManage} className="min-w-0 space-y-4">
        <Panel title="Thông tin chung">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <FormField id="p-name" label="Tên sản phẩm" value={f.name} error={err("name")} onChange={(e) => set({ name: e.target.value, ...(slugTouched ? {} : { slug: slugify(e.target.value) }) })} />
            </div>
            <FormField id="p-slug" label="Slug" value={f.slug} error={err("slug")} onChange={(e) => { setSlugTouched(true); set({ slug: e.target.value }); }} />
            <FormField id="p-kw" label="Từ khóa tìm kiếm" value={f.keywords ?? ""} onChange={(e) => set({ keywords: e.target.value })} placeholder="vd: ip16, apple phone" />
            <div className="space-y-1.5">
              <Label htmlFor="p-cat">Danh mục</Label>
              <select id="p-cat" className={sel} value={f.categoryId} onChange={(e) => set({ categoryId: e.target.value, specs: {} })} aria-invalid={!!err("categoryId")}>
                <option value="">— Chọn danh mục —</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {"— ".repeat(c.depth)}
                    {c.name}
                  </option>
                ))}
              </select>
              {err("categoryId") && <p className="text-sm text-destructive">{err("categoryId")}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="p-brand">Thương hiệu</Label>
              <select id="p-brand" className={sel} value={f.brandId} onChange={(e) => set({ brandId: e.target.value })} aria-invalid={!!err("brandId")}>
                <option value="">— Chọn thương hiệu —</option>
                {brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
              {err("brandId") && <p className="text-sm text-destructive">{err("brandId")}</p>}
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="p-short">Mô tả ngắn</Label>
              <Textarea id="p-short" rows={2} value={f.shortDescription ?? ""} onChange={(e) => set({ shortDescription: e.target.value })} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="p-desc">Mô tả chi tiết</Label>
              <RichTextEditor id="p-desc" value={f.description ?? ""} onChange={(html) => set({ description: html })} />
            </div>
          </div>
        </Panel>

        <Panel title="Ảnh sản phẩm">
          <ImageListInput value={f.images.map((i) => ({ url: i.url, alt: i.alt ?? null }))} onChange={(images) => set({ images })} />
        </Panel>

        <Panel
          title="Biến thể"
          actions={
            <span className="flex gap-2">
              {f.options.length < 3 && (
                <Button type="button" size="sm" variant="outline" onClick={() => { set({ options: [...f.options, { name: "", values: [] }] }); setOptionText([...optionText, ""]); }}>
                  <Plus /> Thêm trục
                </Button>
              )}
              <Button type="button" size="sm" onClick={generateVariants}>
                <RefreshCw /> Sinh tổ hợp
              </Button>
            </span>
          }
        >
          <div className="space-y-2">
            {f.options.map((o, i) => (
              <div key={i} className="grid gap-2 rounded-lg border p-2 sm:grid-cols-[180px_1fr_auto]">
                <input aria-label="Tên trục" className={cell} placeholder="Tên trục (vd: Dung lượng, Màu)" value={o.name} onChange={(e) => setOption(i, { name: e.target.value })} />
                <div className="space-y-1.5">
                  <input aria-label="Giá trị" className={cell} placeholder="Các giá trị, phân cách bằng dấu phẩy: 128GB, 256GB" value={optionText[i] ?? ""} onChange={(e) => applyOptionText(i, e.target.value)} />
                  {/màu/i.test(o.name) && o.values.length > 0 && (
                    <div className="flex flex-wrap gap-2 text-xs">
                      {o.values.map((v, vi) => (
                        <label key={v.value} className="flex items-center gap-1">
                          <input
                            type="color"
                            aria-label={`Mã màu ${v.value}`}
                            value={v.colorHex ?? "#cccccc"}
                            onChange={(e) => setOption(i, { values: o.values.map((x, xi) => (xi === vi ? { ...x, colorHex: e.target.value } : x)) })}
                            className="size-6 rounded"
                          />
                          {v.value}
                        </label>
                      ))}
                    </div>
                  )}
                </div>
                <Button type="button" size="icon-sm" variant="ghost" aria-label="Xóa trục" onClick={() => { set({ options: f.options.filter((_, j) => j !== i) }); setOptionText(optionText.filter((_, j) => j !== i)); }}>
                  <Trash2 />
                </Button>
              </div>
            ))}
            {f.options.length === 0 && <p className="text-sm text-muted-foreground">Không có trục biến thể → sản phẩm có đúng 1 biến thể mặc định.</p>}
            {variantErr && <p className="text-sm text-destructive">{variantErr}</p>}
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-muted-foreground">
                  <tr>
                    <th className="p-1.5">Biến thể</th>
                    <th className="p-1.5">SKU</th>
                    <th className="p-1.5">Giá bán</th>
                    <th className="p-1.5">Giá gốc</th>
                    <th className="p-1.5">Giá vốn</th>
                    <th className="p-1.5">Tồn kho</th>
                    <th className="p-1.5">Ngưỡng báo</th>
                    <th className="p-1.5">Ảnh</th>
                    <th className="p-1.5">Bật</th>
                  </tr>
                </thead>
                <tbody>
                  {f.variants.map((v, i) => {
                    const st = v.id ? stockByVariant[v.id] : undefined;
                    return (
                      <tr key={v.id ?? v.optionValues.join("|") + i} className={cn("border-t", !v.isActive && "opacity-60")}>
                        <td className="p-1.5 whitespace-nowrap">{v.optionValues.join(" / ") || "Mặc định"}</td>
                        <td className="p-1.5"><input aria-label="SKU" className={cn(cell, "min-w-36")} value={v.sku} onChange={(e) => setVariant(i, { sku: e.target.value.toUpperCase() })} /></td>
                        <td className="p-1.5"><input aria-label="Giá bán" inputMode="numeric" className={cell} value={v.price || ""} onChange={(e) => setVariant(i, { price: toInt(e.target.value) ?? 0 })} /></td>
                        <td className="p-1.5"><input aria-label="Giá gốc" inputMode="numeric" className={cell} value={v.compareAtPrice ?? ""} onChange={(e) => setVariant(i, { compareAtPrice: toInt(e.target.value) })} /></td>
                        <td className="p-1.5"><input aria-label="Giá vốn" inputMode="numeric" className={cell} value={v.costPrice ?? ""} onChange={(e) => setVariant(i, { costPrice: toInt(e.target.value) })} /></td>
                        <td className="p-1.5 whitespace-nowrap">
                          {st ? (
                            <span title="Thay đổi tồn kho bằng phiếu nhập / điều chỉnh">{st.stock} <span className="text-xs text-muted-foreground">(giữ {st.reserved})</span></span>
                          ) : f.trackSerial ? (
                            <span className="text-xs text-muted-foreground">Nhập bằng phiếu</span>
                          ) : (
                            <input aria-label="Tồn ban đầu" inputMode="numeric" className={cell} value={v.initialStock || ""} onChange={(e) => setVariant(i, { initialStock: toInt(e.target.value) ?? 0 })} />
                          )}
                        </td>
                        <td className="p-1.5"><input aria-label="Ngưỡng báo sắp hết" inputMode="numeric" className={cell} placeholder="Mặc định" value={v.lowStockThreshold ?? ""} onChange={(e) => setVariant(i, { lowStockThreshold: toInt(e.target.value) })} /></td>
                        <td className="p-1.5">
                          <select aria-label="Ảnh biến thể" className={cell} value={v.imageUrl ?? ""} onChange={(e) => setVariant(i, { imageUrl: e.target.value || null })}>
                            <option value="">—</option>
                            {f.images.map((img, k) => (
                              <option key={img.url} value={img.url}>Ảnh {k + 1}</option>
                            ))}
                          </select>
                        </td>
                        <td className="p-1.5"><Checkbox aria-label="Bật biến thể" checked={v.isActive} onCheckedChange={(c) => setVariant(i, { isActive: !!c })} /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </Panel>

        <Panel title="Thông số kỹ thuật">
          {!f.categoryId ? (
            <p className="text-sm text-muted-foreground">Chọn danh mục để hiện bộ thông số.</p>
          ) : specDefs.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Danh mục chưa có bộ thông số. <Link href="/admin/thong-so" className="text-primary underline">Khai báo bộ thông số</Link>
            </p>
          ) : (
            <div className="space-y-4">
              {specDefs.map((g) => (
                <div key={g.id}>
                  <h3 className="mb-2 text-sm font-semibold">{g.name}</h3>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {g.specs.map((s) => {
                      const val = f.specs?.[s.id];
                      const setVal = (v: string | number | boolean | null) => set({ specs: { ...f.specs, [s.id]: v } });
                      const id = `spec-${s.id}`;
                      return (
                        <div key={s.id} className="space-y-1">
                          <Label htmlFor={id} className="text-xs">
                            {s.label} {s.unit && <span className="text-muted-foreground">({s.unit})</span>}
                          </Label>
                          {s.type === "SELECT" ? (
                            <select id={id} className={cell} value={(val as string) ?? ""} onChange={(e) => setVal(e.target.value || null)}>
                              <option value="">—</option>
                              {s.options.map((o) => <option key={o} value={o}>{o}</option>)}
                            </select>
                          ) : s.type === "BOOLEAN" ? (
                            <select id={id} className={cell} value={val === true ? "true" : val === false ? "false" : ""} onChange={(e) => setVal(e.target.value === "" ? null : e.target.value === "true")}>
                              <option value="">—</option>
                              <option value="true">Có</option>
                              <option value="false">Không</option>
                            </select>
                          ) : (
                            <input id={id} className={cell} inputMode={s.type === "NUMBER" ? "decimal" : undefined} value={val === null || val === undefined ? "" : String(val)} onChange={(e) => setVal(s.type === "NUMBER" ? (e.target.value === "" ? null : e.target.value) : e.target.value)} />
                          )}
                          {errors[`specs.${s.id}`] && <p className="text-xs text-destructive">{errors[`specs.${s.id}`]}</p>}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>

        <Panel title="SEO">
          <div className="grid gap-3">
            <FormField id="p-mt" label="Meta title" value={f.metaTitle ?? ""} onChange={(e) => set({ metaTitle: e.target.value })} />
            <FormField id="p-md" label="Meta description" value={f.metaDescription ?? ""} onChange={(e) => set({ metaDescription: e.target.value })} />
          </div>
        </Panel>
      </fieldset>

      <aside className="space-y-4 xl:sticky xl:top-20 xl:self-start">
        <Panel title="Xuất bản">
          <fieldset disabled={!canManage} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="p-status">Trạng thái</Label>
              <select id="p-status" className={sel} value={f.status} onChange={(e) => set({ status: e.target.value as ProductInput["status"] })}>
                <option value="DRAFT">Nháp</option>
                <option value="ACTIVE">Đang bán</option>
                <option value="HIDDEN">Ẩn</option>
              </select>
              {err("status") && <p className="text-sm text-destructive">{err("status")}</p>}
            </div>
            <div className="space-y-1.5">
              <span className="text-sm font-medium">Nhãn</span>
              {PRODUCT_TAGS.values.map((t) => (
                <label key={t} className="flex items-center gap-2 text-sm">
                  <Checkbox checked={f.tags?.includes(t)} onCheckedChange={(c) => set({ tags: c ? [...(f.tags ?? []), t] : (f.tags ?? []).filter((x) => x !== t) })} /> {TAG_LABELS[t]}
                </label>
              ))}
              <label className="flex items-center gap-2 text-sm">
                <Checkbox checked={f.isFeatured} onCheckedChange={(c) => set({ isFeatured: !!c })} /> Sản phẩm nổi bật (trang chủ)
              </label>
            </div>
            {canManage && (
              <Button type="submit" className="h-10 w-full" disabled={saving}>
                {saving && <Loader2 className="animate-spin" />} {productId ? "Lưu thay đổi" : "Tạo sản phẩm"}
              </Button>
            )}
          </fieldset>
        </Panel>
        <Panel title="Bảo hành">
          <fieldset disabled={!canManage} className="space-y-3">
            <FormField id="p-warranty" label="Số tháng bảo hành" inputMode="numeric" value={f.warrantyMonths} onChange={(e) => set({ warrantyMonths: toInt(e.target.value) ?? 0 })} />
            <label className="flex items-start gap-2 text-sm">
              <Checkbox className="mt-0.5" checked={f.trackSerial} onCheckedChange={(c) => set({ trackSerial: !!c })} />
              <span>
                Quản lý serial/IMEI
                <span className="block text-xs text-muted-foreground">Nhập kho kèm serial, chọn serial khi giao, bảo hành theo serial.</span>
              </span>
            </label>
          </fieldset>
        </Panel>
        <Panel title="Đặt trước (pre-order)">
          <fieldset disabled={!canManage} className="space-y-3">
            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={f.preorder} onCheckedChange={(c) => set({ preorder: !!c })} /> Cho phép đặt trước
            </label>
            {f.preorder && (
              <>
                <FormField id="p-eta" label="Ngày dự kiến có hàng" type="date" value={f.preorderEta ?? ""} onChange={(e) => set({ preorderEta: e.target.value || null })} error={err("preorderEta")} />
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="p-dt">Mức cọc</Label>
                    <select id="p-dt" className={sel} value={f.preorderDepositType ?? ""} onChange={(e) => set({ preorderDepositType: (e.target.value || null) as ProductInput["preorderDepositType"] })}>
                      <option value="">Toàn bộ</option>
                      <option value="PERCENT">%</option>
                      <option value="FIXED">Số tiền</option>
                    </select>
                  </div>
                  <FormField id="p-dv" label="Giá trị" inputMode="numeric" value={f.preorderDepositValue ?? ""} onChange={(e) => set({ preorderDepositValue: toInt(e.target.value) })} />
                </div>
              </>
            )}
          </fieldset>
        </Panel>
      </aside>
    </form>
  );
}
