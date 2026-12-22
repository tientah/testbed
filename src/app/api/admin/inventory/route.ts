import { adminHandler } from "@/server/admin/handler";
import { listInventory } from "@/server/services/admin/inventory.admin";

export const GET = adminHandler("inventory:view", async (req) => {
  const sp = new URL(req.url).searchParams;
  const f = sp.get("filter");
  return listInventory({ q: sp.get("q") ?? undefined, filter: f === "low" || f === "out" ? f : undefined, page: Number(sp.get("page")) || 1 });
});
