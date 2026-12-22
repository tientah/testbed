import type { z } from "zod";

/** Lỗi đầu tiên của từng trường, khóa theo đường dẫn "a.b" */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".");
    if (!(key in out)) out[key] = issue.message;
  }
  return out;
}
