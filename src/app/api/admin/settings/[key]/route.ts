import { adminHandler } from "@/server/admin/handler";
import { invalidate } from "@/server/cache-tags";
import { parseBody } from "@/server/http";
import { z } from "zod";
import { updateSetting } from "@/server/services/admin/settings.admin";

export const PUT = adminHandler<{ key: string }>("settings:manage", async (req, { params, actor }) => {
  const r = await updateSetting((await params).key, await parseBody(req, z.unknown()), actor);
  await invalidate("settings");
  return r;
});
