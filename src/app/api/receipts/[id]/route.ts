import { NextRequest, NextResponse } from "next/server";
import { unlink } from "fs/promises";
import path from "path";
import { z } from "zod";
import { db, ensureDb } from "@/lib/db";
import { UPLOADS_DIR } from "../route";
import { WARRANTY_OPTIONS } from "@/lib/types";

const updateSchema = z.object({
  note: z.string().nullable().optional(),
  items: z
    .array(
      z.object({
        id: z.string().min(1),
        hasWarranty: z.boolean().optional(),
        warrantyYears: z.number().int().nullable().optional(),
      })
    )
    .optional(),
});

async function deleteFileSafe(name: string) {
  if (!name) return;
  try {
    await unlink(path.join(UPLOADS_DIR, name));
  } catch {
    // el archivo puede no existir; ignoramos
  }
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  await ensureDb();
  const receipt = await db.receipt.findUnique({
    where: { id },
    include: { items: { orderBy: { name: "asc" } } },
  });
  if (!receipt) {
    return NextResponse.json({ error: "Ticket no encontrado" }, { status: 404 });
  }
  return NextResponse.json(receipt);
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureDb();
    const { id } = await params;
    const body = updateSchema.safeParse(await req.json());
    if (!body.success) {
      return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });
    }

    const receipt = await db.receipt.findUnique({ where: { id } });
    if (!receipt) {
      return NextResponse.json({ error: "Ticket no encontrado" }, { status: 404 });
    }

    const data = body.data;

    if (data.note !== undefined) {
      await db.receipt.update({
        where: { id },
        data: { note: data.note?.trim() ? data.note.trim() : null },
      });
    }

    if (data.items) {
      for (const item of data.items) {
        const current = await db.item.findFirst({
          where: { id: item.id, receiptId: id },
        });
        if (!current) continue;

        const hasWarranty = item.hasWarranty ?? current.hasWarranty;
        const years =
          item.warrantyYears !== undefined
            ? item.warrantyYears
            : current.warrantyYears;

        const valid =
          hasWarranty &&
          years != null &&
          (WARRANTY_OPTIONS as readonly number[]).includes(years);

        await db.item.update({
          where: { id: item.id },
          data: {
            hasWarranty: valid,
            warrantyYears: valid ? years : null,
            warrantyExpiry: valid
              ? (() => {
                  const d = new Date(receipt.purchaseDate);
                  d.setUTCFullYear(d.getUTCFullYear() + (years as number));
                  return d;
                })()
              : null,
          },
        });
      }
    }

    const updated = await db.receipt.findUnique({
      where: { id },
      include: { items: { orderBy: { name: "asc" } } },
    });
    return NextResponse.json(updated);
  } catch (err) {
    console.error("Error actualizando ticket:", err);
    return NextResponse.json(
      { error: "No se pudo actualizar el ticket" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureDb();
    const { id } = await params;
    const receipt = await db.receipt.findUnique({ where: { id } });
    if (!receipt) {
      return NextResponse.json({ error: "Ticket no encontrado" }, { status: 404 });
    }

    await deleteFileSafe(receipt.imagePath);
    await deleteFileSafe(receipt.thumbPath);
    await db.receipt.delete({ where: { id } });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Error eliminando ticket:", err);
    return NextResponse.json(
      { error: "No se pudo eliminar el ticket" },
      { status: 500 }
    );
  }
}
