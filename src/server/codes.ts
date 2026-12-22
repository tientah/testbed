/** Mã chứng từ theo ngày: PREFIX + YYMMDD (giờ VN) + 4 số thứ tự trong ngày, vd BH2612100001 */
import "server-only";

export const vnYmd = (d = new Date()) => new Date(d.getTime() + 7 * 3600_000).toISOString().slice(2, 10).replace(/-/g, "");

/**
 * `last`: trả về mã lớn nhất hiện có bắt đầu bằng tiền tố ngày (hoặc null).
 * `exists`: kiểm tra trùng (đặt đồng thời) — thử tối đa 5 lần.
 */
export async function dailyCode(prefix: string, last: (startsWith: string) => Promise<string | null>, exists: (code: string) => Promise<boolean>): Promise<string> {
  const head = `${prefix}${vnYmd()}`;
  let n = Number((await last(head))?.slice(head.length) ?? 0);
  for (let i = 0; i < 5; i++) {
    n += 1;
    const code = `${head}${String(n).padStart(4, "0")}`;
    if (!(await exists(code))) return code;
  }
  throw new Error("Không tạo được mã chứng từ");
}
