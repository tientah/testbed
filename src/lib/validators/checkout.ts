import { z } from "zod";
import { PAYMENT_METHOD, SHIPPING_METHOD } from "@/lib/constants";
import { addressInputSchema } from "./address";
import { emailSchema } from "./auth";

export const vatInvoiceSchema = z.object({
  companyName: z.string().trim().min(2, "Vui lòng nhập tên công ty").max(200),
  taxCode: z.string().trim().regex(/^\d{10}(-\d{3})?$/, "Mã số thuế gồm 10 số (hoặc 10 số + -xxx)"),
  address: z.string().trim().min(5, "Vui lòng nhập địa chỉ công ty").max(300),
});

export const checkoutSchema = z
  .object({
    idempotencyKey: z.uuid(),
    email: emailSchema.optional(),
    addressId: z.string().min(1).optional(),
    shippingAddress: addressInputSchema.optional(),
    shippingMethod: SHIPPING_METHOD.schema,
    paymentMethod: PAYMENT_METHOD.schema,
    note: z.string().trim().max(500, "Ghi chú tối đa 500 ký tự").optional(),
    vatInvoice: vatInvoiceSchema.nullable().optional(),
    voucherCode: z.string().trim().max(40).optional(),
    /** Tổng tiền khách thấy khi bấm Đặt hàng — server tính lại và so sánh */
    expectedTotal: z.number().int().min(0),
  })
  .refine((v) => v.addressId || v.shippingAddress, { path: ["shippingAddress"], message: "Vui lòng nhập địa chỉ nhận hàng" });

export type CheckoutInput = z.infer<typeof checkoutSchema>;

export const cartPreviewSchema = z.object({
  provinceCode: z.string().regex(/^\d{2}$/).nullable().optional(),
  shippingMethod: SHIPPING_METHOD.schema.optional(),
  voucherCode: z.string().trim().max(40).nullable().optional(),
  phone: z.string().trim().max(20).nullable().optional(),
});

export const cancelOrderSchema = z.object({
  reason: z.string().trim().min(3, "Vui lòng chọn lý do hủy").max(300),
});
