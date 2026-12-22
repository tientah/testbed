import { AppError } from "@/lib/errors";
import { adminHandler } from "@/server/admin/handler";
import { saveImage } from "@/server/storage";

/** POST /api/admin/uploads — multipart, trường `file` (một ảnh) */
export const POST = adminHandler(["product:view", "marketing:manage", "content:manage", "warranty:manage", "return:receive"], async (req) => {
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) throw new AppError("VALIDATION_ERROR", "Thiếu file ảnh");
  const allowed = ["products", "brands", "categories", "banners", "reviews", "returns", "warranty"] as const;
  const f = String(form?.get("folder") ?? "");
  const folder = (allowed as readonly string[]).includes(f) ? f : "products";
  return saveImage(file, folder);
});
