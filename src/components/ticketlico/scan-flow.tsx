"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Camera,
  FileText,
  Images,
  Lightbulb,
  Loader2,
  Plus,
  RefreshCcw,
  ScanLine,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useAppStore } from "@/lib/store";
import {
  CATEGORIES,
  WARRANTY_OPTIONS,
  type Category,
  type DraftItem,
  type ReceiptDraft,
  type ScanResult,
} from "@/lib/types";
import {
  fileToDataUrl,
  isPdfFile,
  prepareOriginal,
  prepareThumb,
} from "@/lib/image-utils";
import { fmtEur } from "@/lib/warranty";
import { cn } from "@/lib/utils";

type Step = "pick" | "processing" | "review";

const PROCESSING_MESSAGES = [
  "Analizando el ticket con IA…",
  "Leyendo los productos…",
  "Extrayendo importes y fechas…",
  "Ajustando los datos finales…",
];

function todayIso(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function draftFromScan(r: ScanResult): ReceiptDraft {
  return {
    merchant: r.merchant,
    date: r.date,
    total: String(r.total),
    currency: r.currency,
    category: ((CATEGORIES as readonly string[]).includes(r.category)
      ? r.category
      : "Otros") as Category,
    note: "",
    items: r.items.map((i) => ({
      name: i.name,
      quantity: String(i.quantity),
      unitPrice: String(i.unitPrice),
      hasWarranty: false,
      warrantyYears: null,
    })),
  };
}

function emptyDraft(): ReceiptDraft {
  return {
    merchant: "",
    date: todayIso(),
    total: "",
    currency: "EUR",
    category: "Otros",
    note: "",
    items: [{ name: "", quantity: "1", unitPrice: "", hasWarranty: false, warrantyYears: null }],
  };
}

function parseNum(s: string): number {
  const n = parseFloat(s.replace(",", "."));
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

export function ScanFlow() {
  const scanOpen = useAppStore((s) => s.scanOpen);
  const closeScan = useAppStore((s) => s.closeScan);
  const openScan = useAppStore((s) => s.openScan);
  const setView = useAppStore((s) => s.setView);
  const upsertReceipt = useAppStore((s) => s.upsertReceipt);

  const [step, setStep] = useState<Step>("pick");
  const [isPdf, setIsPdf] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [scanResult, setScanResult] = useState<ScanResult | null>(null);
  const [draft, setDraft] = useState<ReceiptDraft>(emptyDraft());
  const [saving, setSaving] = useState(false);
  const [msgIndex, setMsgIndex] = useState(0);

  const originalRef = useRef<Blob | null>(null);
  const thumbRef = useRef<Blob | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const pdfRef = useRef<HTMLInputElement>(null);

  // Mensajes rotatorios durante el procesado
  useEffect(() => {
    if (step !== "processing") return;
    setMsgIndex(0);
    const t = setInterval(
      () => setMsgIndex((i) => (i + 1) % PROCESSING_MESSAGES.length),
      2200
    );
    return () => clearInterval(t);
  }, [step]);

  // Atajo: abrir el escáner desde /?action=scan
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("action") === "scan") openScan();
  }, [openScan]);

  function reset() {
    setStep("pick");
    setIsPdf(false);
    setPreviewUrl(null);
    setScanResult(null);
    setDraft(emptyDraft());
    setSaving(false);
    originalRef.current = null;
    thumbRef.current = null;
    abortRef.current?.abort();
    abortRef.current = null;
    if (cameraRef.current) cameraRef.current.value = "";
    if (galleryRef.current) galleryRef.current.value = "";
    if (pdfRef.current) pdfRef.current.value = "";
  }

  function handleClose() {
    abortRef.current?.abort();
    closeScan();
  }

  // Al cerrarse el overlay, reiniciamos el flujo
  useEffect(() => {
    if (!scanOpen) reset();
  }, [scanOpen]);

  async function handleFile(file: File) {
    if (file.size > 25 * 1024 * 1024) {
      toast.error("El archivo es demasiado grande (máx. 25 MB)");
      return;
    }
    try {
      if (isPdfFile(file)) {
        const dataUrl = await fileToDataUrl(file);
        originalRef.current = file;
        thumbRef.current = null;
        setIsPdf(true);
        setPreviewUrl(null);
        setStep("processing");
        await runScan(dataUrl);
      } else {
        const original = await prepareOriginal(file);
        const thumb = await prepareThumb(file);
        const dataUrl = await fileToDataUrl(original);
        originalRef.current = original;
        thumbRef.current = thumb;
        setIsPdf(false);
        setPreviewUrl(dataUrl);
        setStep("processing");
        await runScan(dataUrl);
      }
    } catch (e) {
      console.error(e);
      toast.error("No se pudo procesar el archivo");
      setStep("pick");
    }
  }

  async function runScan(media: string) {
    abortRef.current = new AbortController();
    try {
      const res = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ media }),
        signal: abortRef.current.signal,
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(body.error || "Error al escanear el ticket");
      }
      const result = body as ScanResult;
      setScanResult(result);
      setDraft(draftFromScan(result));
      setStep("review");
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
      toast.error(
        e instanceof Error ? e.message : "Error al escanear el ticket"
      );
      setStep("pick");
    } finally {
      abortRef.current = null;
    }
  }

  function updateDraft(patch: Partial<ReceiptDraft>) {
    setDraft((d) => ({ ...d, ...patch }));
  }

  function updateItem(idx: number, patch: Partial<DraftItem>) {
    setDraft((d) => ({
      ...d,
      items: d.items.map((it, i) => (i === idx ? { ...it, ...patch } : it)),
    }));
  }

  function removeItem(idx: number) {
    setDraft((d) => ({ ...d, items: d.items.filter((_, i) => i !== idx) }));
  }

  function addItem() {
    setDraft((d) => ({
      ...d,
      items: [
        ...d.items,
        { name: "", quantity: "1", unitPrice: "", hasWarranty: false, warrantyYears: null },
      ],
    }));
  }

  function itemsSum(): number {
    return draft.items.reduce((s, it) => s + parseNum(it.quantity) * parseNum(it.unitPrice), 0);
  }

  async function saveReceipt() {
    const merchant = draft.merchant.trim();
    if (!merchant) {
      toast.error("Indica el nombre del comercio");
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.date)) {
      toast.error("Indica una fecha válida");
      return;
    }
    if (!originalRef.current) {
      toast.error("No hay imagen o PDF del ticket");
      return;
    }

    const items = draft.items
      .filter((it) => it.name.trim())
      .map((it) => ({
        name: it.name.trim(),
        quantity: Math.max(1, Math.round(parseNum(it.quantity) || 1)),
        unitPrice: Math.round(parseNum(it.unitPrice) * 100) / 100,
        hasWarranty: it.hasWarranty,
        warrantyYears: it.hasWarranty ? it.warrantyYears : null,
      }));

    const total =
      draft.total.trim() && parseNum(draft.total) > 0
        ? Math.round(parseNum(draft.total) * 100) / 100
        : Math.round(itemsSum() * 100) / 100;

    setSaving(true);
    try {
      const fd = new FormData();
      fd.append(
        "payload",
        JSON.stringify({
          merchant,
          date: draft.date,
          total,
          currency: draft.currency || "EUR",
          category: draft.category,
          note: draft.note.trim() || null,
          items,
        })
      );
      const isPdfFileFlag = originalRef.current.type === "application/pdf";
      fd.append(
        "image",
        new File([originalRef.current], isPdfFileFlag ? "ticket.pdf" : "ticket.jpg", {
          type: originalRef.current.type,
        })
      );
      if (thumbRef.current && !isPdfFileFlag) {
        fd.append(
          "thumb",
          new File([thumbRef.current], "thumb.jpg", { type: "image/jpeg" })
        );
      }

      const res = await fetch("/api/receipts", { method: "POST", body: fd });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(body.error || "No se pudo guardar el ticket");
      }
      upsertReceipt(body);
      toast.success("Ticket guardado correctamente");
      setView("receipts");
      handleClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo guardar el ticket");
    } finally {
      setSaving(false);
    }
  }

  const pickButtons = [
    {
      label: "Hacer una foto",
      hint: "Abre la cámara trasera",
      icon: Camera,
      primary: true,
      onClick: () => cameraRef.current?.click(),
    },
    {
      label: "Desde la galería",
      hint: "Elige una imagen guardada",
      icon: Images,
      primary: false,
      onClick: () => galleryRef.current?.click(),
    },
    {
      label: "Subir un PDF",
      hint: "Facturas en PDF",
      icon: FileText,
      primary: false,
      onClick: () => pdfRef.current?.click(),
    },
  ];

  return (
    <>
      {/* Inputs ocultos para cámara / galería / PDF */}
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        aria-hidden="true"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleFile(f);
        }}
      />
      <input
        ref={galleryRef}
        type="file"
        accept="image/*"
        className="hidden"
        aria-hidden="true"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleFile(f);
        }}
      />
      <input
        ref={pdfRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        aria-hidden="true"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleFile(f);
        }}
      />

      <AnimatePresence>
        {scanOpen && (
          <motion.div
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 30, stiffness: 300 }}
            className="fixed inset-0 z-50 flex flex-col bg-background mx-auto w-full max-w-lg"
            role="dialog"
            aria-modal="true"
            aria-label="Escanear ticket"
          >
            {/* Cabecera */}
            <header className="flex items-center justify-between border-b px-4 py-3 safe-top">
              <h2 className="text-lg font-bold">
                {step === "pick" && "Escanear ticket"}
                {step === "processing" && "Procesando…"}
                {step === "review" && "Revisar y guardar"}
              </h2>
              <Button
                variant="ghost"
                size="icon"
                onClick={handleClose}
                aria-label="Cerrar escáner"
              >
                <X className="size-5" />
              </Button>
            </header>

            {/* PASO 1: elegir origen */}
            {step === "pick" && (
              <div className="flex flex-1 flex-col justify-center gap-4 px-6 pb-10">
                <div className="mx-auto mb-2 flex size-24 items-center justify-center rounded-3xl bg-primary/10 text-primary">
                  <ScanLine className="size-12" />
                </div>
                <p className="text-center text-muted-foreground">
                  Fotografia el ticket o sube una imagen / PDF. La IA extraerá
                  el comercio, la fecha, los artículos y el total.
                </p>

                <div className="space-y-3">
                  {pickButtons.map((b) => (
                    <button
                      key={b.label}
                      type="button"
                      onClick={b.onClick}
                      className={cn(
                        "flex w-full items-center gap-4 rounded-2xl border-2 p-4 text-left transition-colors active:bg-muted",
                        b.primary
                          ? "border-primary bg-primary/5"
                          : "border-border"
                      )}
                    >
                      <span
                        className={cn(
                          "flex size-12 shrink-0 items-center justify-center rounded-xl",
                          b.primary
                            ? "bg-primary text-primary-foreground"
                            : "bg-muted text-foreground"
                        )}
                      >
                        <b.icon className="size-6" />
                      </span>
                      <span>
                        <span className="block font-semibold">{b.label}</span>
                        <span className="block text-sm text-muted-foreground">
                          {b.hint}
                        </span>
                      </span>
                    </button>
                  ))}
                </div>

                <div className="mt-2 flex items-start gap-3 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
                  <Lightbulb className="mt-0.5 size-5 shrink-0" />
                  <p>
                    Para que la IA lea todos los datos: fotografía el ticket
                    completo, plano y con buena luz, evitando sombras y reflejos.
                  </p>
                </div>
              </div>
            )}

            {/* PASO 2: procesando con IA */}
            {step === "processing" && (
              <div className="flex flex-1 flex-col items-center justify-center gap-8 px-8 pb-10">
                <div className="relative flex size-40 items-center justify-center overflow-hidden rounded-3xl border bg-muted">
                  {previewUrl ? (
                    <img
                      src={previewUrl}
                      alt="Ticket en análisis"
                      className="max-h-full max-w-full object-contain opacity-60"
                    />
                  ) : (
                    <FileText className="size-16 text-muted-foreground" />
                  )}
                  <motion.div
                    className="absolute inset-x-0 h-1 bg-primary shadow-[0_0_12px_2px] shadow-primary/50"
                    animate={{ top: ["8%", "88%", "8%"] }}
                    transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
                  />
                </div>

                <div className="flex items-center gap-3 text-muted-foreground">
                  <Loader2 className="size-5 animate-spin text-primary" />
                  <AnimatePresence mode="wait">
                    <motion.p
                      key={msgIndex}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      className="text-sm font-medium"
                    >
                      {PROCESSING_MESSAGES[msgIndex]}
                    </motion.p>
                  </AnimatePresence>
                </div>

                <Button variant="outline" onClick={() => { reset(); }}>
                  Cancelar
                </Button>
              </div>
            )}

            {/* PASO 3: revisión y guardado */}
            {step === "review" && (
              <>
                <div className="thin-scrollbar flex-1 overflow-y-auto px-4 py-4">
                  {/* Vista previa */}
                  <div className="mb-4 flex items-center gap-3 rounded-2xl border p-3">
                    {previewUrl ? (
                      <img
                        src={previewUrl}
                        alt="Vista previa del ticket"
                        className="size-16 rounded-lg object-cover"
                      />
                    ) : (
                      <span className="flex size-16 items-center justify-center rounded-lg bg-muted">
                        <FileText className="size-7 text-muted-foreground" />
                      </span>
                    )}
                    <div className="flex-1 text-sm">
                      <p className="font-medium">Ticket listo para revisar</p>
                      <p className="text-muted-foreground">
                        {isPdf
                          ? "Documento PDF"
                          : "Imagen guardada en alta calidad"}
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setStep("pick")}
                    >
                      <RefreshCcw className="size-4" /> Cambiar
                    </Button>
                  </div>

                  {/* Datos generales */}
                  <div className="space-y-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="merchant">Comercio</Label>
                      <Input
                        id="merchant"
                        value={draft.merchant}
                        onChange={(e) => updateDraft({ merchant: e.target.value })}
                        placeholder="Ej. MediaMarkt"
                        className="h-12 text-base"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label htmlFor="date">Fecha de compra</Label>
                        <Input
                          id="date"
                          type="date"
                          value={draft.date}
                          onChange={(e) => updateDraft({ date: e.target.value })}
                          className="h-12 text-base"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="total">Total (EUR)</Label>
                        <Input
                          id="total"
                          inputMode="decimal"
                          value={draft.total}
                          onChange={(e) => updateDraft({ total: e.target.value })}
                          placeholder="0,00"
                          className="h-12 text-base"
                        />
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label>Categoría</Label>
                      <Select
                        value={draft.category}
                        onValueChange={(v) => updateDraft({ category: v as Category })}
                      >
                        <SelectTrigger className="h-12 w-full text-base">
                          <SelectValue placeholder="Elige una categoría" />
                        </SelectTrigger>
                        <SelectContent>
                          {CATEGORIES.map((c) => (
                            <SelectItem key={c} value={c}>
                              {c}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="note">Nota</Label>
                      <Textarea
                        id="note"
                        value={draft.note}
                        onChange={(e) => updateDraft({ note: e.target.value })}
                        placeholder="Ej. Garantía de 3 años registrada en tienda"
                        rows={2}
                      />
                    </div>
                  </div>

                  {/* Artículos */}
                  <div className="mt-6 mb-2 flex items-center justify-between">
                    <h3 className="text-sm font-semibold">
                      Artículos ({draft.items.length})
                    </h3>
                    <Button variant="outline" size="sm" onClick={addItem}>
                      <Plus className="size-4" /> Añadir
                    </Button>
                  </div>

                  <div className="space-y-3">
                    {draft.items.map((item, idx) => (
                      <div key={idx} className="rounded-2xl border p-3">
                        <div className="mb-2 flex items-center gap-2">
                          <Input
                            value={item.name}
                            onChange={(e) => updateItem(idx, { name: e.target.value })}
                            placeholder="Nombre del producto"
                            className="h-10 text-sm"
                            aria-label={`Nombre del artículo ${idx + 1}`}
                          />
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-9 shrink-0 text-muted-foreground"
                            onClick={() => removeItem(idx)}
                            aria-label={`Eliminar artículo ${idx + 1}`}
                          >
                            <X className="size-4" />
                          </Button>
                        </div>
                        <div className="flex items-end gap-2">
                          <div className="w-20 space-y-1">
                            <Label className="text-xs text-muted-foreground">Cant.</Label>
                            <Input
                              inputMode="numeric"
                              value={item.quantity}
                              onChange={(e) => updateItem(idx, { quantity: e.target.value })}
                              className="h-10 text-sm"
                            />
                          </div>
                          <div className="flex-1 space-y-1">
                            <Label className="text-xs text-muted-foreground">
                              Precio unit.
                            </Label>
                            <Input
                              inputMode="decimal"
                              value={item.unitPrice}
                              onChange={(e) => updateItem(idx, { unitPrice: e.target.value })}
                              placeholder="0,00"
                              className="h-10 text-sm"
                            />
                          </div>
                          <div className="pb-1 text-sm font-semibold whitespace-nowrap">
                            {fmtEur(parseNum(item.quantity) * parseNum(item.unitPrice))}
                          </div>
                        </div>

                        <div className="mt-3 flex items-center justify-between gap-2 border-t pt-3">
                          <div className="flex items-center gap-2">
                            <Switch
                              checked={item.hasWarranty}
                              onCheckedChange={(checked) =>
                                updateItem(idx, {
                                  hasWarranty: checked,
                                  warrantyYears: checked
                                    ? (item.warrantyYears ?? 2)
                                    : null,
                                })
                              }
                              aria-label={`Garantía de ${item.name || "artículo"}`}
                            />
                            <span className="text-sm font-medium">Garantía</span>
                          </div>
                          {item.hasWarranty && (
                            <ToggleGroup
                              type="single"
                              size="sm"
                              variant="outline"
                              value={item.warrantyYears?.toString() ?? ""}
                              onValueChange={(v) => {
                                if (!v) return;
                                updateItem(idx, { warrantyYears: Number(v) });
                              }}
                              className="gap-1"
                            >
                              {WARRANTY_OPTIONS.map((y) => (
                                <ToggleGroupItem
                                  key={y}
                                  value={y.toString()}
                                  className="h-8 rounded-full px-3 text-xs data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
                                  aria-label={`${y} años`}
                                >
                                  {y}a
                                </ToggleGroupItem>
                              ))}
                            </ToggleGroup>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Barra de guardado */}
                <div className="border-t bg-background/95 p-3 pb-4 safe-bottom">
                  <div className="mb-2 flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">
                      Suma artículos: {fmtEur(itemsSum())}
                    </span>
                    <span className="font-semibold">
                      Total: {fmtEur(parseNum(draft.total) || itemsSum())}
                    </span>
                  </div>
                  <Button
                    className="h-13 w-full text-base font-semibold"
                    size="lg"
                    onClick={saveReceipt}
                    disabled={saving}
                  >
                    {saving && <Loader2 className="size-5 animate-spin" />}
                    {saving ? "Guardando…" : "Guardar ticket"}
                  </Button>
                </div>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
