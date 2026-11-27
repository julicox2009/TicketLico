import { create } from "zustand";
import type { ReceiptData } from "@/lib/types";

export type View = "home" | "receipts" | "warranties" | "settings";

interface AppStore {
  // Navegación
  view: View;
  setView: (v: View) => void;
  detailId: string | null;
  openDetail: (id: string) => void;
  closeDetail: () => void;
  scanOpen: boolean;
  openScan: () => void;
  closeScan: () => void;
  viewerSrc: string | null;
  viewerName: string | null;
  openViewer: (src: string, name: string) => void;
  closeViewer: () => void;

  // Datos
  receipts: ReceiptData[];
  loading: boolean;
  loaded: boolean;
  load: () => Promise<void>;
  upsertReceipt: (r: ReceiptData) => void;
  removeReceipt: (id: string) => void;
}

export const useAppStore = create<AppStore>((set, get) => ({
  view: "home",
  setView: (view) => set({ view }),
  detailId: null,
  openDetail: (detailId) => set({ detailId }),
  closeDetail: () => set({ detailId: null }),
  scanOpen: false,
  openScan: () => set({ scanOpen: true }),
  closeScan: () => set({ scanOpen: false }),
  viewerSrc: null,
  viewerName: null,
  openViewer: (viewerSrc, viewerName) => set({ viewerSrc, viewerName }),
  closeViewer: () => set({ viewerSrc: null, viewerName: null }),

  receipts: [],
  loading: false,
  loaded: false,
  load: async () => {
    if (get().loading) return;
    set({ loading: true });
    try {
      const res = await fetch("/api/receipts", { cache: "no-store" });
      if (!res.ok) throw new Error("Error al cargar los tickets");
      const data = (await res.json()) as ReceiptData[];
      set({ receipts: data, loaded: true });
    } catch (e) {
      console.error(e);
      set({ loaded: true });
    } finally {
      set({ loading: false });
    }
  },
  upsertReceipt: (r) =>
    set((s) => {
      const idx = s.receipts.findIndex((x) => x.id === r.id);
      if (idx === -1) return { receipts: [r, ...s.receipts] };
      const next = [...s.receipts];
      next[idx] = r;
      return { receipts: next };
    }),
  removeReceipt: (id) =>
    set((s) => ({ receipts: s.receipts.filter((r) => r.id !== id) })),
}));
