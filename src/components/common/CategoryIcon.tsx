import { Headphones, Laptop, Package, Plug, Smartphone, Tablet, Watch, type LucideIcon } from "lucide-react";

export const CATEGORY_ICON_NAMES = ["smartphone", "laptop", "tablet", "watch", "headphones", "plug"] as const;

const ICONS: Record<string, LucideIcon> = {
  smartphone: Smartphone,
  laptop: Laptop,
  tablet: Tablet,
  watch: Watch,
  headphones: Headphones,
  plug: Plug,
};

export function CategoryIcon({ name, className }: { name: string | null; className?: string }) {
  const Icon = (name && ICONS[name]) || Package;
  return <Icon className={className} aria-hidden />;
}
