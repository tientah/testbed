"use client";

import Link from "next/link";
import { useState } from "react";
import { Loader2, MailCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { api, errorMessage } from "@/lib/api-client";
import { forgotPasswordSchema, passwordSchema } from "@/lib/validators/auth";
import { FormField } from "./FormField";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  if (sent) {
    return (
      <div className="space-y-3 text-center" role="status">
        <MailCheck className="mx-auto size-10 text-primary" aria-hidden />
        <p>Nếu email <strong>{email}</strong> đã đăng ký, bạn sẽ nhận được liên kết đặt lại mật khẩu trong vài phút. Liên kết có hiệu lực 30 phút.</p>
        <Link href="/dang-nhap" className="text-sm text-primary hover:underline">Quay lại đăng nhập</Link>
      </div>
    );
  }
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const parsed = forgotPasswordSchema.safeParse({ email });
        if (!parsed.success) return setError(parsed.error.issues[0].message);
        setError(undefined);
        setBusy(true);
        try {
          await api("/api/auth/forgot-password", { method: "POST", body: parsed.data });
          setSent(true);
        } catch (err) {
          toast.error(errorMessage(err));
        } finally {
          setBusy(false);
        }
      }}
    >
      <FormField id="fp-email" label="Email đã đăng ký" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} error={error} />
      <Button type="submit" className="h-10 w-full" disabled={busy}>{busy && <Loader2 className="animate-spin" />} Gửi liên kết đặt lại</Button>
      <p className="text-center text-sm"><Link href="/dang-nhap" className="text-primary hover:underline">Quay lại đăng nhập</Link></p>
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [errors, setErrors] = useState<{ pw?: string; pw2?: string }>({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  if (done) {
    return (
      <div className="space-y-3 text-center" role="status">
        <p>Đã đặt mật khẩu mới. Các phiên đăng nhập khác đã bị đăng xuất.</p>
        <Button asChild><Link href="/dang-nhap">Đăng nhập</Link></Button>
      </div>
    );
  }
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const p = passwordSchema.safeParse(pw);
        const errs = { pw: p.success ? undefined : p.error.issues[0].message, pw2: pw === pw2 ? undefined : "Mật khẩu nhập lại không khớp" };
        setErrors(errs);
        if (errs.pw || errs.pw2) return;
        setBusy(true);
        try {
          await api("/api/auth/reset-password", { method: "POST", body: { token, password: pw } });
          setDone(true);
        } catch (err) {
          toast.error(errorMessage(err));
        } finally {
          setBusy(false);
        }
      }}
    >
      <FormField id="rp-pw" label="Mật khẩu mới" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} error={errors.pw} />
      <FormField id="rp-pw2" label="Nhập lại mật khẩu mới" type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} error={errors.pw2} />
      <Button type="submit" className="h-10 w-full" disabled={busy}>{busy && <Loader2 className="animate-spin" />} Đặt mật khẩu mới</Button>
    </form>
  );
}
