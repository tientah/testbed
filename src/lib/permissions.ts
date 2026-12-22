/**
 * Danh sách quyền và ma trận vai trò — docs/05-api.md mục 4.
 * File thuần (không truy cập DB) để client dùng ẩn/hiện menu và server dùng kiểm tra quyền.
 * Lưu ý: ẩn menu chỉ là hiển thị; mọi API vẫn phải gọi requirePermission() ở server.
 */
import type { Role } from "./constants";

export const PERMISSIONS = [
  "dashboard:view",
  "report:view",
  "report:revenue",
  "product:view",
  "product:manage",
  "inventory:view",
  "inventory:manage",
  "order:view",
  "order:manage",
  "order:ship",
  "return:manage",
  "return:receive",
  "warranty:view",
  "warranty:manage",
  "customer:manage",
  "marketing:manage",
  "sales:manage",
  "content:moderate",
  "content:manage",
  "settings:manage",
  "staff:manage",
  "audit:view",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

const MANAGER: Permission[] = PERMISSIONS.filter((p) => p !== "settings:manage" && p !== "staff:manage");

const SALES: Permission[] = [
  "dashboard:view",
  "product:view",
  "inventory:view",
  "order:view",
  "order:manage",
  "order:ship",
  "return:manage",
  "return:receive",
  "warranty:view",
  "customer:manage",
  "sales:manage",
  "content:moderate",
];

const WAREHOUSE: Permission[] = [
  "product:view",
  "inventory:view",
  "inventory:manage",
  "order:view",
  "order:ship",
  "return:receive",
  "warranty:view",
  "warranty:manage",
];

export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  CUSTOMER: [],
  SUPER_ADMIN: PERMISSIONS,
  MANAGER,
  SALES,
  WAREHOUSE,
};

export function hasPermission(role: string, permission: Permission): boolean {
  return (ROLE_PERMISSIONS[role as Role] ?? []).includes(permission);
}

export function hasAnyPermission(role: string, permissions: readonly Permission[]): boolean {
  return permissions.some((p) => hasPermission(role, p));
}
