import { describe, expect, it } from "vitest";
import { canTransition, nextStatuses } from "@/lib/order-state";

const customer = { type: "CUSTOMER" } as const;
const system = { type: "SYSTEM" } as const;
const staff = (role: "SUPER_ADMIN" | "MANAGER" | "SALES" | "WAREHOUSE") => ({ type: "STAFF", role }) as const;

describe("order state machine", () => {
  it("khách chỉ hủy được khi PENDING hoặc CONFIRMED", () => {
    expect(canTransition("PENDING", "CANCELLED", customer)).toBe(true);
    expect(canTransition("CONFIRMED", "CANCELLED", customer)).toBe(true);
    expect(canTransition("SHIPPING", "CANCELLED", customer)).toBe(false);
    expect(canTransition("PENDING", "CONFIRMED", customer)).toBe(false);
    expect(nextStatuses("SHIPPING", customer)).toEqual([]);
  });

  it("nhân viên bán hàng xác nhận, giao, hoàn thành đơn", () => {
    const s = staff("SALES");
    expect(canTransition("PENDING", "CONFIRMED", s)).toBe(true);
    expect(canTransition("CONFIRMED", "SHIPPING", s)).toBe(true);
    expect(canTransition("SHIPPING", "COMPLETED", s)).toBe(true);
  });

  it("nhân viên kho chỉ được chuyển sang Đang giao", () => {
    const w = staff("WAREHOUSE");
    expect(nextStatuses("CONFIRMED", w)).toEqual(["SHIPPING"]);
    expect(nextStatuses("PENDING", w)).toEqual([]);
    expect(canTransition("SHIPPING", "COMPLETED", w)).toBe(false);
  });

  it("không có bước nhảy cóc hoặc đi lùi", () => {
    const a = staff("SUPER_ADMIN");
    expect(canTransition("PENDING", "SHIPPING", a)).toBe(false);
    expect(canTransition("COMPLETED", "PENDING", a)).toBe(false);
    expect(canTransition("CANCELLED", "PENDING", a)).toBe(false);
    expect(nextStatuses("CANCELLED", a)).toEqual([]);
  });

  it("RETURNED chỉ do hệ thống chuyển", () => {
    expect(canTransition("COMPLETED", "RETURNED", staff("SUPER_ADMIN"))).toBe(false);
    expect(canTransition("COMPLETED", "RETURNED", system)).toBe(true);
  });

  it("hệ thống tự hủy đơn PENDING quá hạn", () => {
    expect(canTransition("PENDING", "CANCELLED", system)).toBe(true);
    expect(canTransition("CONFIRMED", "CANCELLED", system)).toBe(false);
  });
});
