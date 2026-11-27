# TicketLico — Tickets y Garantías

PWA mobile-first (Android) para escanear tickets de compra, extraer sus datos con IA y controlar la garantía de cada producto.

> Repositorio: `github.com/julicox2009/TicketLico`
>
> Diseñada exclusivamente para móviles. Si se abre desde un escritorio, la app muestra un aviso con un código QR para continuar en el teléfono.

## Funcionalidades

- **Escaneo con IA (OCR multimodal)**: fotografía el ticket con la cámara o sube una imagen/PDF desde la galería. La IA devuelve JSON estructurado: comercio normalizado, fecha, artículos, importe total y categoría.
- **Revisión antes de guardar**: corrige manualmente cualquier dato, añade notas (ej. «Garantía de 3 años») y guarda la imagen original (comprimida pero legible; también admite PDF).
- **Gestión de garantías**: marca «Tiene garantía» por artículo, elige la duración (1, 2, 3 o 5 años) y consulta cuánto tiempo le queda (ej. «Quedan 14 meses»).
- **Organización por comercio**: tickets agrupados por tienda con gasto acumulado y número de compras.
- **Búsqueda global**: por producto, comercio o fecha.
- **Detalle con zoom y compartir**: vista del ticket con desglose de artículos, foto original ampliable y opción de compartir por WhatsApp/email para reclamaciones.
- **PWA instalable**: manifest, service worker con caché offline, iconos y atajo «Escanear ticket». Tema claro/oscuro automático según el sistema.

## Stack

- **Next.js 16** (App Router) + **TypeScript**
- **Tailwind CSS 4** + **shadcn/ui**
- **Prisma + SQLite**
- **framer-motion**, **next-themes**, **qrcode**
- Extracción IA: SDK `z-ai-web-dev-sdk` (modelo de visión)

## Desarrollo local

```bash
cp .env.example .env      # revisa DATABASE_URL
bun install               # genera Prisma Client + iconos PNG automáticamente
bun run db:push           # crea la base de datos SQLite
bun run dev               # http://localhost:3000
```

> **Nota**: `bun.lock` y los iconos PNG (`public/icons/*.png`) no están versionados; se regeneran automáticamente en la instalación/build. Los iconos se generan desde `scripts/icon.svg` con `scripts/generate-icons.mjs` (sharp).

La app bloquea pantallas > 600 px: para probarla en el navegador usa la vista responsive de DevTools (modo móvil) o ábrela en tu teléfono Android.

## Subir el proyecto a GitHub

El repositorio ya está publicado en `github.com/julicox2009/TicketLico`. Para trabajar desde otro equipo:

```bash
git clone https://github.com/julicox2009/TicketLico.git
cd TicketLico
cp .env.example .env
bun install && bun run db:push && bun run dev
```

## Desplegar en Vercel

### Opción A — desde la web (recomendada)

1. Sube el repo a GitHub (pasos anteriores).
2. Entra en [vercel.com/new](https://vercel.com/new) e importa el repositorio `TicketLico`.
3. Vercel detecta Next.js automáticamente. Antes de pulsar **Deploy**, añade las variables de entorno:

   | Variable | Valor | Obligatoria |
   |---|---|---|
   | `DATABASE_URL` | `file:/tmp/ticketlico.db` | Sí |
   | `ZAI_BASE_URL` | URL base de tu API de IA | Solo si usas la API de visión |
   | `ZAI_API_KEY` | Tu API key | Solo si usas la API de visión |

4. Pulsa **Deploy**. En cada `git push` a `main` se redesplegará automáticamente.

### Opción B — CLI

```bash
npm i -g vercel
vercel login
vercel            # enlaza el proyecto la primera vez
vercel --prod     # despliegue a producción
```

Recuerda configurar las variables de entorno con `vercel env add DATABASE_URL` (y las de IA) antes del primer despliegue.

## Notas importantes sobre el despliegue

- **SQLite es efímero en serverless**: Vercel no conserva `/tmp` ni el sistema de archivos entre invocaciones, así que los tickets guardados se pierden al reiniciarse la función. La app arranca y funciona (crea su esquema automáticamente), pero para uso real con persistencia conviene migrar a una base gestionada (Turso, Supabase, Vercel Postgres…) y un almacenamiento de imágenes dedicado (ej. Vercel Blob / S3).
- **Variables de la IA**: el escaneo (`/api/scan`) necesita credenciales de la API de visión. En local se usa `.z-ai-config`; en Vercel, define `ZAI_BASE_URL` y `ZAI_API_KEY`.
- Las imágenes de los tickets se guardan en `uploads/` (local) o `/tmp/uploads` (Vercel). No se suben al repositorio.

## Estructura

```
├── prisma/schema.prisma        # Modelo de datos (Receipt, Item)
├── scripts/
│   ├── icon.svg                # Fuente vectorial del icono de la app
│   ├── icon-maskable.svg       # Variante maskable (Android)
│   └── generate-icons.mjs      # Genera los PNG en public/icons
├── public/
│   ├── manifest.json           # Manifiesto PWA
│   ├── sw.js                   # Service worker (offline)
│   └── icons/*.png             # Generados en el build (no versionados)
├── src/
│   ├── app/
│   │   ├── layout.tsx          # Metadata PWA + tema
│   │   ├── page.tsx            # Entrada → TicketLicoApp
│   │   └── api/
│   │       ├── scan/           # POST: OCR por IA → JSON
│   │       ├── receipts/       # CRUD de tickets + garantías
│   │       └── files/[name]/   # Sirve imágenes/PDF guardados
│   ├── components/ticketlico/  # UI móvil (vistas, escaneo, nav)
│   └── lib/                    # db, store (zustand), garantías, tipos
└── db/                         # SQLite local (gitignored)
```

## Privacidad

Tus tickets (imágenes y datos) se guardan en tu servidor/base de datos local y **no** se incluyen en el repositorio (`db/` y `uploads/` están en `.gitignore`).
