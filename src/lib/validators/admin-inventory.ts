import { z } from "zod";

export const SERIAL_REGEX = /^[A-Za-z0-9-]{4,40}$/;

/** Tách danh sách serial dán vào (mỗi dòng / dấu phẩy / khoảng trắng một mã) */
export function parseSerialList(text: string): string[] {
  return text
    .split(/[\s,;]+/)
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);
}

export const receiptItemSchema = z.object({
  variantId: z.string().min(1),
  quantity: z.number().int().refine((n) => n !== 0, "Số lượng phải khác 0").refine((n) => Math.abs(n) <= 10_000, "Số lượng quá lớn"),
  unitCost: z.number().int().min(0).nullable().optional(),
  reason: z.string().trim().max(200).nullable().optional(),
  serials: z.array(z.string().trim().toUpperCase().regex(SERIAL_REGEX, "Serial/IMEI không hợp lệ")).max(10_000).default([]),
});

export const receiptInputSchema = z
  .object({
    type: z.enum(["IMPORT", "ADJUSTMENT"]),
    supplierId: z.string().nullable().optional().transform((v) => v || null),
    note: z.string().trim().max(500).nullable().optional().transform((v) => v || null),
    items: z.array(receiptItemSchema).min(1, "Phiếu cần ít nhất 1 dòng").max(200),
  })
  .superRefine((v, ctx) => {
    v.items.forEach((it, i) => {
      if (v.type === "IMPORT" && it.quantity < 0) ctx.addIssue({ code: "custom", path: ["items", i, "quantity"], message: "Phiếu nhập: số lượng phải > 0" });
      if (v.type === "ADJUSTMENT" && !it.reason) ctx.addIssue({ code: "custom", path: ["items", i, "reason"], message: "Nhập lý do điều chỉnh" });
    });
    const ids = v.items.map((i) => i.variantId);
    if (new Set(ids).size !== ids.length) ctx.addIssue({ code: "custom", path: ["items"], message: "Một biến thể chỉ được xuất hiện một lần trong phiếu" });
  });
export type ReceiptInput = z.input<typeof receiptInputSchema>;

export const supplierInputSchema = z.object({
  name: z.string().trim().min(2, "Nhập tên nhà cung cấp").max(200),
  phone: z.string().trim().max(20).nullable().optional().transform((v) => v || null),
  email: z.string().trim().max(200).nullable().optional().transform((v) => v || null),
  address: z.string().trim().max(300).nullable().optional().transform((v) => v || null),
  note: z.string().trim().max(500).nullable().optional().transform((v) => v || null),
});
