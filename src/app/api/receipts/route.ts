import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { z } from "zod";
import { db, ensureDb } from "@/lib/db";
import { CATEGORIES, WARRANTY_OPTIONS } from "@/lib/types";
import { merchantKey } from "@/lib/warranty";

// En serverless (Vercel) el filesystem es de solo lectura salvo /tmp
export const UPLOADS_DIR =
  process.env.UPLOADS_DIR ??
  (process.env.VERCEL === "1"
    ? "/tmp/uploads"
    : path.join(process.cwd(), "uploads"));

const MIME_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

const receiptSchema = z.object({
  merchant: z.string().trim().min(1, "El comercio es obligatorio"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida"),
  total: z.number().min(0),
  currency: z.string().default("EUR"),
  category: z.string(),
  note: z.string().nullable().optional(),
  items: z
    .array(
      z.object({
        name: z.string().trim().min(1),
        quantity: z.number().int().min(1).max(999),
        unitPrice: z.number().min(0),
        hasWarranty: z.boolean().default(false),
        warrantyYears: z.number().int().nullable().optional(),
      })
    )
    .default([]),
});

function safeFileName(original: string, mime: string): string | null {
  const ext = MIME_EXT[mime];
  if (!ext) return null;
  return `${Date.now()}-${randomUUID()}.${ext}`;
}

export async function GET() {
  try {
    await ensureDb();
    const receipts = await db.receipt.findMany({
      include: { items: { orderBy: { name: "asc" } } },
      orderBy: { purchaseDate: "desc" },
    });
    return NextResponse.json(receipts);
  } catch (err) {
    console.error("Error listando tickets:", err);
    return NextResponse.json(
      { error: "No se pudieron cargar los tickets" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    await ensureDb();
    const form = await req.formData();
    const payloadRaw = form.get("payload");
    const image = form.get("image");
    const thumb = form.get("thumb");

    if (typeof payloadRaw !== "string") {
      return NextResponse.json({ error: "Faltan datos del ticket" }, { status: 400 });
    }
    if (!(image instanceof File)) {
      return NextResponse.json(
        { error: "Falta la imagen o el PDF del ticket" },
        { status: 400 }
      );
    }

    const json: unknown = JSON.parse(payloadRaw);
    const parsed = receiptSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Datos del ticket inválidos", details: parsed.error.issues },
        { status: 400 }
      );
    }
    const data = parsed.data;

    const imageFile = await safeFileName(image.name, image.type);
    if (!imageFile) {
      return NextResponse.json(
        { error: "Formato de archivo no permitido (usa JPG, PNG, WebP o PDF)" },
        { status: 400 }
      );
    }

    await mkdir(UPLOADS_DIR, { recursive: true });
    await writeFile(
      path.join(UPLOADS_DIR, imageFile),
      Buffer.from(await image.arrayBuffer())
    );

    let thumbName = "";
    if (thumb instanceof File && thumb.size > 0 && MIME_EXT[thumb.type]) {
      thumbName = safeFileName(thumb.name, thumb.type) ?? "";
      if (thumbName) {
        await writeFile(
          path.join(UPLOADS_DIR, thumbName),
          Buffer.from(await thumb.arrayBuffer())
        );
      } else {
        thumbName = "";
      }
    }

    // Fecha a mediodía UTC para evitar desplazamientos de zona horaria
    const purchaseDate = new Date(`${data.date}T12:00:00.000Z`);

    const category = (CATEGORIES as readonly string[]).includes(data.category)
      ? data.category
      : "Otros";

    const receipt = await db.receipt.create({
      data: {
        merchant: data.merchant,
        merchantKey: merchantKey(data.merchant),
        purchaseDate,
        total: data.total,
        currency: data.currency || "EUR",
        category,
        note: data.note?.trim() ? data.note.trim() : null,
        imagePath: imageFile,
        thumbPath: thumbName,
        items: {
          create: data.items.map((it) => {
            const hasWarranty = it.hasWarranty && it.warrantyYears != null &&
              (WARRANTY_OPTIONS as readonly number[]).includes(it.warrantyYears);
            return {
              name: it.name,
              quantity: it.quantity,
              unitPrice: it.unitPrice,
              hasWarranty,
              warrantyYears: hasWarranty ? it.warrantyYears : null,
              warrantyExpiry: hasWarranty
                ? new Date(
                    addYearsUtc(purchaseDate, it.warrantyYears as number)
                  )
                : null,
            };
          }),
        },
      },
      include: { items: { orderBy: { name: "asc" } } },
    });

    return NextResponse.json(receipt, { status: 201 });
  } catch (err) {
    console.error("Error creando ticket:", err);
    return NextResponse.json(
      { error: "No se pudo guardar el ticket" },
      { status: 500 }
    );
  }
}

function addYearsUtc(date: Date, years: number): number {
  const d = new Date(date);
  d.setUTCFullYear(d.getUTCFullYear() + years);
  return d.getTime();
}
