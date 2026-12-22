import { describe, expect, it } from "vitest";
import { registerSchema } from "@/lib/validators/auth";

describe("registerSchema", () => {
  it("chuẩn hóa email và số điện thoại", () => {
    const r = registerSchema.parse({ name: " An ", email: " An@Example.COM ", phone: "+84 912 345 678", password: "abc12345" });
    expect(r).toEqual({ name: "An", email: "an@example.com", phone: "0912345678", password: "abc12345" });
  });
  it("từ chối mật khẩu yếu", () => {
    expect(registerSchema.safeParse({ name: "An", email: "a@b.co", phone: "0912345678", password: "abcdefgh" }).success).toBe(false);
    expect(registerSchema.safeParse({ name: "An", email: "a@b.co", phone: "0912345678", password: "12345678" }).success).toBe(false);
  });
});
