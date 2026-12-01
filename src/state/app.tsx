import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { requestPersistentStorage } from '../db/backup';
import { db } from '../db/db';
import { DEFAULT_PROFILE, type Profile } from '../db/schema';
import { applyOverride, customToComposition, loadCiqual, searchFoods, type CiqualMeta, type RefFood } from '../data/foods';
import type { FoodLookup, PortionOverrides } from '../engine/compute';
import { removeSeedRecipes } from '../data/cleanup';

interface FoodsState {
  ready: boolean;
  meta?: CiqualMeta;
  foods: RefFood[];
  lookup: FoodLookup;
  overrides: PortionOverrides;
  search: (q: string, limit?: number) => RefFood[];
}

const FoodsCtx = createContext<FoodsState | null>(null);

export function FoodsProvider({ children }: { children: ReactNode }) {
  const [ref, setRef] = useState<{ meta: CiqualMeta; foods: RefFood[] } | null>(null);
  const custom = useLiveQuery(() => db.customFoods.toArray(), [], []);
  const overrides = useLiveQuery(() => db.foodOverrides.toArray(), [], []);

  useEffect(() => {
    loadCiqual().then((idx) => setRef({ meta: idx.meta, foods: idx.foods }));
  }, []);

  const value = useMemo<FoodsState>(() => {
    const oMap = new Map(overrides.map((o) => [o.foodId, o]));
    const all = [...custom.map(customToComposition), ...(ref?.foods ?? [])].map((f) => applyOverride(f, oMap.get(f.id)));
    const byId = new Map(all.map((f) => [f.id, f]));
    return {
      ready: !!ref,
      meta: ref?.meta,
      foods: all,
      lookup: (id) => byId.get(id),
      overrides: (id) => oMap.get(id)?.portions,
      search: (q, limit) => searchFoods(all, q, limit),
    };
  }, [ref, custom, overrides]);

  return <FoodsCtx.Provider value={value}>{children}</FoodsCtx.Provider>;
}

export function useFoods(): FoodsState {
  const ctx = useContext(FoodsCtx);
  if (!ctx) throw new Error('useFoods hors FoodsProvider');
  return ctx;
}

export function useProfile(): [Profile, (patch: Partial<Profile>) => Promise<void>] {
  const p = useLiveQuery(() => db.profile.get('me'), []);
  const profile = { ...DEFAULT_PROFILE, ...(p ?? {}) };
  const update = async (patch: Partial<Profile>) => {
    const current = (await db.profile.get('me')) ?? DEFAULT_PROFILE;
    await db.profile.put({ ...DEFAULT_PROFILE, ...current, ...patch, id: 'me', updatedAt: new Date().toISOString() });
  };
  return [profile, update];
}

export function useSetting<T>(key: string, fallback: T): [T, (v: T) => Promise<void>] {
  const row = useLiveQuery(() => db.settings.get(key), [key]);
  const value = (row?.value as T | undefined) ?? fallback;
  return [value, async (v: T) => void (await db.settings.put({ key, value: v }))];
}

export function useBootstrap() {
  const [done, setDone] = useState(false);
  useEffect(() => {
    removeSeedRecipes().catch(() => 0).finally(() => setDone(true));
    // Demande au navigateur de ne pas effacer les données (accordé automatiquement aux apps installées sur l'écran d'accueil).
    requestPersistentStorage().catch(() => undefined);
  }, []);
  return done;
}

export type Theme = 'system' | 'light' | 'dark';
export function useThemeEffect() {
  const [theme] = useSetting<Theme>('theme', 'system');
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'system') root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', theme);
  }, [theme]);
}
