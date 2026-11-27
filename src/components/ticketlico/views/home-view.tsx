"use client";

import { useMemo } from "react";
import {
  Camera,
  Clock3,
  FileText,
  ReceiptText,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useAppStore } from "@/lib/store";
import { fmtEur, warrantyInfo } from "@/lib/warranty";
import { WarrantyChip } from "../receipt-detail";
import { ReceiptRow } from "../receipt-row";

export function HomeView() {
  const receipts = useAppStore((s) => s.receipts);
  const loading = useAppStore((s) => s.loading);
  const loaded = useAppStore((s) => s.loaded);
  const openScan = useAppStore((s) => s.openScan);
  const setView = useAppStore((s) => s.setView);
  const openDetail = useAppStore((s) => s.openDetail);

  const { totalSpend, activeCount, soon } = useMemo(() => {
    const totalSpend = receipts.reduce((s, r) => s + r.total, 0);
    const withWarranty = receipts.flatMap((r) =>
      r.items
        .filter((i) => i.hasWarranty)
        .map((i) => ({
          receiptId: r.id,
          receipt: r,
          item: i,
          info: warrantyInfo(r.purchaseDate, i.warrantyExpiry),
        }))
    );
    const active = withWarranty.filter((w) => w.info.daysLeft >= 0);
    const soon = active
      .filter((w) => w.info.daysLeft <= 60)
      .sort((a, b) => a.info.daysLeft - b.info.daysLeft)
      .slice(0, 3);
    return { totalSpend, activeCount: active.length, soon };
  }, [receipts]);

  const recent = receipts.slice(0, 4);

  return (
    <div className="px-4 py-4">
      <header className="mb-5 flex items-center justify-between safe-top">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">TicketLico</h1>
          <p className="text-sm text-muted-foreground">
            Tus tickets y garantías, siempre a mano
          </p>
        </div>
        <Button onClick={openScan} className="h-10">
          <Camera className="size-4" /> Escanear
        </Button>
      </header>

      {loading && !loaded ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-24 rounded-2xl" />
            ))}
          </div>
          <Skeleton className="h-32 rounded-2xl" />
          <Skeleton className="h-48 rounded-2xl" />
        </div>
      ) : receipts.length === 0 ? (
        <Card className="rounded-3xl border-dashed">
          <CardContent className="flex flex-col items-center gap-4 p-8 text-center">
            <span className="flex size-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <ReceiptText className="size-8" />
            </span>
            <div>
              <h2 className="text-lg font-semibold">Aún no tienes tickets</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Escanea tu primer ticket de compra y la IA extraerá los datos
                por ti. Después podrás activar garantías y avisos.
              </p>
            </div>
            <Button size="lg" className="h-12" onClick={openScan}>
              <Camera className="size-5" /> Escanear mi primer ticket
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {/* Estadísticas */}
          <div className="grid grid-cols-2 gap-3">
            <Card className="rounded-2xl">
              <CardContent className="p-4">
                <ReceiptText className="size-5 text-primary" />
                <p className="mt-2 text-2xl font-bold">{receipts.length}</p>
                <p className="text-xs text-muted-foreground">Tickets guardados</p>
              </CardContent>
            </Card>
            <Card className="rounded-2xl">
              <CardContent className="p-4">
                <Wallet className="size-5 text-primary" />
                <p className="mt-2 text-2xl font-bold">{fmtEur(totalSpend)}</p>
                <p className="text-xs text-muted-foreground">Gasto acumulado</p>
              </CardContent>
            </Card>
            <Card className="rounded-2xl">
              <CardContent className="p-4">
                <ShieldCheck className="size-5 text-emerald-600" />
                <p className="mt-2 text-2xl font-bold">{activeCount}</p>
                <p className="text-xs text-muted-foreground">Garantías activas</p>
              </CardContent>
            </Card>
            <Card className="rounded-2xl">
              <CardContent className="p-4">
                <Clock3
                  className={`size-5 ${soon.length > 0 ? "text-amber-500" : "text-muted-foreground"}`}
                />
                <p className="mt-2 text-2xl font-bold">{soon.length}</p>
                <p className="text-xs text-muted-foreground">Vencen en 60 días</p>
              </CardContent>
            </Card>
          </div>

          {/* Garantías que vencen pronto */}
          {soon.length > 0 && (
            <section>
              <h2 className="mb-2 text-sm font-semibold text-foreground">
                Garantías que vencen pronto
              </h2>
              <div className="space-y-2">
                {soon.map((w) => (
                  <button
                    key={w.item.id}
                    type="button"
                    onClick={() => openDetail(w.receiptId)}
                    className="flex w-full items-center justify-between gap-3 rounded-2xl border bg-card p-3 text-left active:bg-muted"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">
                        {w.item.name}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {w.receipt.merchant} · {fmtEur(w.item.unitPrice, w.receipt.currency)}
                      </span>
                    </span>
                    <WarrantyChip
                      purchaseDate={w.receipt.purchaseDate}
                      expiry={w.item.warrantyExpiry}
                    />
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Últimos tickets */}
          <section>
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-sm font-semibold">Últimos tickets</h2>
              <Button
                variant="ghost"
                size="sm"
                className="text-primary"
                onClick={() => setView("receipts")}
              >
                Ver todos
              </Button>
            </div>
            <div className="space-y-2">
              {recent.map((r) => (
                <ReceiptRow key={r.id} receipt={r} />
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
