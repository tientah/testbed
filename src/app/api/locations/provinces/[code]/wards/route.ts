import { AppError } from "@/lib/errors";
import { handler } from "@/server/http";
import { getWards } from "@/server/services/location.service";

export const GET = handler<{ code: string }>(async (_req, { params }) => {
  const wards = getWards((await params).code);
  if (!wards) throw new AppError("NOT_FOUND", "Không tìm thấy tỉnh/thành phố");
  return wards;
});
