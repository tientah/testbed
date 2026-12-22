/**
 * Lưu ảnh upload trên ổ đĩa — NF-06.
 * - Kiểm tra định dạng thật bằng magic bytes (không tin đuôi file / Content-Type).
 * - Giới hạn 5MB, resize tối đa 1600px, chuyển sang webp, tên file ngẫu nhiên.
 * - Lưu ở thư mục `uploads/` (ngoài `public/`: file thêm lúc chạy không được Next phục vụ từ public),
 *   phục vụ qua route `/uploads/[...path]`.
 */
import "server-only";
import { randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { AppError } from "@/lib/errors";

export const UPLOAD_ROOT = path.resolve(/*turbopackIgnore: true*/ process.env.UPLOAD_DIR ?? path.join(process.cwd(), "uploads"));
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const MAX_DIMENSION = 1600;

export type ImageKind = "jpeg" | "png" | "webp" | "gif";

export function sniffImage(buf: Uint8Array): ImageKind | null {
  const b = (i: number) => buf[i];
  if (buf.length < 12) return null;
  if (b(0) === 0xff && b(1) === 0xd8 && b(2) === 0xff) return "jpeg";
  if (b(0) === 0x89 && b(1) === 0x50 && b(2) === 0x4e && b(3) === 0x47) return "png";
  if (String.fromCharCode(...buf.slice(0, 4)) === "RIFF" && String.fromCharCode(...buf.slice(8, 12)) === "WEBP") return "webp";
  if (String.fromCharCode(...buf.slice(0, 4)) === "GIF8") return "gif";
  return null;
}

/** Trả về URL công khai, vd /uploads/2026/12/ab12cd….webp */
export async function saveImage(file: File, folder = "products"): Promise<{ url: string; width: number; height: number }> {
  if (file.size > MAX_UPLOAD_BYTES) throw new AppError("VALIDATION_ERROR", "Ảnh tối đa 5MB");
  const input = new Uint8Array(await file.arrayBuffer());
  const kind = sniffImage(input);
  if (!kind || kind === "gif") throw new AppError("VALIDATION_ERROR", "Chỉ nhận ảnh JPG, PNG hoặc WEBP");

  let out: { data: Buffer; info: { width: number; height: number } };
  try {
    out = await sharp(input, { limitInputPixels: 40_000_000 })
      .rotate()
      .resize({ width: MAX_DIMENSION, height: MAX_DIMENSION, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer({ resolveWithObject: true });
  } catch {
    throw new AppError("VALIDATION_ERROR", "File ảnh bị lỗi hoặc không đọc được");
  }

  const now = new Date();
  const rel = path.posix.join(folder, String(now.getFullYear()), String(now.getMonth() + 1).padStart(2, "0"), `${randomBytes(12).toString("hex")}.webp`);
  const abs = path.join(UPLOAD_ROOT, rel);
  await mkdir(path.dirname(abs), { recursive: true });
  await writeFile(abs, out.data);
  return { url: `/uploads/${rel}`, width: out.info.width, height: out.info.height };
}

/** Đọc file đã upload; chặn path traversal. null nếu không có. */
export async function readUpload(segments: string[]): Promise<Buffer | null> {
  if (segments.some((s) => !/^[a-zA-Z0-9._-]+$/.test(s) || s.startsWith("."))) return null;
  const abs = path.join(UPLOAD_ROOT, ...segments);
  if (!abs.startsWith(UPLOAD_ROOT + path.sep)) return null;
  try {
    return await readFile(abs);
  } catch {
    return null;
  }
}
