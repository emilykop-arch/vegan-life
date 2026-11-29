import { describe, expect, it, beforeEach } from 'vitest';
import { VeganLifeDB } from './db';
import { exportBackup, importBackup, parseBackup } from './backup';
import { DEFAULT_PROFILE } from './schema';

let database: VeganLifeDB;
beforeEach(async () => {
  database = new VeganLifeDB(`test-${Math.random()}`);
  await database.open();
});

const recipe = { id: 'r1', name: 'Test', ingredients: [{ name: 'riz' }], steps: [], servings: 2, categories: [], tags: [], favorite: false, origin: 'user', createdAt: 'x', updatedAt: 'x' };

describe('sauvegarde', () => {
  it('exporte puis restaure à l’identique', async () => {
    await database.profile.put({ ...DEFAULT_PROFILE, displayName: 'A' });
    await database.recipes.put(recipe as never);
    await database.journal.put({ id: 'j1', date: '2026-11-28', meal: 'lunch', kind: 'food', foodId: 'ciqual:1', label: 'x', createdAt: 'x' });
    const backup = await exportBackup(database);
    const json = JSON.stringify(backup);

    const other = new VeganLifeDB(`test-${Math.random()}`);
    await other.open();
    const res = await importBackup(json, 'replace', other);
    expect(res.ok).toBe(true);
    expect(await other.recipes.get('r1')).toMatchObject({ name: 'Test' });
    expect((await other.profile.get('me'))?.displayName).toBe('A');
    expect(await other.journal.count()).toBe(1);
  });

  it('n’exporte jamais la configuration d’IA ni sa clé', async () => {
    await database.settings.put({ key: 'ai-config', value: { provider: 'anthropic', apiKey: 'secret' } });
    await database.settings.put({ key: 'theme', value: 'dark' });
    const json = JSON.stringify(await exportBackup(database));
    expect(json).not.toContain('secret');
    expect(json).toContain('theme');
  });
  it('refuse un fichier invalide sans rien modifier', async () => {
    await database.recipes.put(recipe as never);
    const res = await importBackup('{"app":"autre"}', 'replace', database);
    expect(res.ok).toBe(false);
    expect(await database.recipes.count()).toBe(1);
    expect((await importBackup('pas du json', 'replace', database)).ok).toBe(false);
  });

  it('refuse une date de journal mal formée', () => {
    const bad = { app: 'vegan-life', schemaVersion: 1, exportedAt: 'x', tables: { journal: [{ id: 'j', date: '28/11/2026', meal: 'lunch', kind: 'food' }] } };
    const res = parseBackup(JSON.stringify(bad));
    expect(res.ok).toBe(false);
  });

  it('fusionne sans supprimer les données existantes', async () => {
    await database.recipes.put(recipe as never);
    const json = JSON.stringify({ app: 'vegan-life', schemaVersion: 1, exportedAt: 'x', tables: { recipes: [{ ...recipe, id: 'r2', name: 'Autre' }] } });
    const res = await importBackup(json, 'merge', database);
    expect(res.ok).toBe(true);
    expect(await database.recipes.count()).toBe(2);
  });

  it('refuse une version de schéma future', () => {
    const res = parseBackup(JSON.stringify({ app: 'vegan-life', schemaVersion: 99, exportedAt: 'x', tables: {} }));
    expect(res.ok).toBe(false);
  });
});
