import { requireUser } from "@/server/auth/session";
import { handler } from "@/server/http";
import { listAddresses, setDefaultAddress } from "@/server/services/address.service";

export const POST = handler<{ id: string }>(async (_req, { params }) => {
  const user = await requireUser();
  await setDefaultAddress(user.id, (await params).id);
  return listAddresses(user.id);
});
