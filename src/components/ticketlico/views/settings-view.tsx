"use client";

import { useTheme } from "next-themes";
import {
  Database,
  Download,
  Info,
  MonitorSmartphone,
  RefreshCcw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { useAppStore } from "@/lib/store";
import { fmtEur } from "@/lib/warranty";

export function SettingsView() {
  const receipts = useAppStore((s) => s.receipts);
  const load = useAppStore((s) => s.load);
  const { theme, setTheme } = useTheme();

  const totalItems = receipts.reduce((s, r) => s + r.items.length, 0);
  const totalSpend = receipts.reduce((s, r) => s + r.total, 0);

  return (
    <div className="px-4 py-4">
      <header className="safe-top mb-4">
        <h1 className="text-2xl font-bold tracking-tight">Ajustes</h1>
      </header>

      <div className="space-y-4">
        {/* Apariencia */}
        <Card className="rounded-2xl">
          <CardContent className="p-4">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold">
              <MonitorSmartphone className="size-4 text-primary" /> Apariencia
            </h2>
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm text-muted-foreground">
                Tema (claro / oscuro)
              </span>
              <Select
                value={theme ?? "system"}
                onValueChange={setTheme}
              >
                <SelectTrigger className="w-36">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="system">Sistema</SelectItem>
                  <SelectItem value="light">Claro</SelectItem>
                  <SelectItem value="dark">Oscuro</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              En modo Sistema, la app cambia automáticamente entre claro y
              oscuro según tu teléfono.
            </p>
          </CardContent>
        </Card>

        {/* Datos */}
        <Card className="rounded-2xl">
          <CardContent className="p-4">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold">
              <Database className="size-4 text-primary" /> Tus datos
            </h2>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-muted p-3">
                <p className="text-xl font-bold">{receipts.length}</p>
                <p className="text-[11px] text-muted-foreground">Tickets</p>
              </div>
              <div className="rounded-xl bg-muted p-3">
                <p className="text-xl font-bold">{totalItems}</p>
                <p className="text-[11px] text-muted-foreground">Artículos</p>
              </div>
              <div className="rounded-xl bg-muted p-3">
                <p className="text-xl font-bold">{fmtEur(totalSpend)}</p>
                <p className="text-[11px] text-muted-foreground">Gasto total</p>
              </div>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              Las imágenes originales se guardan en alta calidad para poder
              reclamar garantías (códigos de barras legibles).
            </p>
            <Button
              variant="outline"
              className="mt-3 w-full"
              onClick={() => load()}
            >
              <RefreshCcw className="size-4" /> Actualizar datos
            </Button>
          </CardContent>
        </Card>

        {/* Instalación PWA */}
        <Card className="rounded-2xl">
          <CardContent className="p-4">
            <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold">
              <Download className="size-4 text-primary" /> Instalar la app
            </h2>
            <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
              <li>Abre esta página en Chrome de tu Android.</li>
              <li>Toca el menú (los tres puntos verticales).</li>
              <li>
                Elige <span className="font-medium">“Instalar aplicación”</span>{" "}
                o “Añadir a pantalla de inicio”.
              </li>
              <li>Ábrela desde el icono como una app nativa, sin barra del navegador.</li>
            </ol>
          </CardContent>
        </Card>

        {/* Acerca de */}
        <Card className="rounded-2xl">
          <CardContent className="p-4">
            <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold">
              <Info className="size-4 text-primary" /> Acerca de
            </h2>
            <p className="text-sm text-muted-foreground">
              TicketLico v1.0 — escanea tickets de compra con OCR por IA,
              organiza las compras por comercio y controla la garantía de cada
              producto.
            </p>
            <Separator className="my-3" />
            <p className="text-xs text-muted-foreground">
              Exclusiva para dispositivos móviles Android. La extracción de
              datos usa un modelo de visión multimodal que devuelve JSON
              estructurado.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
