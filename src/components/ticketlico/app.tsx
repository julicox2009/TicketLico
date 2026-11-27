"use client";

import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ThemeProvider } from "next-themes";
import { useAppStore } from "@/lib/store";
import { MobileGuard } from "./mobile-guard";
import { PwaRegister } from "./pwa-register";
import { BottomNav } from "./bottom-nav";
import { ScanFlow } from "./scan-flow";
import { ReceiptDetail } from "./receipt-detail";
import { ImageViewer } from "./image-viewer";
import { HomeView } from "./views/home-view";
import { ReceiptsView } from "./views/receipts-view";
import { WarrantiesView } from "./views/warranties-view";
import { SettingsView } from "./views/settings-view";

export function TicketLicoApp() {
  const view = useAppStore((s) => s.view);
  const load = useAppStore((s) => s.load);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      <PwaRegister />
      <MobileGuard>
        <div className="mx-auto flex min-h-dvh w-full max-w-lg flex-col bg-background">
          <main className="flex-1 pb-28">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={view}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.15, ease: "easeOut" }}
              >
                {view === "home" && <HomeView />}
                {view === "receipts" && <ReceiptsView />}
                {view === "warranties" && <WarrantiesView />}
                {view === "settings" && <SettingsView />}
              </motion.div>
            </AnimatePresence>
          </main>

          <BottomNav />
          <ScanFlow />
          <ReceiptDetail />
          <ImageViewer />
        </div>
      </MobileGuard>
    </ThemeProvider>
  );
}
