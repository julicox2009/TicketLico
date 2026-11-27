import { NextRequest, NextResponse } from "next/server";
import ZAI from "z-ai-web-dev-sdk";
import { z } from "zod";
import { CATEGORIES } from "@/lib/types";

export const maxDuration = 120;

const scanSchema = z.object({
  merchant: z.string().min(1),
  date: z.string(),
  total: z.number(),
  currency: z.string().default("EUR"),
  category: z.string(),
  items: z.array(
    z.object({
      name: z.string().min(1),
      quantity: z.number(),
      unitPrice: z.number(),
    })
  ),
});

const PROMPT = `Analiza esta imagen de un ticket/recibo de compra y extrae los datos. Devuelve EXCLUSIVAMENTE un objeto JSON válido sin ningún texto adicional, con esta forma exacta:
{
  "merchant": "nombre del comercio o tienda, normalizado y capitalizado (ej: 'Mercadona', 'MediaMarkt', 'Decathlon'). Sin dirección, CIF/NIF ni nombre de almacén interno.",
  "date": "fecha de compra en formato YYYY-MM-DD",
  "total": importe TOTAL a pagar como número decimal con punto (no el subtotal, el total final tras impuestos y descuentos),
  "currency": "código ISO de la moneda (EUR, USD, MXN, ...)",
  "category": "una de estas categorías: ${CATEGORIES.join(", ")}",
  "items": [
    { "name": "nombre legible del producto (limpia códigos internos de barras o PLU cuando puedas)", "quantity": cantidad como número entero, "unitPrice": precio unitario como número decimal con punto }
  ]
}
Reglas importantes:
- El nombre del comercio debe normalizarse para poder agrupar compras de la misma tienda.
- Los precios SIEMPRE como números, nunca con símbolos de moneda. Usa punto como separador decimal.
- Si la cantidad es 1 y no aparece, usa quantity: 1. Si el precio unitario no aparece pero sí el precio de línea, usa ese precio como unitPrice.
- NO incluyas en items líneas de IVA, impuestos, descuentos globales, cambio, tarjeta o método de pago, ni la suma TOTAL.
- Si algún dato es ilegible, infiere el valor más razonable posible: date = fecha de hoy, total = suma de las líneas, items = las líneas de productos que puedas leer.
- Si el documento es un PDF de factura, analiza la factura completa.`;

function extractJson(text: string): unknown {
  // Intenta leer un bloque ```json ... ``` primero
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fence ? fence[1] : text;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) {
    throw new Error("La IA no devolvió JSON válido");
  }
  return JSON.parse(candidate.slice(start, end + 1));
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

// Crea el cliente de IA. En Vercel no hay fichero .z-ai-config, así que
// permitimos configurarlo con variables de entorno (ZAI_BASE_URL + ZAI_API_KEY).
function createZaiClient(): Promise<InstanceType<typeof ZAI>> {
  const baseUrl = process.env.ZAI_BASE_URL;
  const apiKey = process.env.ZAI_API_KEY;
  if (baseUrl && apiKey) {
    return Promise.resolve(new ZAI({ baseUrl, apiKey }));
  }
  return ZAI.create();
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { media?: string };
    const media = body.media;
    if (!media || typeof media !== "string" || !media.startsWith("data:")) {
      return NextResponse.json(
        { error: "Falta la imagen o el PDF del ticket" },
        { status: 400 }
      );
    }

    const isPdf = media.startsWith("data:application/pdf");
    const content = [
      { type: "text" as const, text: PROMPT },
      isPdf
        ? { type: "file_url" as const, file_url: { url: media } }
        : { type: "image_url" as const, image_url: { url: media } },
    ];

    const zai = await createZaiClient();
    const response = await zai.chat.completions.createVision({
      messages: [{ role: "user", content }],
      thinking: { type: "disabled" },
    });

    const text = response.choices[0]?.message?.content ?? "";
    if (!text) {
      return NextResponse.json(
        { error: "La IA no devolvió respuesta" },
        { status: 502 }
      );
    }

    let raw: unknown;
    try {
      raw = extractJson(text);
    } catch {
      return NextResponse.json(
        { error: "No se pudo interpretar el resultado del escaneo" },
        { status: 502 }
      );
    }

    const parsed = scanSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "El resultado del escaneo está incompleto" },
        { status: 502 }
      );
    }

    const data = parsed.data;
    const items = data.items.map((it) => ({
      name: it.name,
      quantity: Math.max(1, Math.round(it.quantity || 1)),
      unitPrice: Number.isFinite(it.unitPrice) && it.unitPrice >= 0 ? it.unitPrice : 0,
    }));

    const itemsSum = items.reduce((s, it) => s + it.quantity * it.unitPrice, 0);
    const total = Number.isFinite(data.total) && data.total > 0 ? data.total : itemsSum;

    const date = /^\d{4}-\d{2}-\d{2}$/.test(data.date) ? data.date : todayIso();

    const category = (CATEGORIES as readonly string[]).includes(data.category)
      ? data.category
      : "Otros";

    return NextResponse.json({
      merchant: data.merchant,
      date,
      total: Math.round(total * 100) / 100,
      currency: data.currency || "EUR",
      category,
      items,
    });
  } catch (err) {
    console.error("Error en /api/scan:", err);
    const message = err instanceof Error ? err.message : "";
    if (message.includes("Configuration file not found")) {
      return NextResponse.json(
        { error: "La IA no está configurada en este servidor (falta ZAI_API_KEY)" },
        { status: 503 }
      );
    }
    return NextResponse.json(
      { error: "Error al procesar el ticket con la IA" },
      { status: 500 }
    );
  }
}
