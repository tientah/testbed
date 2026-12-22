import { describe, expect, it } from "vitest";
import { safeCallbackUrl } from "@/lib/safe-redirect";

describe("safeCallbackUrl", () => {
  it("giữ đường dẫn nội bộ", () => {
    expect(safeCallbackUrl("/admin/don-hang?x=1")).toBe("/admin/don-hang?x=1");
  });
  it("chặn URL ngoài và protocol-relative", () => {
    expect(safeCallbackUrl("https://evil.com")).toBe("/");
    expect(safeCallbackUrl("//evil.com")).toBe("/");
    expect(safeCallbackUrl("/\\evil.com")).toBe("/");
    expect(safeCallbackUrl(null, "/tai-khoan")).toBe("/tai-khoan");
  });
});
