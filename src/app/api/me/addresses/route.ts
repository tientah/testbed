import { savedAddressSchema } from "@/lib/validators/address";
import { requireUser } from "@/server/auth/session";
import { handler, parseBody } from "@/server/http";
import { createAddress, listAddresses } from "@/server/services/address.service";

export const GET = handler(async () => listAddresses((await requireUser()).id));

export const POST = handler(async (req) => {
  const user = await requireUser();
  return createAddress(user.id, await parseBody(req, savedAddressSchema));
});
