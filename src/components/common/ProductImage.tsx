import Image from "next/image";
import { ImageOff } from "lucide-react";
import { cn } from "@/lib/utils";

/** Ảnh sản phẩm vuông. Ảnh SVG (placeholder) không qua bộ tối ưu ảnh của Next. */
export function ProductImage({
  src,
  alt,
  sizes = "(min-width: 1024px) 20vw, 50vw",
  className,
  priority,
}: {
  src: string | null;
  alt: string;
  sizes?: string;
  className?: string;
  priority?: boolean;
}) {
  return (
    <div className={cn("relative aspect-square overflow-hidden rounded-lg bg-surface", className)}>
      {src ? (
        <Image
          src={src}
          alt={alt}
          fill
          sizes={sizes}
          priority={priority}
          unoptimized={src.endsWith(".svg")}
          className="object-contain p-2"
        />
      ) : (
        <div className="grid size-full place-items-center text-muted-foreground">
          <ImageOff className="size-8" aria-hidden />
        </div>
      )}
    </div>
  );
}
