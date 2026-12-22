"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { FormField } from "@/components/auth/FormField";
import { Button } from "@/components/ui/button";
import { ApiError, api, errorMessage } from "@/lib/api-client";
import { fieldErrors } from "@/lib/form-errors";
import { changePasswordSchema } from "@/lib/validators/profile";

export function ChangePasswordForm() {
  const [v, setV] = useState({ currentPassword: "", newPassword: "", confirm: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = changePasswordSchema.safeParse(v);
    const errs = parsed.success ? {} : fieldErrors(parsed.error);
    if (v.confirm !== v.newPassword) errs.confirm = "Mật khẩu nhập lại không khớp";
    if (!parsed.success || errs.confirm) return setErrors(errs);
    setErrors({});
    setSaving(true);
    try {
      await api("/api/me/password", { method: "POST", body: parsed.data });
      toast.success("Đã đổi mật khẩu");
      setV({ currentPassword: "", newPassword: "", confirm: "" });
    } catch (err) {
      const field = err instanceof ApiError ? (err.details as { field?: string } | undefined)?.field : undefined;
      if (field) setErrors({ [field]: errorMessage(err) });
      else toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid max-w-md gap-4">
      <FormField id="pw-current" label="Mật khẩu hiện tại" type="password" autoComplete="current-password" value={v.currentPassword} onChange={(e) => setV({ ...v, currentPassword: e.target.value })} error={errors.currentPassword} />
      <FormField id="pw-new" label="Mật khẩu mới" type="password" autoComplete="new-password" value={v.newPassword} onChange={(e) => setV({ ...v, newPassword: e.target.value })} error={errors.newPassword} />
      <FormField id="pw-confirm" label="Nhập lại mật khẩu mới" type="password" autoComplete="new-password" value={v.confirm} onChange={(e) => setV({ ...v, confirm: e.target.value })} error={errors.confirm} />
      <p className="text-xs text-muted-foreground">Tối thiểu 8 ký tự, gồm chữ và số.</p>
      <Button type="submit" disabled={saving} className="h-10 w-fit">
        {saving && <Loader2 className="animate-spin" />} Đổi mật khẩu
      </Button>
    </form>
  );
}
