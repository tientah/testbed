"use client";

import { Minus, Plus } from "lucide-react";
import { cn } from "@/lib/utils";

export function QuantityInput({
  value,
  min = 1,
  max,
  onChange,
  disabled,
  className,
  label = "Số lượng",
}: {
  value: number;
  min?: number;
  max: number;
  onChange: (v: number) => void;
  disabled?: boolean;
  className?: string;
  label?: string;
}) {
  const btn = "grid size-8 place-items-center text-muted-foreground hover:text-foreground disabled:opacity-40";
  return (
    <div className={cn("inline-flex items-center rounded-lg border", className)} role="group" aria-label={label}>
      <button type="button" className={btn} onClick={() => onChange(value - 1)} disabled={disabled || value <= min} aria-label="Giảm">
        <Minus className="size-3.5" />
      </button>
      <input
        type="number"
        inputMode="numeric"
        aria-label={label}
        className="h-8 w-10 [appearance:textfield] bg-transparent text-center text-sm outline-none [&::-webkit-inner-spin-button]:appearance-none"
        value={value}
        min={min}
        max={max}
        disabled={disabled}
        onChange={(e) => {
          const n = Number(e.target.value);
          if (Number.isInteger(n)) onChange(Math.min(max, Math.max(min, n)));
        }}
      />
      <button type="button" className={btn} onClick={() => onChange(value + 1)} disabled={disabled || value >= max} aria-label="Tăng">
        <Plus className="size-3.5" />
      </button>
    </div>
  );
}
