import { adminHandler } from "@/server/admin/handler";
import { searchVariants } from "@/server/services/admin/inventory.admin";

export const GET = adminHandler("inventory:view", async (req) => searchVariants((new URL(req.url).searchParams.get("q") ?? "").slice(0, 100)));
