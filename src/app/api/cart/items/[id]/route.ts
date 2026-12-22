import { z } from "zod";
import { getCartOwner } from "@/server/cart/owner";
import { handler, parseBody } from "@/server/http";
import { getCartView, removeItem, updateItem } from "@/server/services/cart.service";

const schema = z
  .object({ quantity: z.number().int().min(1).max(99).optional(), selected: z.boolean().optional() })
  .refine((v) => v.quantity !== undefined || v.selected !== undefined, "Không có gì để cập nhật");

export const PATCH = handler<{ id: string }>(async (req, { params }) => {
  const body = await parseBody(req, schema);
  const owner = await getCartOwner({ ensure: true });
  await updateItem(owner, (await params).id, body);
  return getCartView(owner);
});

export const DELETE = handler<{ id: string }>(async (_req, { params }) => {
  const owner = await getCartOwner({ ensure: true });
  await removeItem(owner, (await params).id);
  return getCartView(owner);
});
