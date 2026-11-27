"use client";

import { useEffect, useState } from "react";
import { Download, Maximize, ZoomIn, ZoomOut, X } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useAppStore } from "@/lib/store";

function ViewerContent({ src, name }: { src: string; name: string | null }) {
  const [scale, setScale] = useState(1);
  return (
    <>
      <div
        className="thin-scrollbar absolute inset-0 flex items-center justify-center overflow-auto"
        onDoubleClick={() => setScale((s) => (s === 1 ? 2.5 : 1))}
      >
        <img
          src={src}
          alt={name ? `Ticket de ${name}` : "Ticket original"}
          className="min-w-full origin-center"
          style={{ width: `${scale * 100}%` }}
          draggable={false}
        />
      </div>

      <div className="absolute inset-x-0 top-0 flex items-center justify-between p-3 safe-top">
        <Button
          variant="secondary"
          size="icon"
          aria-label="Cerrar visor"
          onClick={close}
          className="rounded-full bg-black/50 text-white hover:bg-black/70"
        >
          <X className="size-5" />
        </Button>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="icon"
            aria-label="Reducir zoom"
            disabled={scale <= 1}
            onClick={() => setScale((s) => Math.max(1, s - 0.75))}
            className="rounded-full bg-black/50 text-white hover:bg-black/70"
          >
            <ZoomOut className="size-5" />
          </Button>
          <Button
            variant="secondary"
            size="icon"
            aria-label="Ampliar zoom"
            disabled={scale >= 5}
            onClick={() => setScale((s) => Math.min(5, s + 0.75))}
            className="rounded-full bg-black/50 text-white hover:bg-black/70"
          >
            <ZoomIn className="size-5" />
          </Button>
          <Button
            variant="secondary"
            size="icon"
            aria-label="Restablecer zoom"
            onClick={() => setScale(1)}
            className="rounded-full bg-black/50 text-white hover:bg-black/70"
          >
            <Maximize className="size-5" />
          </Button>
          <Button
            variant="secondary"
            size="icon"
            aria-label="Descargar archivo original"
            asChild
            className="rounded-full bg-black/50 text-white hover:bg-black/70"
          >
            <a href={src} download={name ?? "ticket"}>
              <Download className="size-5" />
            </a>
          </Button>
        </div>
      </div>
    </>
  );
}

/** Visor a pantalla completa con zoom (pinch nativo + botones) */
export function ImageViewer() {
  const src = useAppStore((s) => s.viewerSrc);
  const name = useAppStore((s) => s.viewerName);
  const close = useAppStore((s) => s.closeViewer);

  const open = !!src;

  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()}>
      <DialogContent
        showCloseButton={false}
        className="h-dvh max-h-dvh w-dvw max-w-none rounded-none border-0 bg-black p-0"
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <DialogTitle className="sr-only">
          Ticket original{open && name ? `: ${name}` : ""}
        </DialogTitle>
        <DialogDescription className="sr-only">
          Visor con zoom del ticket original guardado
        </DialogDescription>

        {src && <ViewerContent key={src} src={src} name={name} />}
      </DialogContent>
    </Dialog>
  );
}
