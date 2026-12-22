"use client";

import { useState } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { FormField } from "@/components/auth/FormField";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { api, errorMessage } from "@/lib/api-client";
import { fieldErrors } from "@/lib/form-errors";
import { contactSchema } from "@/lib/validators/content";

export function ContactForm() {
  const [f, setF] = useState({ name: "", email: "", phone: "", subject: "", message: "", website: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  if (done) return <p role="status" className="flex items-center gap-2 rounded-xl bg-emerald-50 p-4 text-emerald-800"><CheckCircle2 /> Cảm ơn bạn! ShopNow sẽ phản hồi qua email trong 24 giờ làm việc.</p>;
  return (
    <form
      noValidate
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        const parsed = contactSchema.safeParse({ ...f, phone: f.phone || undefined });
        if (!parsed.success) return setErrors(fieldErrors(parsed.error));
        setErrors({});
        setBusy(true);
        try {
          await api("/api/contact", { method: "POST", body: parsed.data });
          setDone(true);
        } catch (err) {
          toast.error(errorMessage(err));
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField id="ct-name" label="Họ tên" value={f.name} error={errors.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        <FormField id="ct-email" label="Email" type="email" value={f.email} error={errors.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        <FormField id="ct-phone" label="Số điện thoại (không bắt buộc)" inputMode="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
        <FormField id="ct-subject" label="Chủ đề" value={f.subject} error={errors.subject} onChange={(e) => setF({ ...f, subject: e.target.value })} />
      </div>
      <div>
        <label htmlFor="ct-msg" className="text-sm font-medium">Nội dung</label>
        <Textarea id="ct-msg" rows={6} value={f.message} aria-invalid={!!errors.message} aria-describedby={errors.message ? "ct-msg-err" : undefined} onChange={(e) => setF({ ...f, message: e.target.value })} />
        {errors.message && <p id="ct-msg-err" className="text-sm text-destructive">{errors.message}</p>}
      </div>
      {/* Bẫy bot — người dùng thật không thấy */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" value={f.website} onChange={(e) => setF({ ...f, website: e.target.value })} />
      <Button type="submit" disabled={busy}>{busy && <Loader2 className="animate-spin" />} Gửi liên hệ</Button>
    </form>
  );
}
