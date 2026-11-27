import { addYears, differenceInCalendarDays, format } from "date-fns";
import { es } from "date-fns/locale";

export type WarrantyLevel = "ok" | "warn" | "expired" | "none";

export interface WarrantyInfo {
  level: WarrantyLevel;
  label: string;
  daysLeft: number;
  progress: number; // 0-1, fracción de garantía consumida
}

export function computeExpiry(purchaseDate: Date | string, years: number): Date {
  return addYears(new Date(purchaseDate), years);
}

export function expiryIso(purchaseDate: string, years: number): string {
  return computeExpiry(purchaseDate, years).toISOString();
}

/**
 * Calcula el estado de la garantía a partir de la fecha de fin.
 * totalDays opcional (fecha compra + años) para la barra de progreso.
 */
export function warrantyInfo(
  purchaseDate: string,
  warrantyExpiry: string | null
): WarrantyInfo {
  if (!warrantyExpiry) {
    return { level: "none", label: "Sin garantía", daysLeft: 0, progress: 0 };
  }
  const now = new Date();
  const end = new Date(warrantyExpiry);
  const start = new Date(purchaseDate);
  const daysLeft = differenceInCalendarDays(end, now);
  const totalDays = Math.max(
    1,
    differenceInCalendarDays(end, start)
  );
  const elapsed = totalDays - daysLeft;
  const progress = Math.min(1, Math.max(0, elapsed / totalDays));

  if (daysLeft < 0) {
    const overdue = Math.abs(daysLeft);
    const label =
      overdue < 45
        ? `Vencida hace ${overdue} ${overdue === 1 ? "día" : "días"}`
        : `Vencida hace ${Math.round(overdue / 30)} ${
            Math.round(overdue / 30) === 1 ? "mes" : "meses"
          }`;
    return { level: "expired", label, daysLeft, progress: 1 };
  }

  if (daysLeft < 45) {
    return {
      level: "warn",
      label: `Quedan ${daysLeft} ${daysLeft === 1 ? "día" : "días"}`,
      daysLeft,
      progress,
    };
  }

  const monthsLeft = Math.round(daysLeft / 30);
  if (monthsLeft < 24) {
    return {
      level: "ok",
      label: `Quedan ${monthsLeft} ${monthsLeft === 1 ? "mes" : "meses"}`,
      daysLeft,
      progress,
    };
  }

  const yearsLeft = Math.round(monthsLeft / 12);
  return {
    level: "ok",
    label: `Quedan ${yearsLeft} ${yearsLeft === 1 ? "año" : "años"}`,
    daysLeft,
    progress,
  };
}

export function fmtEur(n: number, currency = "EUR"): string {
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency,
  }).format(n);
}

export function fmtDate(iso: string): string {
  try {
    return format(new Date(iso), "d 'de' MMMM 'de' yyyy", { locale: es });
  } catch {
    return iso;
  }
}

export function fmtDateShort(iso: string): string {
  try {
    return format(new Date(iso), "dd/MM/yyyy");
  } catch {
    return iso;
  }
}

/** Normaliza el nombre del comercio para agrupar (minúsculas, sin acentos) */
export function merchantKey(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ");
}
