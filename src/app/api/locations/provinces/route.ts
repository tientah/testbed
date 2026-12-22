import { handler } from "@/server/http";
import { getProvinces } from "@/server/services/location.service";

export const GET = handler(async () => getProvinces());
