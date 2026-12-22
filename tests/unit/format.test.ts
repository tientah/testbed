import { describe, expect, it } from "vitest";
import { discountPercent, formatDate, formatDateTime, formatVND, formatVNDCompact } from "@/lib/format";

describe("formatVND", () => {
  it("dùng dấu chấm ngăn nghìn và ký hiệu ₫", () => {
    expect(formatVND(19990000)).toBe("19.990.000₫");
    expect(formatVND(0)).toBe("0₫");
  });
});

describe("formatVNDCompact", () => {
  it("rút gọn", () => {
    expect(formatVNDCompact(125_400_000)).toBe("125,4tr");
    expect(formatVNDCompact(950_000)).toBe("950k");
    expect(formatVNDCompact(2_000_000_000)).toBe("2tỷ");
  });
});

describe("discountPercent", () => {
  it("tính % giảm", () => {
    expect(discountPercent(19_990_000, 22_990_000)).toBe(13);
    expect(discountPercent(100, null)).toBe(0);
    expect(discountPercent(100, 90)).toBe(0);
  });
});

describe("formatDate / formatDateTime", () => {
  it("hiển thị theo giờ Việt Nam", () => {
    // 2026-12-10T07:30:00Z = 14:30 giờ VN
    expect(formatDate("2026-12-10T07:30:00Z")).toBe("10/12/2026");
    expect(formatDateTime("2026-12-10T07:30:00Z")).toBe("10/12/2026 14:30");
    // 2026-12-10T18:00:00Z = 01:00 ngày 11 giờ VN
    expect(formatDate("2026-12-10T18:00:00Z")).toBe("11/12/2026");
  });
});
