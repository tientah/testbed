"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { FormField } from "@/components/auth/FormField";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { api, errorMessage } from "@/lib/api-client";
import { fieldErrors } from "@/lib/form-errors";
import { pageInputSchema } from "@/lib/validators/content";
import { RichTextEditor } from "../RichTextEditor";
import { Panel } from "../ui";

type P = { slug: string; title: string; content: string; metaTitle: string | null; metaDescription: string | null; isPublished: boolean };

export function PageForm({ id, initial }: { id: string | null; initial: P }) {
  const router = useRouter();
  const [f, setF] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const set = (p: Partial<P>) => setF((x) => ({ ...x, ...p }));
  return (
    <form
      className="space-y-4"
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        const parsed = pageInputSchema.safeParse(f);
        if (!parsed.success) return setErrors(fieldErrors(parsed.error));
        setErrors({});
        setBusy(true);
        try {
          const r = await api<{ id: string }>(id ? `/api/admin/pages/${id}` : "/api/admin/pages", { method: id ? "PATCH" : "POST", body: parsed.data });
          toast.success("Đã lưu trang");
          if (!id) router.push(`/admin/trang/${r.id}`);
          else router.refresh();
        } catch (err) {
          toast.error(errorMessage(err));
        } finally {
          setBusy(false);
        }
      }}
    >
      <Panel>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField id="pg-title" label="Tiêu đề" value={f.title} error={errors.title} onChange={(e) => set({ title: e.target.value })} />
          <FormField id="pg-slug" label="Đường dẫn (/trang/…)" value={f.slug} error={errors.slug} onChange={(e) => set({ slug: e.target.value })} />
        </div>
        <div className="mt-3 space-y-1">
          <p className="text-sm font-medium">Nội dung</p>
          <RichTextEditor id="pg-content" value={f.content} onChange={(content) => set({ content })} />
        </div>
      </Panel>
      <Panel title="SEO">
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField id="pg-mt" label="Meta title" value={f.metaTitle ?? ""} onChange={(e) => set({ metaTitle: e.target.value || null })} />
          <FormField id="pg-md" label="Meta description" value={f.metaDescription ?? ""} onChange={(e) => set({ metaDescription: e.target.value || null })} />
        </div>
        <label className="mt-3 flex items-center gap-2 text-sm"><Checkbox checked={f.isPublished} onCheckedChange={(c) => set({ isPublished: !!c })} /> Hiển thị công khai</label>
      </Panel>
      <Button type="submit" disabled={busy}>{busy && <Loader2 className="animate-spin" />} Lưu trang</Button>
    </form>
  );
}
