import { timingSafeEqual } from "node:crypto";
import { env } from "@/env";
import { expireUnpaidOrders } from "@/server/services/payment.service";

/**
 * Job hủy đơn quá hạn thanh toán — gọi định kỳ 10 phút/lần (cron của hệ thống, Vercel Cron…).
 * Bảo vệ bằng header `Authorization: Bearer <CRON_SECRET>`. Chưa đặt CRON_SECRET → tắt.
 */
export async function GET(req: Request) {
  const given = Buffer.from(req.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${env.CRON_SECRET ?? ""}`);
  if (!env.CRON_SECRET || given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return Response.json({ error: { code: "UNAUTHENTICATED", message: "Sai CRON_SECRET" } }, { status: 401 });
  }
  const cancelled = await expireUnpaidOrders();
  return Response.json({ data: { cancelled } });
}
