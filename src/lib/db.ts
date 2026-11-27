import { PrismaClient } from '@prisma/client'

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

// En serverless (Vercel) el único directorio escribible es /tmp, así que
// usamos un archivo temporal si no se define DATABASE_URL.
const databaseUrl = process.env.DATABASE_URL ?? 'file:/tmp/ticketlico.db'

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    datasourceUrl: databaseUrl,
    log: ['query'],
  })

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = db

// Esquema exacto que genera `prisma db push` para prisma/schema.prisma.
// Permite que la app arranque con una base SQLite vacía (p. ej. /tmp en Vercel).
const BOOTSTRAP_STATEMENTS = [
  `CREATE TABLE "Receipt" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "merchant" TEXT NOT NULL,
    "merchantKey" TEXT NOT NULL,
    "purchaseDate" DATETIME NOT NULL,
    "total" REAL NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'EUR',
    "category" TEXT NOT NULL,
    "note" TEXT,
    "imagePath" TEXT NOT NULL,
    "thumbPath" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
  )`,
  `CREATE TABLE "Item" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "receiptId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "unitPrice" REAL NOT NULL,
    "hasWarranty" BOOLEAN NOT NULL DEFAULT false,
    "warrantyYears" INTEGER,
    "warrantyExpiry" DATETIME,
    CONSTRAINT "Item_receiptId_fkey" FOREIGN KEY ("receiptId") REFERENCES "Receipt" ("id") ON DELETE CASCADE ON UPDATE CASCADE
  )`,
]

let readyPromise: Promise<void> | null = null

async function ensureSchema(client: PrismaClient): Promise<void> {
  try {
    const tables = (await client.$queryRawUnsafe<{ name: string }[]>(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'Receipt'"
    )) as unknown as { name: string }[]

    if (Array.isArray(tables) && tables.length === 0) {
      for (const statement of BOOTSTRAP_STATEMENTS) {
        await client.$executeRawUnsafe(statement)
      }
    }
  } catch (err) {
    console.error('No se pudo inicializar el esquema SQLite:', err)
  }
}

/**
 * Garantiza que las tablas existan antes de consultar la base de datos.
 * Es un no-op cuando la base ya está creada (p. ej. desarrollo local).
 */
export function ensureDb(): Promise<void> {
  readyPromise ??= ensureSchema(db)
  return readyPromise
}
