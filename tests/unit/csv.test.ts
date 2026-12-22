import { describe, expect, it } from "vitest";
import { parseCsv, toCsv } from "@/lib/csv";

describe("csv", () => {
  it("escape dấu phẩy, nháy kép, xuống dòng và chặn công thức", () => {
    const out = toCsv(["a", "b"], [["x,y", 'say "hi"'], ["=1+1", 5], ["dòng\nmới", null]]);
    expect(out.startsWith("﻿")).toBe(true);
    expect(parseCsv(out)).toEqual([["a", "b"], ["x,y", 'say "hi"'], ["'=1+1", "5"], ["dòng\nmới", ""]]);
  });
  it("bỏ dòng trống, hỗ trợ CRLF", () => {
    expect(parseCsv("sku,price\r\nA,1\r\n\r\nB,2\r\n")).toEqual([["sku", "price"], ["A", "1"], ["B", "2"]]);
  });
});
