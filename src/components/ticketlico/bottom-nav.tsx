"use client";

import { Home, Plus, ReceiptText, Settings, ShieldCheck } from "lucide-react";
import { useAppStore, type View } from "@/lib/store";
import { cn } from "@/lib/utils";

const LEFT: { view: View; label: string; icon: typeof Home }[] = [
  { view: "home", label: "Inicio", icon: Home },
  { view: "receipts", label: "Tickets", icon: ReceiptText },
];

const RIGHT_ITEMS: { view: View; label: string; icon: typeof Home }[] = [
  { view: "warranties", label: "Garantías", icon: ShieldCheck },
  { view: "settings", label: "Ajustes", icon: Settings },
];

function NavItem({
  active,
  label,
  icon: Icon,
  onClick,
}: {
  active: boolean;
  label: string;
  icon: typeof Home;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex h-full w-full flex-col items-center justify-center gap-1 transition-colors active:bg-muted/60",
        active ? "text-primary" : "text-muted-foreground"
      )}
    >
      <Icon className={cn("size-5", active && "stroke-[2.5]")} />
      <span className={cn("text-[10px] font-medium", active && "font-semibold")}>
        {label}
      </span>
    </button>
  );
}

export function BottomNav() {
  const view = useAppStore((s) => s.view);
  const setView = useAppStore((s) => s.setView);
  const openScan = useAppStore((s) => s.openScan);

  return (
    <nav
      aria-label="Navegación principal"
      className="fixed inset-x-0 bottom-0 z-40 mx-auto w-full max-w-lg"
    >
      <div className="border-t bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/85">
        <div className="grid h-16 grid-cols-5 items-end safe-bottom">
          {LEFT.map((it) => (
            <NavItem
              key={it.view}
              active={view === it.view}
              label={it.label}
              icon={it.icon}
              onClick={() => setView(it.view)}
            />
          ))}

          <div className="flex justify-center">
            <button
              type="button"
              onClick={openScan}
              aria-label="Escanear ticket"
              className="-mt-7 flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-emerald-600/35 ring-4 ring-background transition-transform active:scale-95"
            >
              <Plus className="size-7" strokeWidth={2.5} />
            </button>
          </div>

          {RIGHT_ITEMS.map((it) => (
            <NavItem
              key={it.view}
              active={view === it.view}
              label={it.label}
              icon={it.icon}
              onClick={() => setView(it.view)}
            />
          ))}
        </div>
      </div>
    </nav>
  );
}
