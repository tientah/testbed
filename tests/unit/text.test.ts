import { describe, expect, it } from "vitest";
import { buildSearchText, normalizePhone, normalizeSearch, removeVietnameseTones, slugify } from "@/lib/text";

describe("removeVietnameseTones", () => {
  it("bỏ dấu và chuyển đ/Đ", () => {
    expect(removeVietnameseTones("Điện Thoại Đồng Hồ")).toBe("Dien Thoai Dong Ho");
    expect(removeVietnameseTones("Tai nghe không dây ỔN ĐỊNH")).toBe("Tai nghe khong day ON DINH");
  });

  it("xử lý chuỗi tổ hợp (NFD) giống chuỗi dựng sẵn (NFC)", () => {
    const nfd = "Việt".normalize("NFD");
    expect(removeVietnameseTones(nfd)).toBe("Viet");
  });
});

describe("normalizeSearch", () => {
  it("chữ thường, bỏ dấu, gộp khoảng trắng", () => {
    expect(normalizeSearch("  Điện   THOẠI  ")).toBe("dien thoai");
  });
  it("có dấu và không dấu cho cùng kết quả", () => {
    expect(normalizeSearch("điện thoại")).toBe(normalizeSearch("dien thoai"));
  });
});

describe("slugify", () => {
  it("tạo slug không dấu", () => {
    expect(slugify("iPhone 16 Pro Max – Titan Đen")).toBe("iphone-16-pro-max-titan-den");
    expect(slugify("Laptop  gaming / đồ họa")).toBe("laptop-gaming-do-hoa");
    expect(slugify("--Xin chào--")).toBe("xin-chao");
  });
});

describe("buildSearchText", () => {
  it("gộp, chuẩn hóa, bỏ trùng, bỏ phần rỗng", () => {
    expect(buildSearchText(["iPhone 16", "Apple", null, "điện thoại iphone", "IP16-128"])).toBe(
      "iphone 16 apple dien thoai ip16-128",
    );
  });
});

describe("normalizePhone", () => {
  it("chuẩn hóa về dạng 0xxxxxxxxx", () => {
    expect(normalizePhone("+84 912 345 678")).toBe("0912345678");
    expect(normalizePhone("84912345678")).toBe("0912345678");
    expect(normalizePhone("0912.345.678")).toBe("0912345678");
  });
});
