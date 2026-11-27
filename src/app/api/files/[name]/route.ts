import { NextRequest, NextResponse } from "next/server";
import { readFile } from "fs/promises";
import path from "path";
import { UPLOADS_DIR } from "../../receipts/route";

const MIME_TYPES: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  pdf: "application/pdf",
};

// Sirve las imágenes y PDFs guardados en /uploads
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ name: string }> }
) {
  const { name } = await params;

  // Solo caracteres seguros para evitar path traversal
  if (!/^[A-Za-z0-9_-]+\.[a-zA-Z0-9]+$/.test(name) || name.includes("..")) {
    return NextResponse.json({ error: "Archivo no válido" }, { status: 400 });
  }

  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  const mime = MIME_TYPES[ext];
  if (!mime) {
    return NextResponse.json({ error: "Tipo no soportado" }, { status: 400 });
  }

  try {
    const buffer = await readFile(path.join(UPLOADS_DIR, name));
    return new Response(new Uint8Array(buffer), {
      headers: {
        "Content-Type": mime,
        "Content-Disposition": `inline; filename="${name}"`,
        "Cache-Control": "private, max-age=31536000, immutable",
      },
    });
  } catch {
    return NextResponse.json({ error: "Archivo no encontrado" }, { status: 404 });
  }
}
