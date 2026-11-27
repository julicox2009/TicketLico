"use client";

import { useMemo, useState } from "react";
import { ShieldCheck, ShieldOff, ShieldAlert } from "lucide-react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAppStore } from "@/lib/store";
import { fmtDateShort, warrantyInfo } from "@/lib/warranty";
import { WarrantyChip } from "../receipt-detail";

interface WarrantyEntry {
  itemId: string;
  receiptId: string;
  itemName: string;
  merchant: string;
  purchaseDate: string;
  unitPrice: number;
  currency: string;
  daysLeft: number;
}

export function WarrantiesView() {
  const receipts = useAppStore((s) => s.receipts);
  const openDetail = useAppStore((s) => s.openDetail);
  const [tab, setTab] = useState("activas");

  const all = useMemo<WarrantyEntry[]>(() => {
    return receipts.flatMap((r) =>
      r.items
        .filter((i) => i.hasWarranty)
        .map((i) => ({
          itemId: i.id,
          receiptId: r.id,
          itemName: i.name,
          merchant: r.merchant,
          purchaseDate: r.purchaseDate,
          unitPrice: i.unitPrice,
          currency: r.currency,
          daysLeft: warrantyInfo(r.purchaseDate, i.warrantyExpiry).daysLeft,
        }))
    );
  }, [receipts]);

  const activas = useMemo(
    () =>
      all
        .filter((w) => w.daysLeft >= 0)
        .sort((a, b) => a.daysLeft - b.daysLeft),
    [all]
  );
  const pronto = useMemo(
    () => activas.filter((w) => w.daysLeft <= 60),
    [activas]
  );
  const vencidas = useMemo(
    () =>
      all
        .filter((w) => w.daysLeft < 0)
        .sort((a, b) => b.daysLeft - a.daysLeft),
    [all]
  );

  const list =
    tab === "activas" ? activas : tab === "pronto" ? pronto : vencidas;

  return (
    <div className="px-4 py-4">
      <header className="safe-top mb-3">
        <h1 className="text-2xl font-bold tracking-tight">Garantías</h1>
        <p className="text-sm text-muted-foreground">
          {activas.length} activas ·{" "}
          {pronto.length > 0
            ? `la próxima vence en ${pronto[0].daysLeft} ${
                pronto[0].daysLeft === 1 ? "día" : "días"
              }`
            : "sin vencimientos cercanos"}
        </p>
      </header>

      <Tabs value={tab} onValueChange={setTab} className="mb-4">
        <TabsList className="grid h-12 w-full grid-cols-3 rounded-full p-1">
          <TabsTrigger value="activas" className="rounded-full text-xs">
            Activas ({activas.length})
          </TabsTrigger>
          <TabsTrigger value="pronto" className="rounded-full text-xs">
            Pronto ({pronto.length})
          </TabsTrigger>
          <TabsTrigger value="vencidas" className="rounded-full text-xs">
            Vencidas ({vencidas.length})
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {all.length === 0 ? (
        <div className="mt-10 flex flex-col items-center gap-3 text-center">
          <ShieldOff className="size-12 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">
            Activa la garantía en cualquier artículo de un ticket para verla
            aquí.
          </p>
        </div>
      ) : list.length === 0 ? (
        <p className="mt-10 text-center text-sm text-muted-foreground">
          {tab === "activas" && "No hay garantías activas."}
          {tab === "pronto" &&
            "Ninguna garantía vence en los próximos 60 días. Buenas noticias."}
          {tab === "vencidas" && "No tienes garantías vencidas."}
        </p>
      ) : (
        <div className="space-y-2">
          {list.map((w) => {
            const receipt = receipts.find((r) => r.id === w.receiptId);
            const item = receipt?.items.find((i) => i.id === w.itemId);
            return (
              <button
                key={w.itemId}
                type="button"
                onClick={() => openDetail(w.receiptId)}
                className="flex w-full items-center justify-between gap-3 rounded-2xl border bg-card p-3 text-left active:bg-muted"
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">
                    {w.itemName}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {w.merchant} · {fmtDateShort(w.purchaseDate)}
                  </span>
                </span>
                {item && (
                  <WarrantyChip
                    purchaseDate={receipt.purchaseDate}
                    expiry={item.warrantyExpiry}
                  />
                )}
              </button>
            );
          })}
        </div>
      )}

      {tab === "activas" && activas.length > 0 && (
        <p className="mt-4 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
          <ShieldAlert className="size-3.5" />
          Ordenadas por vencimiento: las más urgentes primero.
        </p>
      )}
      {tab === "activas" && activas.length === 0 && all.length > 0 && (
        <p className="mt-4 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
          <ShieldCheck className="size-3.5" />
          Toca una garantía vencida para ver su ticket.
        </p>
      )}
    </div>
  );
}
