"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export type SlideBanner = { id: string; title: string; imageUrl: string; mobileImageUrl: string | null; link: string | null };

function Slide({ b, priority }: { b: SlideBanner; priority: boolean }) {
  const img = (
    <picture>
      {b.mobileImageUrl && <source media="(max-width: 640px)" srcSet={b.mobileImageUrl} />}
      <Image src={b.imageUrl} alt={b.title} fill priority={priority} sizes="(max-width: 1024px) 100vw, 66vw" className="object-cover" />
    </picture>
  );
  return b.link ? <Link href={b.link} className="relative block size-full">{img}</Link> : <div className="relative size-full">{img}</div>;
}

/** Slider banner trang chủ: tự chuyển 5 giây, dừng khi rê chuột/focus, có nút trước/sau */
export function BannerSlider({ banners }: { banners: SlideBanner[] }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const n = banners.length;
  const timer = useRef<ReturnType<typeof setInterval>>(undefined);

  useEffect(() => {
    if (n < 2 || paused) return;
    timer.current = setInterval(() => setI((x) => (x + 1) % n), 5000);
    return () => clearInterval(timer.current);
  }, [n, paused]);

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Khuyến mãi nổi bật"
      className="relative aspect-[3/1] overflow-hidden rounded-2xl bg-muted"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      {banners.map((b, k) => (
        <div key={b.id} role="group" aria-roledescription="slide" aria-label={`${k + 1} / ${n}`} aria-hidden={k !== i} className={cn("absolute inset-0 transition-opacity duration-500", k === i ? "opacity-100" : "pointer-events-none opacity-0")}>
          <Slide b={b} priority={k === 0} />
        </div>
      ))}
      {n > 1 && (
        <>
          <button type="button" aria-label="Banner trước" onClick={() => setI((i - 1 + n) % n)} className="absolute top-1/2 left-2 grid size-9 -translate-y-1/2 place-items-center rounded-full bg-background/80 shadow hover:bg-background"><ChevronLeft className="size-5" /></button>
          <button type="button" aria-label="Banner sau" onClick={() => setI((i + 1) % n)} className="absolute top-1/2 right-2 grid size-9 -translate-y-1/2 place-items-center rounded-full bg-background/80 shadow hover:bg-background"><ChevronRight className="size-5" /></button>
          <div className="absolute inset-x-0 bottom-2 flex justify-center gap-1.5">
            {banners.map((b, k) => (
              <button key={b.id} type="button" aria-label={`Xem banner ${k + 1}`} aria-current={k === i} onClick={() => setI(k)} className={cn("h-2 rounded-full bg-white/70 transition-all", k === i ? "w-6 bg-white" : "w-2")} />
            ))}
          </div>
        </>
      )}
    </section>
  );
}

export function StaticBanner({ b, className }: { b: SlideBanner; className?: string }) {
  return (
    <div className={cn("relative overflow-hidden rounded-2xl bg-muted", className)}>
      <Slide b={b} priority={false} />
    </div>
  );
}
