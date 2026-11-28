/**
 * Convertit la table CIQUAL 2025 (Anses, version française, TSV) en un fichier
 * JSON compact utilisé par l'application : src/data/generated/ciqual-plant.json
 *
 * - Les colonnes d'énergie sont ignorées (aucune donnée calorique n'est livrée).
 * - Les valeurs CIQUAL sont conservées avec leur qualificatif :
 *     nombre        → valeur mesurée ou calculée
 *     "traces"      → "t"
 *     "< x"         → "<x"
 *     "-" ou vide   → clé absente (donnée manquante, jamais remplacée par 0)
 * - Seuls les aliments classés végétaux par scripts/plantClassifier.ts sont retenus.
 *
 * Usage : npm run data:ciqual
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { NUTRIENT_IDS, NUTRIENTS } from '../src/engine/nutrients';
import { classifyPlant } from './plantClassifier';
import { parseCiqualValue, encodeValue } from '../src/engine/values';

const RAW = 'data/raw/CIQUAL2025_FR_2025_11_03.csv';
const OUT_DIR = 'src/data/generated';

function parseTsv(text: string): string[][] {
  // Gère les champs entre guillemets contenant des retours à la ligne.
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"' && field === '') quoted = true;
    else if (c === '\t') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.length > 1 || row[0] !== '') rows.push(row);
      row = [];
    } else field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows;
}

const norm = (s: string) => s.replace(/\s+/g, ' ').trim();

const buf = readFileSync(RAW);
const sha256 = createHash('sha256').update(buf).digest('hex');
const rows = parseTsv(buf.toString('utf-8'));
const header = rows[0].map(norm);
const col = (name: string) => {
  const i = header.indexOf(norm(name));
  if (i < 0) throw new Error(`Colonne CIQUAL introuvable : ${name}`);
  return i;
};

const nutrientCols = NUTRIENT_IDS.map((id) => [id, col(NUTRIENTS[id].ciqualColumn)] as const);
const iCode = col('alim_code');
const iName = col('alim_nom_fr');
const iSci = col('alim_nom_sci');
const iGrp = col('alim_grp_nom_fr');
const iSsgrp = col('alim_ssgrp_nom_fr');
const iSsss = col('alim_ssssgrp_nom_fr');

const foods: unknown[] = [];
let excluded = 0;
for (const r of rows.slice(1)) {
  const name = norm(r[iName] ?? '');
  if (!name) continue;
  const group = norm(r[iGrp] ?? '');
  const subgroup = norm(r[iSsgrp] ?? '');
  const status = classifyPlant({ group, subgroup, name });
  if (status === 'excluded') { excluded++; continue; }
  const n: Record<string, number | string> = {};
  for (const [id, i] of nutrientCols) {
    const enc = encodeValue(parseCiqualValue(r[i] ?? ''));
    if (enc !== undefined) n[id] = enc;
  }
  const subsub = norm(r[iSsss] ?? '');
  foods.push({
    id: `ciqual:${norm(r[iCode])}`,
    name,
    ...(norm(r[iSci] ?? '') ? { sci: norm(r[iSci]) } : {}),
    group,
    subgroup,
    ...(status === 'check' ? { check: true } : {}),
    ...(subsub && subsub !== '-' ? { subsubgroup: subsub } : {}),
    n,
  });
}

mkdirSync(OUT_DIR, { recursive: true });
const out = {
  meta: {
    source: 'CIQUAL',
    publisher: 'Anses',
    version: '2025',
    file: 'CIQUAL2025_FR_2025_11_03.csv',
    sha256,
    retrievedFrom: 'https://raw.githubusercontent.com/openfoodfacts/openfoodfacts-server/main/external-data/ciqual/ciqual/CIQUAL2025_FR_2025_11_03.csv',
    officialSite: 'https://ciqual.anses.fr/',
    retrievedAt: '2026-11-28',
    citation: 'Anses. 2025. Table de composition nutritionnelle des aliments Ciqual.',
    notes: 'Copie de la table officielle conservée par Open Food Facts. Colonnes énergétiques exclues. Classement végétal automatique, à vérifier pour les produits du commerce.',
    totalRows: rows.length - 1,
    plantFoods: foods.length,
    excludedFoods: excluded,
  },
  foods,
};
writeFileSync(`${OUT_DIR}/ciqual-plant.json`, JSON.stringify(out));
console.log(`CIQUAL : ${foods.length} aliments végétaux retenus, ${excluded} exclus. sha256=${sha256}`);
