"use client";

import { useEffect, useState } from "react";

const pad = (n: number) => String(n).padStart(2, "0");

/** Đồng hồ đếm ngược tới `to`; hết giờ thì hiện `endedText` */
export function Countdown({ to, endedText = "Đã kết thúc", className }: { to: Date | string; endedText?: string; className?: string }) {
  const end = new Date(to).getTime();
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, []);
  if (now === null) return <span className={className}>--:--:--</span>;
  const left = Math.max(0, Math.floor((end - now) / 1000));
  if (left === 0) return <span className={className}>{endedText}</span>;
  const d = Math.floor(left / 86400);
  const h = Math.floor((left % 86400) / 3600);
  const m = Math.floor((left % 3600) / 60);
  const s = left % 60;
  return (
    <span className={className} role="timer" aria-label={`Còn ${d ? `${d} ngày ` : ""}${h} giờ ${m} phút`}>
      {d > 0 && `${d}n `}{pad(h)}:{pad(m)}:{pad(s)}
    </span>
  );
}
