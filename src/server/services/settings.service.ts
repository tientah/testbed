import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { SettingKey } from "@/lib/constants";
import { DEFAULT_SETTINGS, settingSchemas, type Settings } from "@/lib/settings";
import { db } from "@/server/db";
import { CACHE_TAGS } from "@/server/cache-tags";

/**
 * Đọc một nhóm cài đặt. Thiếu trong DB hoặc dữ liệu hỏng → dùng giá trị mặc định (và log cảnh báo).
 */
export async function getSetting<K extends SettingKey>(key: K): Promise<Settings[K]> {
  "use cache";
  cacheTag(CACHE_TAGS.settings);
  cacheLife("hours");

  const row = await db.setting.findUnique({ where: { key } });
  if (!row) return DEFAULT_SETTINGS[key];

  try {
    const parsed = settingSchemas[key].safeParse(JSON.parse(row.value));
    if (parsed.success) return parsed.data as Settings[K];
    console.warn(`[settings] "${key}" không hợp lệ, dùng mặc định`, parsed.error.issues);
  } catch {
    console.warn(`[settings] "${key}" không phải JSON hợp lệ, dùng mặc định`);
  }
  return DEFAULT_SETTINGS[key];
}
