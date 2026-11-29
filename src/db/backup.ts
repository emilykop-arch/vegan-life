/**
 * Sauvegarde et restauration des données utilisateur.
 *
 * Format : un fichier JSON unique, lisible, versionné :
 *   { app: 'vegan-life', schemaVersion, exportedAt, tables: { recipes: [...], ... } }
 *
 * La restauration valide la structure avant d'écrire quoi que ce soit, puis
 * remplace (mode 'replace') ou fusionne (mode 'merge', les enregistrements
 * importés l'emportent à identifiant égal) dans une transaction unique.
 */
import { z } from 'zod';
import { db, TABLE_NAMES, type TableName, type VeganLifeDB } from './db';
import { SCHEMA_VERSION } from './schema';

const recordWithId = z.object({ id: z.string().min(1) }).passthrough();
const overrideRecord = z.object({ foodId: z.string().min(1) }).passthrough();
const settingRecord = z.object({ key: z.string().min(1) }).passthrough();

const tablesSchema = z.object({
  profile: z.array(recordWithId).max(1).default([]),
  recipes: z.array(recordWithId.extend({ name: z.string(), ingredients: z.array(z.object({ name: z.string() }).passthrough()), servings: z.number() })).default([]),
  collections: z.array(recordWithId).default([]),
  customFoods: z.array(recordWithId.extend({ name: z.string(), n: z.record(z.union([z.number(), z.string()])) })).default([]),
  foodOverrides: z.array(overrideRecord).default([]),
  journal: z.array(recordWithId.extend({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), meal: z.string(), kind: z.enum(['food', 'recipe']) })).default([]),
  planner: z.array(recordWithId.extend({ date: z.string() })).default([]),
  shopping: z.array(recordWithId.extend({ name: z.string() })).default([]),
  pantry: z.array(recordWithId.extend({ name: z.string() })).default([]),
  prices: z.array(recordWithId.extend({ price: z.number() })).default([]),
  expenses: z.array(recordWithId.extend({ amount: z.number() })).default([]),
  settings: z.array(settingRecord).default([]),
});

export const backupSchema = z.object({
  app: z.literal('vegan-life'),
  schemaVersion: z.number().int().min(1).max(SCHEMA_VERSION),
  exportedAt: z.string(),
  tables: tablesSchema,
});

export type Backup = z.infer<typeof backupSchema>;

export async function exportBackup(database: VeganLifeDB = db): Promise<Backup> {
  const tables = {} as Record<TableName, unknown[]>;
  for (const name of TABLE_NAMES) tables[name] = await database.table(name).toArray();
  // Les réglages d'IA (dont une éventuelle clé API) ne quittent jamais l'appareil via une sauvegarde.
  tables.settings = (tables.settings as { key: string }[]).filter((s) => s.key !== 'ai-config');
  return { app: 'vegan-life', schemaVersion: SCHEMA_VERSION, exportedAt: new Date().toISOString(), tables: tables as Backup['tables'] };
}

export type ImportResult = { ok: true; counts: Record<TableName, number> } | { ok: false; error: string };

export function parseBackup(json: string): { ok: true; backup: Backup } | { ok: false; error: string } {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return { ok: false, error: 'Le fichier n’est pas un JSON valide.' };
  }
  const parsed = backupSchema.safeParse(raw);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return { ok: false, error: `Sauvegarde invalide (${first.path.join('.') || 'racine'} : ${first.message}).` };
  }
  return { ok: true, backup: parsed.data };
}

export async function importBackup(json: string, mode: 'replace' | 'merge', database: VeganLifeDB = db): Promise<ImportResult> {
  const parsed = parseBackup(json);
  if (!parsed.ok) return parsed;
  const counts = {} as Record<TableName, number>;
  try {
    await database.transaction('rw', TABLE_NAMES.map((n) => database.table(n)), async () => {
      for (const name of TABLE_NAMES) {
        const rows = parsed.backup.tables[name] as unknown[];
        const table = database.table(name);
        if (mode === 'replace') await table.clear();
        await table.bulkPut(rows);
        counts[name] = rows.length;
      }
    });
  } catch (e) {
    return { ok: false, error: `Échec de la restauration, aucune donnée modifiée : ${(e as Error).message}` };
  }
  return { ok: true, counts };
}

export function backupFilename(date = new Date()): string {
  return `vegan-life-sauvegarde-${date.toISOString().slice(0, 10)}.json`;
}

/** Demande au navigateur de ne pas effacer les données en cas de manque d'espace. */
export async function requestPersistentStorage(): Promise<boolean | 'unsupported'> {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) return 'unsupported';
  if (await navigator.storage.persisted()) return true;
  return navigator.storage.persist();
}

export const LAST_BACKUP_KEY = 'lastBackupAt';
