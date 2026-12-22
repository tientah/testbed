/** Admin: cài đặt shop (AD-80). */
import "server-only";
import { SETTING_KEYS, type SettingKey } from "@/lib/constants";
import { AppError } from "@/lib/errors";
import { DEFAULT_SETTINGS, settingSchemas, type Settings } from "@/lib/settings";
import { audit, type Actor } from "@/server/audit";
import { db } from "@/server/db";

/** Đọc trực tiếp DB (không qua cache) cho trang cài đặt */
export async function getAllSettings(): Promise<Settings> {
  const rows = await db.setting.findMany();
  const out = { ...DEFAULT_SETTINGS } as Record<SettingKey, unknown>;
  for (const r of rows) {
    if (!SETTING_KEYS.values.includes(r.key as SettingKey)) continue;
    const parsed = settingSchemas[r.key as SettingKey].safeParse(JSON.parse(r.value));
    if (parsed.success) out[r.key as SettingKey] = parsed.data;
  }
  return out as Settings;
}

export async function updateSetting(key: string, value: unknown, actor: Actor) {
  if (!SETTING_KEYS.values.includes(key as SettingKey)) throw new AppError("NOT_FOUND", "Không có nhóm cài đặt này");
  const k = key as SettingKey;
  const parsed = settingSchemas[k].parse(value);
  if (k === "shipping") {
    const zones = (parsed as Settings["shipping"]).zones;
    if (!zones.some((z) => z.provinceCodes.length === 0)) {
      throw new AppError("VALIDATION_ERROR", "Cần một vùng mặc định (không chọn tỉnh nào) cho các tỉnh còn lại");
    }
    const codes = zones.flatMap((z) => z.provinceCodes);
    if (new Set(codes).size !== codes.length) throw new AppError("VALIDATION_ERROR", "Một tỉnh chỉ được thuộc một vùng");
  }
  const before = await db.setting.findUnique({ where: { key: k } });
  await db.$transaction(async (tx) => {
    await tx.setting.upsert({ where: { key: k }, create: { key: k, value: JSON.stringify(parsed) }, update: { value: JSON.stringify(parsed) } });
    await audit(tx, actor, "setting.update", "Setting", k, { before: before ? JSON.parse(before.value) : null, after: parsed });
  });
  return parsed;
}
