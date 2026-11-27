"use client";

import { ChevronRight, FileText, ShieldCheck } from "lucide-react";
import { useAppStore } from "@/lib/store";
import type { ReceiptData } from "@/lib/types";
import { fmtDateShort, fmtEur } from "@/lib/warranty";
import { CategoryIcon } from "./category-icon";

export function ReceiptRow({ receipt }: { receipt: ReceiptData }) {
  const openDetail = useAppStore((s) => s.openDetail);
  const hasWarranty = receipt.items.some((i) => i.hasWarranty);

  return (
    <button
      type="button"
      onClick={() => openDetail(receipt.id)}
      className="flex w-full items-center gap-3 rounded-2xl border bg-card p-3 text-left transition-colors active:bg-muted"
      aria-label={`Abrir ticket de ${receipt.merchant}`}
    >
      {receipt.thumbPath ? (
        <img
          src={`/api/files/${receipt.thumbPath}`}
          alt={`Miniatura del ticket de ${receipt.merchant}`}
          className="size-12 shrink-0 rounded-lg object-cover"
        />
      ) : (
        <span className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-muted">
          <FileText className="size-5 text-muted-foreground" />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">
          {receipt.merchant}
        </span>
        <span className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
          <CategoryIcon category={receipt.category} className="size-3" />
          {receipt.category} · {fmtDateShort(receipt.purchaseDate)}
        </span>
      </span>
      <span className="shrink-0 text-right">
        <span className="block text-sm font-bold">
          {fmtEur(receipt.total, receipt.currency)}
        </span>
        {hasWarranty && (
          <span className="mt-0.5 inline-flex items-center gap-0.5 text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
            <ShieldCheck className="size-3" /> Garantía
          </span>
        )}
      </span>
      <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
    </button>
  );
}
