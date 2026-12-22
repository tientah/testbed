import { adminHandler } from "@/server/admin/handler";
import { availableSerials } from "@/server/services/admin/inventory.admin";

export const GET = adminHandler<{ id: string }>("inventory:view", async (_req, { params }) => availableSerials((await params).id));
