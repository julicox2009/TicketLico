"use client";

import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useAppStore } from "@/lib/store";
import type { ReceiptData } from "@/lib/types";
import { fmtDateShort, fmtEur } from "@/lib/warranty";
import { ReceiptRow } from "../receipt-row";

function initials(name: string): string {
  return name.trim().charAt(0).toUpperCase() || "?";
}

export function ReceiptsView() {
  const receipts = useAppStore((s) => s.receipts);
  const loading = useAppStore((s) => s.loading);
  const loaded = useAppStore((s) => s.loaded);
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return receipts;
    return receipts.filter(
      (r) =>
        r.merchant.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q) ||
        (r.note ?? "").toLowerCase().includes(q) ||
        fmtDateShort(r.purchaseDate).includes(q) ||
        r.items.some((i) => i.name.toLowerCase().includes(q))
    );
  }, [receipts, query]);

  const groups = useMemo(() => {
    const map = new Map<string, { merchant: string; items: ReceiptData[] }>();
    for (const r of filtered) {
      const existing = map.get(r.merchantKey);
      if (existing) existing.items.push(r);
      else map.set(r.merchantKey, { merchant: r.merchant, items: [r] });
    }
    return [...map.values()].sort(
      (a, b) =>
        new Date(b.items[0].purchaseDate).getTime() -
        new Date(a.items[0].purchaseDate).getTime()
    );
  }, [filtered]);

  return (
    <div className="px-4 py-4">
      <header className="safe-top mb-3">
        <h1 className="mb-3 text-2xl font-bold tracking-tight">Tickets</h1>
        <div className="relative">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por producto, tienda o fecha…"
            className="h-12 rounded-full pl-10 pr-10"
            aria-label="Buscar tickets"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Limpiar búsqueda"
              className="absolute top-1/2 right-3 -translate-y-1/2 rounded-full p-1 text-muted-foreground hover:bg-muted"
            >
              <X className="size-4" />
            </button>
          )}
        </div>
      </header>

      {loading && !loaded ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-24 rounded-2xl" />
          ))}
        </div>
      ) : receipts.length === 0 ? (
        <p className="mt-10 text-center text-sm text-muted-foreground">
          Escanea tu primer ticket con el botón + para empezar.
        </p>
      ) : groups.length === 0 ? (
        <p className="mt-10 text-center text-sm text-muted-foreground">
          Sin resultados para “{query}”.
        </p>
      ) : (
        <div className="space-y-4">
          {groups.map((g) => {
            const spend = g.items.reduce((s, r) => s + r.total, 0);
            return (
              <Card key={g.merchant} className="rounded-2xl">
                <CardContent className="p-4">
                  <div className="mb-3 flex items-center gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-lg font-bold text-primary">
                      {initials(g.merchant)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{g.merchant}</p>
                      <p className="text-xs text-muted-foreground">
                        {g.items.length}{" "}
                        {g.items.length === 1 ? "ticket" : "tickets"} ·{" "}
                        {fmtEur(spend)} acumulado
                      </p>
                    </div>
                  </div>
                  <div className="space-y-2">
                    {g.items.map((r) => (
                      <ReceiptRow key={r.id} receipt={r} />
                    ))}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
