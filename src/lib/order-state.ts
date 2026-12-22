/**
 * Máy trạng thái đơn hàng — docs/03-luong-nghiep-vu.md mục 2.1.
 * Thuần: chỉ trả lời "được chuyển không"; tác động (giữ/nhả kho, serial, bảo hành…) nằm ở order.service.
 */
import type { AdminRole, OrderStatus } from "./constants";
import { hasPermission, type Permission } from "./permissions";

export type OrderActor =
  | { type: "CUSTOMER" }
  | { type: "STAFF"; role: AdminRole }
  /** Job tự động: hủy đơn quá hạn thanh toán, chuyển RETURNED khi trả hết hàng */
  | { type: "SYSTEM" };

type Rule = { from: OrderStatus; to: OrderStatus; staff?: Permission; customer?: boolean; system?: boolean };

const RULES: Rule[] = [
  { from: "PENDING", to: "CONFIRMED", staff: "order:manage" },
  { from: "PENDING", to: "CANCELLED", staff: "order:manage", customer: true, system: true },
  { from: "CONFIRMED", to: "SHIPPING", staff: "order:ship" },
  { from: "CONFIRMED", to: "CANCELLED", staff: "order:manage", customer: true },
  { from: "SHIPPING", to: "COMPLETED", staff: "order:manage" },
  { from: "SHIPPING", to: "DELIVERY_FAILED", staff: "order:manage" },
  { from: "DELIVERY_FAILED", to: "SHIPPING", staff: "order:ship" },
  { from: "DELIVERY_FAILED", to: "CANCELLED", staff: "order:manage" },
  { from: "COMPLETED", to: "RETURNED", system: true },
];

function allowed(rule: Rule, actor: OrderActor): boolean {
  switch (actor.type) {
    case "CUSTOMER":
      return !!rule.customer;
    case "SYSTEM":
      return !!rule.system;
    case "STAFF":
      return !!rule.staff && hasPermission(actor.role, rule.staff);
  }
}

export function canTransition(from: OrderStatus, to: OrderStatus, actor: OrderActor): boolean {
  return RULES.some((r) => r.from === from && r.to === to && allowed(r, actor));
}

/** Các trạng thái actor được chuyển tới từ `from` — UI dùng để hiện nút */
export function nextStatuses(from: OrderStatus, actor: OrderActor): OrderStatus[] {
  return RULES.filter((r) => r.from === from && allowed(r, actor)).map((r) => r.to);
}

export const CUSTOMER_CANCELLABLE: readonly OrderStatus[] = ["PENDING", "CONFIRMED"];

/** Các bước chính hiển thị trên timeline cho khách */
export const ORDER_MAIN_STEPS: readonly OrderStatus[] = ["PENDING", "CONFIRMED", "SHIPPING", "COMPLETED"];

export const CANCEL_REASONS = [
  "Muốn thay đổi địa chỉ / số điện thoại",
  "Muốn thay đổi sản phẩm trong đơn",
  "Tìm thấy giá tốt hơn ở nơi khác",
  "Thời gian giao hàng quá lâu",
  "Không còn nhu cầu mua",
  "Lý do khác",
] as const;
