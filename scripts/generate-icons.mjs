#!/usr/bin/env node
/**
 * Genera los iconos PNG de la PWA (public/icons) a partir de los SVG
 * vectoriales de scripts/. Los PNG no se versionan como binarios: se
 * generan en la instalación (postinstall) y en el build de Vercel.
 *
 * Uso: node scripts/generate-icons.mjs
 */
import sharp from "sharp";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const outDir = path.join(root, "public", "icons");
mkdirSync(outDir, { recursive: true });

const targets = [
  { file: "icon-192.png", svg: "icon.svg", size: 192 },
  { file: "icon-512.png", svg: "icon.svg", size: 512 },
  { file: "icon-512-maskable.png", svg: "icon-maskable.svg", size: 512 },
];

let generated = 0;
for (const t of targets) {
  const out = path.join(outDir, t.file);
  if (existsSync(out)) continue;
  const svg = readFileSync(path.join(root, "scripts", t.svg));
  await sharp(svg, { density: 300 }).resize(t.size, t.size).png().toFile(out);
  generated++;
  console.log(`Generado public/icons/${t.file}`);
}

if (generated === 0) {
  console.log("Iconos ya presentes, nada que generar.");
}
