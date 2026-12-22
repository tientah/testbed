import { z } from "zod";
import { toCsv } from "@/lib/csv";
import { AppError } from "@/lib/errors";
import { hasPermission } from "@/lib/permissions";
import { adminHandler } from "@/server/admin/handler";
import { parseQuery } from "@/server/http";
import { exportInventory, exportOrders, exportPriceList } from "@/server/services/admin/report.admin";

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const schema = z.object({ type: z.enum(["orders", "inventory", "prices"]), from: day.optional(), to: day.optional() });

/** GET /api/admin/reports/export?type=… — tải CSV (mở được bằng Excel) */
export const GET = adminHandler(["report:view", "inventory:view", "product:manage"], async (req, { actor }) => {
  const q = parseQuery(req, schema);
  const need = { orders: "report:view", inventory: "inventory:view", prices: "product:manage" } as const;
  if (!hasPermission(actor.role, need[q.type])) throw new AppError("FORBIDDEN", "Bạn không có quyền xuất dữ liệu này");
  const today = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
  const data = q.type === "orders" ? await exportOrders(q.from ?? today.slice(0, 8) + "01", q.to ?? today) : q.type === "inventory" ? await exportInventory() : await exportPriceList();
  const name = `shopnow-${q.type}-${today}.csv`;
  return new Response(toCsv(data.headers, data.rows), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "no-store" },
  });
});
