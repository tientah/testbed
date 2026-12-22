import { bannerInputSchema } from "@/lib/validators/admin-marketing";
import { adminHandler } from "@/server/admin/handler";
import { invalidate } from "@/server/cache-tags";
import { parseBody } from "@/server/http";
import { listBanners, saveBanner } from "@/server/services/admin/marketing.admin";

export const GET = adminHandler("marketing:manage", async () => listBanners());
export const POST = adminHandler("marketing:manage", async (req, { actor }) => {
  const b = await saveBanner(null, await parseBody(req, bannerInputSchema), actor);
  await invalidate("banners");
  return b;
});
