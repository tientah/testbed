"use client";

import { useEffect, useRef, useState } from "react";
import { Bold, Heading2, Italic, Link2, List, ListOrdered, Pilcrow, Underline } from "lucide-react";
import { cn } from "@/lib/utils";

type Tool = { icon: typeof Bold; label: string; cmd: string; arg?: string };
const TOOLS: Tool[] = [
  { icon: Bold, label: "Đậm", cmd: "bold" },
  { icon: Italic, label: "Nghiêng", cmd: "italic" },
  { icon: Underline, label: "Gạch chân", cmd: "underline" },
  { icon: Heading2, label: "Tiêu đề", cmd: "formatBlock", arg: "h2" },
  { icon: Pilcrow, label: "Đoạn văn", cmd: "formatBlock", arg: "p" },
  { icon: List, label: "Danh sách", cmd: "insertUnorderedList" },
  { icon: ListOrdered, label: "Danh sách số", cmd: "insertOrderedList" },
  { icon: Link2, label: "Chèn liên kết", cmd: "createLink" },
];

/**
 * Trình soạn thảo đơn giản (contentEditable). Server luôn làm sạch HTML khi lưu (sanitize-html),
 * nên ở đây chỉ cần tiện cho người nhập.
 */
export function RichTextEditor({ id, value, onChange }: { id: string; value: string; onChange: (html: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<"visual" | "html">("visual");

  // Đặt nội dung ban đầu / khi đổi chế độ (không ghi đè khi đang gõ)
  useEffect(() => {
    if (mode === "visual" && ref.current && ref.current.innerHTML !== value) ref.current.innerHTML = value;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  const run = (t: Tool) => {
    const el = ref.current;
    if (!el) return;
    let arg = t.arg;
    if (t.cmd === "createLink") {
      arg = prompt("Địa chỉ liên kết (https://…)") ?? undefined;
      if (!arg) return;
    }
    el.focus();
    document.execCommand(t.cmd, false, arg);
    onChange(el.innerHTML);
  };

  return (
    <div className="rounded-lg border">
      <div className="flex flex-wrap items-center gap-0.5 border-b bg-muted/40 p-1" role="toolbar" aria-label="Định dạng">
        {TOOLS.map((t) => (
          <button key={t.label} type="button" title={t.label} aria-label={t.label} disabled={mode === "html"} onMouseDown={(e) => e.preventDefault()} onClick={() => run(t)} className="grid size-8 place-items-center rounded hover:bg-background disabled:opacity-40">
            <t.icon className="size-4" />
          </button>
        ))}
        <button type="button" onClick={() => setMode((m) => (m === "visual" ? "html" : "visual"))} className="ml-auto rounded px-2 py-1 text-xs hover:bg-background">
          {mode === "visual" ? "Xem HTML" : "Soạn thảo"}
        </button>
      </div>
      {mode === "visual" ? (
        <div
          id={id}
          ref={ref}
          role="textbox"
          aria-multiline
          contentEditable
          suppressContentEditableWarning
          onInput={() => onChange(ref.current?.innerHTML ?? "")}
          className={cn("min-h-48 space-y-2 p-3 text-sm outline-none [&_h2]:text-lg [&_h2]:font-semibold [&_li]:ml-5 [&_ol]:list-decimal [&_ul]:list-disc [&_a]:text-primary [&_a]:underline")}
        />
      ) : (
        <textarea id={id} value={value} onChange={(e) => onChange(e.target.value)} className="min-h-48 w-full p-3 font-mono text-xs outline-none" />
      )}
    </div>
  );
}
