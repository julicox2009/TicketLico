"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Check, Copy, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Detecta si la app se abre fuera de un móvil Android y bloquea el uso
 * en escritorio mostrando un QR para continuar en el teléfono.
 *
 * Reglas: se bloquea si el ancho supera 600px, salvo que sea un móvil
 * en orientación horizontal (pantalla baja + user agent móvil).
 */
export function MobileGuard({ children }: { children: React.ReactNode }) {
  const [blocked, setBlocked] = useState<boolean | null>(null);

  useEffect(() => {
    const check = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const mobileUA =
        /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobi/i.test(
          navigator.userAgent
        );
      setBlocked(w > 600 && (h > 600 || !mobileUA));
    };
    check();
    window.addEventListener("resize", check);
    window.addEventListener("orientationchange", check);
    return () => {
      window.removeEventListener("resize", check);
      window.removeEventListener("orientationchange", check);
    };
  }, []);

  if (blocked === null) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background">
        <div className="size-10 animate-pulse rounded-full bg-primary/20" />
      </div>
    );
  }

  if (blocked) return <DesktopNotice />;

  return <>{children}</>;
}

function DesktopNotice() {
  const [url] = useState(() => window.location.href);
  const [qr, setQr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    QRCode.toDataURL(url, {
      width: 240,
      margin: 2,
      color: { dark: "#064e3b", light: "#ffffff" },
    })
      .then(setQr)
      .catch(() => setQr(null));
  }, [url]);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // portapapeles no disponible
    }
  };

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-8 bg-gradient-to-b from-emerald-50 to-background p-8 text-center dark:from-emerald-950/40">
      <div className="flex size-20 items-center justify-center rounded-3xl bg-primary text-primary-foreground shadow-lg shadow-emerald-600/25">
        <Smartphone className="size-10" />
      </div>

      <div className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">TicketLico</h1>
        <p className="text-lg font-medium text-foreground">
          Solo disponible en dispositivos móviles
        </p>
        <p className="mx-auto max-w-md text-balance text-muted-foreground">
          Esta aplicación está diseñada para usarla con la cámara y la pantalla
          táctil de tu teléfono Android. Abre esta misma dirección desde el
          móvil para escanear tus tickets.
        </p>
      </div>

      <div className="flex flex-col items-center gap-3 rounded-3xl border bg-card p-6 shadow-sm">
        {qr ? (
          <img
            src={qr}
            alt="Código QR para abrir la app en el móvil"
            className="size-56 rounded-xl"
          />
        ) : (
          <div className="flex size-56 items-center justify-center rounded-xl bg-muted text-sm text-muted-foreground">
            QR no disponible
          </div>
        )}
        <p className="text-sm text-muted-foreground">
          Escanea el QR con la cámara del móvil
        </p>
        <Button onClick={copyLink} className="w-full" size="lg">
          {copied ? (
            <>
              <Check className="size-4" /> Enlace copiado
            </>
          ) : (
            <>
              <Copy className="size-4" /> Copiar enlace
            </>
          )}
        </Button>
        {url && (
          <p className="max-w-xs truncate text-xs text-muted-foreground">{url}</p>
        )}
      </div>
    </div>
  );
}
