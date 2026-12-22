/** Xử lý chuỗi tiếng Việt. Hàm thuần, dùng được ở cả client và server. */

/** Bỏ dấu tiếng Việt: "Điện Thoại" → "Dien Thoai" */
export function removeVietnameseTones(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .normalize("NFC");
}

/** Chuẩn hóa để tìm kiếm: bỏ dấu, chữ thường, gộp khoảng trắng. */
export function normalizeSearch(input: string): string {
  return removeVietnameseTones(input).toLowerCase().replace(/\s+/g, " ").trim();
}

/** "iPhone 16 Pro Max – Titan Đen" → "iphone-16-pro-max-titan-den" */
export function slugify(input: string): string {
  return removeVietnameseTones(input)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, "-");
}

/**
 * Ghép các phần (tên, thương hiệu, từ khóa, SKU…) thành chuỗi searchText của sản phẩm.
 * Bỏ phần rỗng và từ trùng lặp.
 */
export function buildSearchText(parts: Array<string | null | undefined>): string {
  const words = parts
    .filter((p): p is string => !!p)
    .flatMap((p) => normalizeSearch(p).split(" "))
    .filter(Boolean);
  return Array.from(new Set(words)).join(" ");
}

/** Chuẩn hóa số điện thoại VN: bỏ khoảng trắng/dấu chấm, +84 → 0 */
export function normalizePhone(input: string): string {
  const digits = input.replace(/[\s.\-()]/g, "");
  return digits.startsWith("+84") ? `0${digits.slice(3)}` : digits.startsWith("84") && digits.length === 11 ? `0${digits.slice(2)}` : digits;
}

export const VN_PHONE_REGEX = /^0\d{9}$/;
