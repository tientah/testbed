import { warrantyTicketInputSchema } from "@/lib/validators/warranty";
import { adminHandler } from "@/server/admin/handler";
import { parseBody } from "@/server/http";
import { createTicket, listTickets } from "@/server/services/admin/warranty.admin";

export const GET = adminHandler("warranty:view", async (req) => {
  const sp = new URL(req.url).searchParams;
  return listTickets({ q: sp.get("q") ?? undefined, status: sp.get("status") ?? undefined, page: Number(sp.get("page")) || 1 });
});
export const POST = adminHandler("warranty:manage", async (req, { actor }) => createTicket(await parseBody(req, warrantyTicketInputSchema), actor));
