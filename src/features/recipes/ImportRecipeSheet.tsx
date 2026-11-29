import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sheet } from '../../ui/components';
import { parseRecipeHtml, parseRecipeText, type ParsedRecipe } from '../../engine/recipeParser';
import { db, nowIso, uid } from '../../db/db';
import type { Recipe } from '../../db/schema';
import { useFoods } from '../../state/app';
import { bestMatch } from '../../data/foods';

export function parsedToRecipe(p: ParsedRecipe, foods: ReturnType<typeof useFoods>['foods'], origin: Recipe['origin']): Recipe {
  const now = nowIso();
  return {
    id: uid('r'),
    name: p.name,
    description: p.description,
    servings: p.servings ?? 2,
    prepMinutes: p.prepMinutes,
    cookMinutes: p.cookMinutes,
    ingredients: p.ingredients.map((i) => ({ name: i.raw || i.name, foodId: bestMatch(foods, i.name)?.id, quantity: i.quantity })),
    steps: p.steps,
    categories: [],
    tags: [],
    favorite: false,
    origin,
    sourceUrl: p.sourceUrl,
    createdAt: now,
    updatedAt: now,
  };
}

export function ImportRecipeSheet({ onClose }: { onClose: () => void }) {
  const [mode, setMode] = useState<'text' | 'url'>('text');
  const [text, setText] = useState('');
  const [url, setUrl] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { foods } = useFoods();
  const nav = useNavigate();

  const finish = async (p: ParsedRecipe) => {
    const r = parsedToRecipe(p, foods, 'import');
    await db.recipes.put(r);
    onClose();
    nav(`/recettes/${r.id}/modifier?import=1`);
  };

  const fromText = async () => {
    const html = /<script[^>]*ld\+json/i.test(text) ? parseRecipeHtml(text) : null;
    const p = html ?? parseRecipeText(text);
    if (!p.ingredients.length && !p.steps.length) return setError('Aucun ingrédient ni étape détecté. Vérifie le texte collé.');
    await finish(p);
  };

  const fromUrl = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(url);
      const html = await res.text();
      const p = parseRecipeHtml(html, url);
      if (!p) setError('La page ne contient pas de recette structurée lisible. Copie le texte de la recette et colle-le dans l’onglet « Texte ».');
      else await finish(p);
    } catch {
      setError('Ce site n’autorise pas la lecture directe depuis le navigateur (restriction de sécurité courante). Copie le texte de la recette et colle-le dans l’onglet « Texte ».');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open onClose={onClose} title="Importer une recette">
      <div className="tabs">
        <button className={mode === 'text' ? 'active' : ''} onClick={() => setMode('text')}>Texte</button>
        <button className={mode === 'url' ? 'active' : ''} onClick={() => setMode('url')}>Adresse web</button>
      </div>
      {mode === 'text' ? (
        <>
          <textarea className="input" style={{ minHeight: 220 }} placeholder={'Colle ta recette ici :\nTitre\nPour 4 personnes\nIngrédients\n200 g de…\nPréparation\n1. …'} value={text} onChange={(e) => setText(e.target.value)} />
          <button className="btn btn-primary" style={{ marginTop: 12 }} disabled={!text.trim()} onClick={fromText}>Analyser</button>
        </>
      ) : (
        <>
          <input className="input" type="url" placeholder="https://…" value={url} onChange={(e) => setUrl(e.target.value)} />
          <button className="btn btn-primary" style={{ marginTop: 12 }} disabled={!url || busy} onClick={fromUrl}>{busy ? 'Lecture…' : 'Importer'}</button>
          <p className="muted" style={{ fontSize: '0.85rem', marginTop: 8 }}>Fonctionne avec les sites qui publient leurs recettes au format schema.org et autorisent la lecture depuis un navigateur. Sinon, utilise le copier-coller.</p>
        </>
      )}
      {error && <p className="notice warn" style={{ marginTop: 12 }}>{error}</p>}
      <p className="muted" style={{ fontSize: '0.85rem', marginTop: 12 }}>Tu pourras vérifier et corriger chaque ingrédient avant d’utiliser la recette : la correspondance avec les aliments CIQUAL est proposée automatiquement.</p>
    </Sheet>
  );
}
