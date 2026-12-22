"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { ProductImage } from "@/components/common/ProductImage";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { api, errorMessage } from "@/lib/api-client";
import { formatVND } from "@/lib/format";
import { EmptyRow, Pill, Table, Td, Th } from "../ui";

export type AdminProductRow = {
  id: string;
  name: string;
  slug: string;
  status: string;
  tags: string[];
  isFeatured: boolean;
  minPrice: number;
  maxPrice: number;
  soldCount: number;
  categoryName: string;
  brandName: string;
  imageUrl: string | null;
  variantCount: number;
  stock: number;
  available: number;
};

const STATUS = { ACTIVE: ["green", "Đang bán"], DRAFT: ["gray", "Nháp"], HIDDEN: ["amber", "Đang ẩn"] } as const;

export function ProductTable({ rows, canManage }: { rows: AdminProductRow[]; canManage: boolean }) {
  const router = useRouter();
  const [sel, setSel] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const all = rows.length > 0 && sel.length === rows.length;

  async function bulk(action: string, tag?: string) {
    if (action === "delete" && !confirm(`Xóa ${sel.length} sản phẩm?`)) return;
    setBusy(true);
    try {
      await api("/api/admin/products/bulk", { method: "POST", body: { ids: sel, action, tag } });
      toast.success("Đã cập nhật");
      setSel([]);
      router.refresh();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      {canManage && sel.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border bg-primary/5 p-2 text-sm" role="toolbar" aria-label="Thao tác hàng loạt">
          <span className="px-2 font-medium">Đã chọn {sel.length}</span>
          <Button size="sm" variant="outline" disabled={busy} onClick={() => bulk("show")}>Hiện (đang bán)</Button>
          <Button size="sm" variant="outline" disabled={busy} onClick={() => bulk("hide")}>Ẩn</Button>
          <Button size="sm" variant="outline" disabled={busy} onClick={() => bulk("feature")}>Đặt nổi bật</Button>
          <Button size="sm" variant="outline" disabled={busy} onClick={() => bulk("unfeature")}>Bỏ nổi bật</Button>
          <select
            aria-label="Gắn / gỡ nhãn"
            className="h-8 rounded-md border bg-background px-2"
            value=""
            disabled={busy}
            onChange={(e) => {
              const [action, tag] = e.target.value.split(":");
              if (action) void bulk(action, tag);
            }}
          >
            <option value="">Nhãn…</option>
            {["HOT", "NEW", "INSTALLMENT_0"].map((t) => (
              <optgroup key={t} label={t}>
                <option value={`addTag:${t}`}>Gắn {t}</option>
                <option value={`removeTag:${t}`}>Gỡ {t}</option>
              </optgroup>
            ))}
          </select>
          <Button size="sm" variant="destructive" disabled={busy} onClick={() => bulk("delete")}>Xóa</Button>
        </div>
      )}
      <Table>
        <thead>
          <tr>
            {canManage && (
              <Th className="w-8">
                <Checkbox aria-label="Chọn tất cả" checked={all} onCheckedChange={(c) => setSel(c ? rows.map((r) => r.id) : [])} />
              </Th>
            )}
            <Th>Sản phẩm</Th>
            <Th>Danh mục / Hãng</Th>
            <Th className="text-right">Giá</Th>
            <Th className="text-right">Tồn / Bán được</Th>
            <Th className="text-right">Đã bán</Th>
            <Th>Trạng thái</Th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && <EmptyRow colSpan={7} text="Không có sản phẩm nào" />}
          {rows.map((p) => {
            const [tone, label] = STATUS[p.status as keyof typeof STATUS] ?? ["gray", p.status];
            return (
              <tr key={p.id} className="hover:bg-muted/30">
                {canManage && (
                  <Td>
                    <Checkbox aria-label={`Chọn ${p.name}`} checked={sel.includes(p.id)} onCheckedChange={(c) => setSel((s) => (c ? [...s, p.id] : s.filter((x) => x !== p.id)))} />
                  </Td>
                )}
                <Td>
                  <Link href={`/admin/san-pham/${p.id}`} className="flex items-center gap-3 hover:text-primary">
                    <ProductImage src={p.imageUrl} alt="" sizes="40px" className="size-10 shrink-0" />
                    <span>
                      <span className="font-medium">{p.name}</span>
                      <span className="block text-xs text-muted-foreground">
                        {p.variantCount} biến thể {p.tags.length > 0 && `· ${p.tags.join(", ")}`} {p.isFeatured && "· ★ Nổi bật"}
                      </span>
                    </span>
                  </Link>
                </Td>
                <Td className="text-muted-foreground">
                  {p.categoryName}
                  <span className="block text-xs">{p.brandName}</span>
                </Td>
                <Td className="text-right whitespace-nowrap">
                  {formatVND(p.minPrice)}
                  {p.maxPrice > p.minPrice && <span className="block text-xs text-muted-foreground">– {formatVND(p.maxPrice)}</span>}
                </Td>
                <Td className="text-right">
                  {p.stock} / <span className={p.available <= 0 ? "font-semibold text-destructive" : ""}>{p.available}</span>
                </Td>
                <Td className="text-right">{p.soldCount}</Td>
                <Td>
                  <Pill tone={tone}>{label}</Pill>
                </Td>
              </tr>
            );
          })}
        </tbody>
      </Table>
    </div>
  );
}
