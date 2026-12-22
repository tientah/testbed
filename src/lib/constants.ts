/**
 * Hằng số trạng thái dùng chung toàn hệ thống.
 * Database lưu các giá trị này dạng String — xem docs/04-thiet-ke-database.md mục 5.
 * Không ghi chuỗi trạng thái "tự do" vào database: luôn đi qua các schema Zod bên dưới.
 */
import { z } from "zod";

function defineEnum<const T extends readonly [string, ...string[]]>(values: T) {
  return { values, schema: z.enum(values) };
}

// ── Người dùng ──
export const ROLES = defineEnum(["CUSTOMER", "SUPER_ADMIN", "MANAGER", "SALES", "WAREHOUSE"]);
export type Role = (typeof ROLES.values)[number];
export const ADMIN_ROLES = ["SUPER_ADMIN", "MANAGER", "SALES", "WAREHOUSE"] as const satisfies readonly Role[];
export type AdminRole = (typeof ADMIN_ROLES)[number];
export const isAdminRole = (role: string): role is AdminRole => (ADMIN_ROLES as readonly string[]).includes(role);

export const ROLE_LABELS: Record<Role, string> = {
  CUSTOMER: "Khách hàng",
  SUPER_ADMIN: "Super Admin",
  MANAGER: "Quản lý",
  SALES: "Nhân viên bán hàng",
  WAREHOUSE: "Nhân viên kho",
};

export const USER_STATUS = defineEnum(["ACTIVE", "BLOCKED"]);
export type UserStatus = (typeof USER_STATUS.values)[number];

export const GENDERS = defineEnum(["MALE", "FEMALE", "OTHER"]);

// ── Sản phẩm ──
export const PRODUCT_STATUS = defineEnum(["DRAFT", "ACTIVE", "HIDDEN"]);
export type ProductStatus = (typeof PRODUCT_STATUS.values)[number];

export const PRODUCT_TAGS = defineEnum(["HOT", "NEW", "INSTALLMENT_0"]);
export type ProductTag = (typeof PRODUCT_TAGS.values)[number];

export const SPEC_TYPES = defineEnum(["TEXT", "NUMBER", "SELECT", "BOOLEAN"]);
export type SpecType = (typeof SPEC_TYPES.values)[number];

// ── Kho ──
export const STOCK_RECEIPT_TYPE = defineEnum(["IMPORT", "ADJUSTMENT"]);
export const STOCK_RECEIPT_STATUS = defineEnum(["DRAFT", "CONFIRMED"]);
export const STOCK_MOVEMENT_TYPE = defineEnum(["IMPORT", "SALE", "CANCEL_RETURN", "RETURN", "ADJUSTMENT"]);
export const SERIAL_STATUS = defineEnum(["IN_STOCK", "RESERVED", "SOLD", "RETURNED", "DEFECTIVE"]);

// ── Đơn hàng ──
export const ORDER_TYPE = defineEnum(["NORMAL", "PREORDER", "EXCHANGE"]);
export const ORDER_STATUS = defineEnum([
  "PENDING",
  "CONFIRMED",
  "SHIPPING",
  "DELIVERY_FAILED",
  "COMPLETED",
  "CANCELLED",
  "RETURNED",
]);
export type OrderStatus = (typeof ORDER_STATUS.values)[number];

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING: "Chờ xác nhận",
  CONFIRMED: "Đã xác nhận",
  SHIPPING: "Đang giao",
  DELIVERY_FAILED: "Giao thất bại",
  COMPLETED: "Hoàn thành",
  CANCELLED: "Đã hủy",
  RETURNED: "Đã trả hàng",
};

export const PAYMENT_STATUS = defineEnum(["UNPAID", "PAID", "FAILED", "PARTIALLY_REFUNDED", "REFUNDED"]);
export type PaymentStatus = (typeof PAYMENT_STATUS.values)[number];

export const PAYMENT_METHOD = defineEnum(["COD", "BANK_TRANSFER", "VNPAY", "MOMO"]);
export type PaymentMethod = (typeof PAYMENT_METHOD.values)[number];

export const SHIPPING_METHOD = defineEnum(["STANDARD", "EXPRESS"]);
export type ShippingMethod = (typeof SHIPPING_METHOD.values)[number];

export const PAYMENT_TXN_STATUS = defineEnum(["PENDING", "SUCCESS", "FAILED"]);
export const REFUND_METHOD = defineEnum(["BANK_TRANSFER", "GATEWAY", "CASH"]);

// ── Đổi trả ──
export const RETURN_TYPE = defineEnum(["EXCHANGE", "REFUND"]);
export const RETURN_STATUS = defineEnum(["REQUESTED", "APPROVED", "REJECTED", "RECEIVED", "COMPLETED", "CANCELLED"]);
export const RETURN_CONDITION = defineEnum(["RESTOCK", "DEFECTIVE"]);

// ── Bảo hành ──
export const WARRANTY_TICKET_STATUS = defineEnum([
  "RECEIVED",
  "PROCESSING",
  "WAITING_PARTS",
  "DONE",
  "RETURNED",
  "REJECTED",
]);
export const WARRANTY_RESOLUTION = defineEnum(["REPAIR", "REPLACE"]);

// ── Marketing ──
export const VOUCHER_TYPE = defineEnum(["PERCENT", "FIXED", "FREESHIP"]);
export const VOUCHER_SCOPE = defineEnum(["ALL", "CATEGORY", "PRODUCT"]);
export const BANNER_POSITION = defineEnum(["HOME_SLIDER", "HOME_SIDE", "CATEGORY"]);
export const INSTALLMENT_STATUS = defineEnum(["NEW", "CONTACTED", "APPROVED", "REJECTED"]);

// ── Nội dung ──
export const REVIEW_STATUS = defineEnum(["PENDING", "APPROVED", "HIDDEN"]);
export const QUESTION_STATUS = defineEnum(["PENDING", "ANSWERED", "HIDDEN"]);
export const CONTACT_STATUS = defineEnum(["NEW", "HANDLED"]);

// ── Hệ thống ──
export const AUDIT_ACTION = defineEnum(["CREATE", "UPDATE", "DELETE", "STATUS_CHANGE", "LOGIN"]);
export const SETTING_KEYS = defineEnum(["shop", "shipping", "payment", "installment", "inventory", "order"]);
export type SettingKey = (typeof SETTING_KEYS.values)[number];

// ── Giới hạn nghiệp vụ ──
export const LIMITS = {
  maxQtyPerVariantPerOrder: 5,
  maxAddresses: 10,
  maxCompare: 4,
  loginMaxFailures: 5,
  loginLockMinutes: 15,
  productPageSize: 24,
  maxPageSize: 100,
} as const;
