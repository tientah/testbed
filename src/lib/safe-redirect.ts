/** Chỉ cho phép chuyển hướng tới đường dẫn nội bộ — chống open redirect. */
export function safeCallbackUrl(value: string | null | undefined, fallback = "/"): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
  return value;
}
