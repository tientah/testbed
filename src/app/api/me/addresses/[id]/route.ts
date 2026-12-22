import { savedAddressSchema } from "@/lib/validators/address";
import { requireUser } from "@/server/auth/session";
import { handler, parseBody } from "@/server/http";
import { deleteAddress, listAddresses, updateAddress } from "@/server/services/address.service";

export const PATCH = handler<{ id: string }>(async (req, { params }) => {
  const user = await requireUser();
  await updateAddress(user.id, (await params).id, await parseBody(req, savedAddressSchema));
  return listAddresses(user.id);
});

export const DELETE = handler<{ id: string }>(async (_req, { params }) => {
  const user = await requireUser();
  await deleteAddress(user.id, (await params).id);
  return listAddresses(user.id);
});
