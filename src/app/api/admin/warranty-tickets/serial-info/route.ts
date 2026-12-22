import { AppError } from "@/lib/errors";
import { adminHandler } from "@/server/admin/handler";
import { serialInfoForTicket } from "@/server/services/admin/warranty.admin";

export const GET = adminHandler("warranty:view", async (req) => {
  const serial = new URL(req.url).searchParams.get("serial") ?? "";
  const r = await serialInfoForTicket(serial);
  if (!r) throw new AppError("NOT_FOUND", "Không tìm thấy serial/IMEI này trong hệ thống");
  return r;
});
