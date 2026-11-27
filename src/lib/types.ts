export const CATEGORIES = [
  "Electrónica",
  "Hogar",
  "Ropa",
  "Supermercado",
  "Bricolaje",
  "Restauración",
  "Droguería",
  "Otros",
] as const;

export type Category = (typeof CATEGORIES)[number];

export const WARRANTY_OPTIONS = [1, 2, 3, 5] as const;

// Artículo tal y como se guarda / envía al backend
export interface ItemPayload {
  name: string;
  quantity: number;
  unitPrice: number;
  hasWarranty: boolean;
  warrantyYears: number | null;
}

// Artículo tal y como llega del backend
export interface ItemData extends ItemPayload {
  id: string;
  warrantyExpiry: string | null;
}

export interface ReceiptData {
  id: string;
  merchant: string;
  merchantKey: string;
  purchaseDate: string; // ISO
  total: number;
  currency: string;
  category: string;
  note: string | null;
  imagePath: string;
  thumbPath: string;
  createdAt: string;
  items: ItemData[];
}

// Resultado del OCR por IA
export interface ScanResult {
  merchant: string;
  date: string; // YYYY-MM-DD
  total: number;
  currency: string;
  category: string;
  items: { name: string; quantity: number; unitPrice: number }[];
}

// Borrador editable durante la revisión (campos numéricos como string
// para permitir la edición natural en inputs móviles)
export interface DraftItem {
  name: string;
  quantity: string;
  unitPrice: string;
  hasWarranty: boolean;
  warrantyYears: number | null;
}

export interface ReceiptDraft {
  merchant: string;
  date: string; // YYYY-MM-DD
  total: string;
  currency: string;
  category: Category;
  note: string;
  items: DraftItem[];
}
