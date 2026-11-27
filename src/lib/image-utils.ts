// Utilidades de imagen para el cliente (compresión conservadora:
// el ticket original debe seguir siendo legible para reclamaciones)

export function isPdfFile(file: File): boolean {
  return (
    file.type === "application/pdf" ||
    file.name.toLowerCase().endsWith(".pdf")
  );
}

export function fileToDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error("No se pudo leer el archivo"));
    reader.readAsDataURL(file);
  });
}

/**
 * Redimensiona y comprime una imagen en un canvas.
 * Conserva la orientación EXIF correcta en móviles.
 */
export async function compressImage(
  file: File,
  maxDim: number,
  quality: number
): Promise<Blob> {
  const bitmap = await createImageBitmap(file, {
    imageOrientation: "from-image",
  });
  const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas no disponible");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("No se pudo comprimir la imagen"));
      },
      "image/jpeg",
      quality
    );
  });
}

/** Imagen "original" legible (2048px, calidad alta, para garantías legales) */
export async function prepareOriginal(file: File): Promise<Blob> {
  return compressImage(file, 2048, 0.9);
}

/** Miniatura rápida para las listas */
export async function prepareThumb(file: File): Promise<Blob> {
  return compressImage(file, 360, 0.6);
}
