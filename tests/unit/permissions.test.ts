import { describe, expect, it } from "vitest";
import { PERMISSIONS, hasPermission } from "@/lib/permissions";

describe("ma trận phân quyền (docs/05-api.md mục 4)", () => {
  it("SUPER_ADMIN có mọi quyền, CUSTOMER không có quyền nào", () => {
    for (const p of PERMISSIONS) {
      expect(hasPermission("SUPER_ADMIN", p)).toBe(true);
      expect(hasPermission("CUSTOMER", p)).toBe(false);
    }
  });

  it("MANAGER có mọi quyền trừ cài đặt và quản lý nhân viên", () => {
    expect(hasPermission("MANAGER", "settings:manage")).toBe(false);
    expect(hasPermission("MANAGER", "staff:manage")).toBe(false);
    expect(hasPermission("MANAGER", "audit:view")).toBe(true);
    expect(hasPermission("MANAGER", "report:revenue")).toBe(true);
  });

  it("SALES xử lý đơn nhưng không xem doanh thu, không sửa sản phẩm/kho", () => {
    expect(hasPermission("SALES", "order:manage")).toBe(true);
    expect(hasPermission("SALES", "dashboard:view")).toBe(true);
    expect(hasPermission("SALES", "report:revenue")).toBe(false);
    expect(hasPermission("SALES", "product:manage")).toBe(false);
    expect(hasPermission("SALES", "inventory:manage")).toBe(false);
  });

  it("WAREHOUSE quản lý kho, giao hàng, bảo hành; không xác nhận/hủy đơn", () => {
    expect(hasPermission("WAREHOUSE", "inventory:manage")).toBe(true);
    expect(hasPermission("WAREHOUSE", "order:ship")).toBe(true);
    expect(hasPermission("WAREHOUSE", "warranty:manage")).toBe(true);
    expect(hasPermission("WAREHOUSE", "order:manage")).toBe(false);
    expect(hasPermission("WAREHOUSE", "dashboard:view")).toBe(false);
    expect(hasPermission("WAREHOUSE", "customer:manage")).toBe(false);
  });

  it("vai trò không tồn tại → không có quyền", () => {
    expect(hasPermission("HACKER", "order:view")).toBe(false);
  });
});
