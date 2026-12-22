import { AppError } from "@/lib/errors";
import { adminHandler } from "@/server/admin/handler";
import { invalidate } from "@/server/cache-tags";
import { importPriceList } from "@/server/services/admin/report.admin";

/** POST multipart (file, dryRun=1|0) — cập nhật giá theo SKU */
export const POST = adminHandler("product:manage", async (req, { actor }) => {
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) throw new AppError("VALIDATION_ERROR", "Chọn file CSV");
  if (file.size > 2 * 1024 * 1024) throw new AppError("VALIDATION_ERROR", "File tối đa 2MB");
  const r = await importPriceList(await file.text(), actor, form?.get("dryRun") !== "0");
  if (r.applied) await invalidate("products");
  return r;
});
