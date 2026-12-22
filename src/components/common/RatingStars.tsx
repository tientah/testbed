import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

export function RatingStars({ value, count, className }: { value: number; count?: number; className?: string }) {
  const rounded = Math.round(value * 2) / 2;
  return (
    <div className={cn("flex items-center gap-1 text-xs text-muted-foreground", className)}>
      <span className="flex" aria-label={`${value.toFixed(1)} trên 5 sao`}>
        {[1, 2, 3, 4, 5].map((i) => (
          <span key={i} className="relative size-3.5">
            <Star className="absolute size-3.5 text-muted-foreground/30" fill="currentColor" aria-hidden />
            {rounded >= i - 0.5 && (
              <span className={cn("absolute overflow-hidden", rounded >= i ? "w-full" : "w-1/2")}>
                <Star className="size-3.5 text-amber-400" fill="currentColor" aria-hidden />
              </span>
            )}
          </span>
        ))}
      </span>
      {count !== undefined && <span>({count.toLocaleString("vi-VN")})</span>}
    </div>
  );
}
