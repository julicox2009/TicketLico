import {
  Cpu,
  Hammer,
  Home,
  Pill,
  Shirt,
  ShoppingCart,
  Tag,
  UtensilsCrossed,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  "Electrónica": Cpu,
  "Hogar": Home,
  "Ropa": Shirt,
  "Supermercado": ShoppingCart,
  "Bricolaje": Hammer,
  "Restauración": UtensilsCrossed,
  "Droguería": Pill,
  "Otros": Tag,
};

export function CategoryIcon({
  category,
  className,
}: {
  category: string;
  className?: string;
}) {
  const Icon = CATEGORY_ICONS[category] ?? Tag;
  return <Icon className={cn("size-4", className)} aria-hidden="true" />;
}
