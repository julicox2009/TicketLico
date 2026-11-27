"use client";

import { useMemo, useState } from "react";
import {
  CalendarDays,
  FileText,
  Image as ImageIcon,
  Pencil,
  Share2,
  Trash2,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useAppStore } from "@/lib/store";
import { WARRANTY_OPTIONS, type ReceiptData } from "@/lib/types";
import { fmtDate, fmtDateShort, fmtEur, warrantyInfo } from "@/lib/warranty";
import { CategoryIcon } from "./category-icon";
import { cn } from "@/lib/utils";

const CHIP_STYLES: Record<string, string> = {
  ok: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  warn: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
  expired: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300",
};

function WarrantyChip({
  purchaseDate,
  expiry,
  className,
}: {
  purchaseDate: string;
  expiry: string | null;
  className?: string;
}) {
  const info = warrantyInfo(purchaseDate, expiry);
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap",
        CHIP_STYLES[info.level],
        className
      )}
    >
      {info.label}
    </span>
  );
}

export { WarrantyChip };

export function ReceiptDetail() {
  const detailId = useAppStore((s) => s.detailId);
  const closeDetail = useAppStore((s) => s.closeDetail);
  const receipts = useAppStore((s) => s.receipts);
  const upsertReceipt = useAppStore((s) => s.upsertReceipt);
  const removeReceipt = useAppStore((s) => s.removeReceipt);
  const openViewer = useAppStore((s) => s.openViewer);

  const receipt = useMemo(
    () => receipts.find((r) => r.id === detailId) ?? null,
    [receipts, detailId]
  );

  const [editingNote, setEditingNote] = useState(false);
  const [noteDraft, setNoteDraft] = useState("");
  const [savingIds, setSavingIds] = useState<Set<string>>(new Set());

  const open = !!receipt;

  const isPdf = receipt ? receipt.imagePath.endsWith(".pdf") : false;

  async function updateItem(
    r: ReceiptData,
    itemId: string,
    patch: { hasWarranty?: boolean; warrantyYears?: number | null }
  ) {
    setSavingIds((prev) => new Set(prev).add(itemId));
    try {
      const res = await fetch(`/api/receipts/${r.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: [{ id: itemId, ...patch }],
        }),
      });
      if (!res.ok) throw new Error();
      const updated = await res.json();
      upsertReceipt(updated);
    } catch {
      toast.error("No se pudo actualizar la garantía");
    } finally {
      setSavingIds((prev) => {
        const next = new Set(prev);
        next.delete(itemId);
        return next;
      });
    }
  }

  async function saveNote(r: ReceiptData) {
    try {
      const res = await fetch(`/api/receipts/${r.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note: noteDraft }),
      });
      if (!res.ok) throw new Error();
      const updated = await res.json();
      upsertReceipt(updated);
      setEditingNote(false);
      toast.success("Nota guardada");
    } catch {
      toast.error("No se pudo guardar la nota");
    }
  }

  async function shareReceipt(r: ReceiptData) {
    const lines = r.items
      .map((i) => `- ${i.quantity} x ${i.name} (${fmtEur(i.unitPrice, r.currency)})`)
      .join("\n");
    const summary = `Ticket de ${r.merchant}\nFecha: ${fmtDateShort(
      r.purchaseDate
    )}\nTotal: ${fmtEur(r.total, r.currency)}\n\nArtículos:\n${lines}`;

    try {
      const res = await fetch(`/api/files/${r.imagePath}`);
      const blob = await res.blob();
      const ext = r.imagePath.split(".").pop() ?? "jpg";
      const fileName = `ticket-${r.merchant
        .toLowerCase()
        .replace(/\s+/g, "-")}-${fmtDateShort(r.purchaseDate).replaceAll(
        "/",
        "-"
      )}.${ext}`;
      const file = new File([blob], fileName, {
        type: blob.type || "application/octet-stream",
      });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          text: summary,
          title: `Ticket de ${r.merchant}`,
        });
        return;
      }
      if (navigator.share) {
        await navigator.share({ title: `Ticket de ${r.merchant}`, text: summary });
        return;
      }
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
    }
    // Respaldo: abrir WhatsApp con el resumen
    window.open(`https://wa.me/?text=${encodeURIComponent(summary)}`, "_blank");
  }

  async function deleteReceipt(r: ReceiptData) {
    try {
      const res = await fetch(`/api/receipts/${r.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      removeReceipt(r.id);
      closeDetail();
      toast.success("Ticket eliminado");
    } catch {
      toast.error("No se pudo eliminar el ticket");
    }
  }

  return (
    <Sheet open={open} onOpenChange={(o) => !o && closeDetail()}>
      <SheetContent
        side="bottom"
        className="mx-auto h-[96dvh] w-full max-w-lg gap-0 rounded-t-3xl p-0"
      >
        {receipt ? (
          <>
            <SheetHeader className="border-b px-4 pb-3 pr-12">
              <SheetTitle className="flex items-center gap-2 text-xl">
                {receipt.merchant}
                <Badge variant="secondary" className="gap-1 font-normal">
                  <CategoryIcon category={receipt.category} />
                  {receipt.category}
                </Badge>
              </SheetTitle>
              <SheetDescription>
                Compra del {fmtDate(receipt.purchaseDate)}
              </SheetDescription>
            </SheetHeader>

            <div className="thin-scrollbar flex-1 overflow-y-auto px-4 py-4">
              {/* Imagen / PDF original */}
              <button
                type="button"
                onClick={() =>
                  isPdf
                    ? window.open(`/api/files/${receipt.imagePath}`, "_blank")
                    : openViewer(
                        `/api/files/${receipt.imagePath}`,
                        receipt.merchant
                      )
                }
                className="relative mb-4 block w-full overflow-hidden rounded-2xl border bg-muted"
                aria-label={
                  isPdf
                    ? "Abrir PDF del ticket"
                    : "Ampliar imagen del ticket original"
                }
              >
                {receipt.thumbPath ? (
                  <img
                    src={`/api/files/${receipt.thumbPath}`}
                    alt={`Miniatura del ticket de ${receipt.merchant}`}
                    className="h-44 w-full object-cover"
                  />
                ) : (
                  <span className="flex h-44 flex-col items-center justify-center gap-2 text-muted-foreground">
                    {isPdf ? (
                      <FileText className="size-10" />
                    ) : (
                      <ImageIcon className="size-10" />
                    )}
                    <span className="text-sm font-medium">
                      {isPdf ? "Abrir PDF del ticket" : "Ver ticket original"}
                    </span>
                  </span>
                )}
                {!isPdf && receipt.thumbPath && (
                  <span className="absolute right-3 bottom-3 inline-flex items-center gap-1 rounded-full bg-black/60 px-3 py-1 text-xs font-medium text-white">
                    <ImageIcon className="size-3.5" /> Ampliar con zoom
                  </span>
                )}
              </button>

              {/* Datos principales */}
              <div className="mb-4 grid grid-cols-2 gap-3">
                <div className="rounded-2xl border p-3">
                  <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <CalendarDays className="size-3.5" /> Fecha
                  </p>
                  <p className="mt-1 text-sm font-semibold">
                    {fmtDateShort(receipt.purchaseDate)}
                  </p>
                </div>
                <div className="rounded-2xl border p-3">
                  <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Wallet className="size-3.5" /> Total
                  </p>
                  <p className="mt-1 text-sm font-semibold">
                    {fmtEur(receipt.total, receipt.currency)}
                  </p>
                </div>
              </div>

              {/* Nota editable */}
              <div className="mb-4 rounded-2xl border p-3">
                <div className="mb-1 flex items-center justify-between">
                  <Label className="text-xs text-muted-foreground">
                    Nota (ej. garantía ampliada, caja registradora…)
                  </Label>
                  {!editingNote && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2"
                      onClick={() => {
                        setNoteDraft(receipt.note ?? "");
                        setEditingNote(true);
                      }}
                    >
                      <Pencil className="size-3.5" /> Editar
                    </Button>
                  )}
                </div>
                {editingNote ? (
                  <div className="space-y-2">
                    <Textarea
                      value={noteDraft}
                      onChange={(e) => setNoteDraft(e.target.value)}
                      placeholder="Ej. Garantía de 3 años registrada en tienda"
                      rows={2}
                    />
                    <div className="flex justify-end gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setEditingNote(false)}
                      >
                        Cancelar
                      </Button>
                      <Button size="sm" onClick={() => saveNote(receipt)}>
                        Guardar nota
                      </Button>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm">
                    {receipt.note || (
                      <span className="text-muted-foreground">
                        Sin nota añadida
                      </span>
                    )}
                  </p>
                )}
              </div>

              <Separator className="mb-4" />

              {/* Artículos */}
              <h3 className="mb-2 text-sm font-semibold">
                Artículos ({receipt.items.length})
              </h3>
              <div className="space-y-3">
                {receipt.items.map((item) => {
                  const saving = savingIds.has(item.id);
                  return (
                    <div key={item.id} className="rounded-2xl border p-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">
                            {item.name}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {item.quantity} × {fmtEur(item.unitPrice, receipt.currency)}
                          </p>
                        </div>
                        <p className="text-sm font-semibold whitespace-nowrap">
                          {fmtEur(item.quantity * item.unitPrice, receipt.currency)}
                        </p>
                      </div>

                      <div className="mt-3 flex items-center justify-between gap-2 border-t pt-3">
                        <div className="flex items-center gap-2">
                          <Switch
                            checked={item.hasWarranty}
                            disabled={saving}
                            onCheckedChange={(checked) => {
                              updateItem(receipt, item.id, {
                                hasWarranty: checked,
                                ...(checked && !item.warrantyYears
                                  ? { warrantyYears: 2 }
                                  : {}),
                              });
                            }}
                            aria-label={`Garantía de ${item.name}`}
                          />
                          <span className="text-sm font-medium">Garantía</span>
                          {item.hasWarranty && (
                            <WarrantyChip
                              purchaseDate={receipt.purchaseDate}
                              expiry={item.warrantyExpiry}
                            />
                          )}
                        </div>
                        {item.hasWarranty && (
                          <ToggleGroup
                            type="single"
                            size="sm"
                            variant="outline"
                            value={item.warrantyYears?.toString() ?? ""}
                            onValueChange={(v) => {
                              if (!v) return;
                              updateItem(receipt, item.id, {
                                warrantyYears: Number(v),
                              });
                            }}
                            className="gap-1"
                          >
                            {WARRANTY_OPTIONS.map((y) => (
                              <ToggleGroupItem
                                key={y}
                                value={y.toString()}
                                className="h-8 rounded-full px-3 text-xs data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
                                aria-label={`${y} años de garantía`}
                              >
                                {y}a
                              </ToggleGroupItem>
                            ))}
                          </ToggleGroup>
                        )}
                      </div>
                    </div>
                  );
                })}
                {receipt.items.length === 0 && (
                  <p className="text-sm text-muted-foreground">
                    No se detectaron artículos en este ticket.
                  </p>
                )}
              </div>
            </div>

            {/* Acciones */}
            <div className="border-t bg-background/95 p-3 pb-4 safe-bottom">
              <div className="grid grid-cols-3 gap-2">
                <Button
                  variant="outline"
                  onClick={() => shareReceipt(receipt)}
                  className="h-12 flex-col gap-0.5 text-xs"
                >
                  <Share2 className="size-4" />
                  Compartir
                </Button>
                <Button
                  variant="outline"
                  onClick={() =>
                    openViewer(`/api/files/${receipt.imagePath}`, receipt.merchant)
                  }
                  className="h-12 flex-col gap-0.5 text-xs"
                >
                  <ImageIcon className="size-4" />
                  Ver original
                </Button>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button
                      variant="outline"
                      className="h-12 flex-col gap-0.5 text-xs text-destructive hover:text-destructive"
                    >
                      <Trash2 className="size-4" />
                      Eliminar
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent className="max-w-sm">
                    <AlertDialogHeader>
                      <AlertDialogTitle>¿Eliminar este ticket?</AlertDialogTitle>
                      <AlertDialogDescription>
                        Se borrará el ticket de {receipt.merchant} junto con su
                        imagen original. Esta acción no se puede deshacer.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancelar</AlertDialogCancel>
                      <AlertDialogAction
                        className="bg-destructive text-white hover:bg-destructive/90"
                        onClick={() => deleteReceipt(receipt)}
                      >
                        Eliminar
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </div>
          </>
        ) : (
          <div className="space-y-4 p-6">
            <Skeleton className="h-8 w-48" />
            <Skeleton className="h-44 w-full rounded-2xl" />
            <Skeleton className="h-24 w-full rounded-2xl" />
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
