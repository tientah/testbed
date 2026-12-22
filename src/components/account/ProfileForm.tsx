"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { FormField } from "@/components/auth/FormField";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { ApiError, api, errorMessage } from "@/lib/api-client";
import { fieldErrors } from "@/lib/form-errors";
import { profileSchema } from "@/lib/validators/profile";

type Profile = { name: string; email: string; phone: string | null; birthday: string | null; gender: string | null };

const GENDER_OPTIONS = [
  ["", "— Không chọn —"],
  ["MALE", "Nam"],
  ["FEMALE", "Nữ"],
  ["OTHER", "Khác"],
] as const;

export function ProfileForm({ initial }: { initial: Profile }) {
  const [v, setV] = useState({ name: initial.name, phone: initial.phone ?? "", birthday: initial.birthday ?? "", gender: initial.gender ?? "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = profileSchema.safeParse({ ...v, birthday: v.birthday || null, gender: v.gender || null });
    if (!parsed.success) return setErrors(fieldErrors(parsed.error));
    setErrors({});
    setSaving(true);
    try {
      await api("/api/me", { method: "PATCH", body: parsed.data });
      toast.success("Đã cập nhật hồ sơ");
    } catch (err) {
      const field = err instanceof ApiError ? (err.details as { field?: string } | undefined)?.field : undefined;
      if (field) setErrors({ [field]: errorMessage(err) });
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid max-w-xl gap-4">
      <FormField id="p-email" label="Email" value={initial.email} disabled readOnly />
      <FormField id="p-name" label="Họ tên" autoComplete="name" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} error={errors.name} />
      <FormField id="p-phone" label="Số điện thoại" type="tel" autoComplete="tel" value={v.phone} onChange={(e) => setV({ ...v, phone: e.target.value })} error={errors.phone} />
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="p-birthday" label="Ngày sinh" type="date" value={v.birthday} onChange={(e) => setV({ ...v, birthday: e.target.value })} error={errors.birthday} />
        <div className="space-y-1.5">
          <Label htmlFor="p-gender">Giới tính</Label>
          <select
            id="p-gender"
            value={v.gender}
            onChange={(e) => setV({ ...v, gender: e.target.value })}
            className="h-10 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm"
          >
            {GENDER_OPTIONS.map(([val, label]) => (
              <option key={val} value={val}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </div>
      <Button type="submit" disabled={saving} className="h-10 w-fit">
        {saving && <Loader2 className="animate-spin" />} Lưu thay đổi
      </Button>
    </form>
  );
}
