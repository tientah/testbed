import { discountPercent, formatVND } from "@/lib/format";
import { cn } from "@/lib/utils";

const SIZES = {
  sm: { price: "text-sm", compare: "text-xs" },
  md: { price: "text-base", compare: "text-sm" },
  lg: { price: "text-2xl sm:text-3xl", compare: "text-base" },
} as const;

export function Price({
  price,
  compareAtPrice,
  size = "md",
  from = false,
  showPercent = size === "lg",
  className,
}: {
  price: number;
  compareAtPrice?: number | null;
  size?: keyof typeof SIZES;
  from?: boolean;
  showPercent?: boolean;
  className?: string;
}) {
  const pct = discountPercent(price, compareAtPrice);
  return (
    <div className={cn("flex flex-wrap items-baseline gap-x-2 gap-y-0.5", className)}>
      <span className={cn("font-bold text-sale", SIZES[size].price)}>
        {from && <span className="mr-1 text-xs font-normal text-muted-foreground">Từ</span>}
        {formatVND(price)}
      </span>
      {pct > 0 && (
        <>
          <span className={cn("text-muted-foreground line-through", SIZES[size].compare)}>{formatVND(compareAtPrice!)}</span>
          {showPercent && <span className="rounded bg-sale/10 px-1.5 py-0.5 text-xs font-semibold text-sale">-{pct}%</span>}
        </>
      )}
    </div>
  );
}
