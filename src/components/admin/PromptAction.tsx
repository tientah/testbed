"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { api, errorMessage } from "@/lib/api-client";

/** Nút mở hộp thoại nhập văn bản rồi POST { [field]: text } */
export function PromptAction({ url, field, title, label, initial = "", placeholder, success, variant = "outline" }: { url: string; field: string; title: string; label: React.ReactNode; initial?: string; placeholder?: string; success?: string; variant?: "outline" | "default" | "destructive" }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(initial);
  const [busy, setBusy] = useState(false);
  return (
    <>
      <Button size="sm" variant={variant} onClick={() => setOpen(true)}>{label}</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{title}</DialogTitle></DialogHeader>
          <Textarea aria-label={title} value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} rows={5} maxLength={2000} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Hủy</Button>
            <Button
              disabled={busy || text.trim().length < 2}
              onClick={async () => {
                setBusy(true);
                try {
                  await api(url, { method: "POST", body: { [field]: text } });
                  toast.success(success ?? "Đã lưu");
                  setOpen(false);
                  router.refresh();
                } catch (e) {
                  toast.error(errorMessage(e));
                } finally {
                  setBusy(false);
                }
              }}
            >
              {busy && <Loader2 className="animate-spin" />} Lưu
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
