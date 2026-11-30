import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Sheet } from '../../ui/components';
import { useFoods } from '../../state/app';
import { db, nowIso, uid } from '../../db/db';
import type { JournalEntry } from '../../db/schema';
import { MEAL_LABEL, type MealSlot, type PortionSize, type QuantityUnit } from '../../engine/types';
import { PORTION_LABEL, UNIT_LABEL, portionGrams, toGrams } from '../../engine/units';
import { isoDate } from '../../engine/averages';
import { BrandSearch } from '../foods/BrandSearch';

type Mode = 'none' | 'portion' | 'quantity';

export function defaultMeal(d = new Date()): MealSlot {
  const h = d.getHours();
  if (h < 11) return 'breakfast';
  if (h < 15) return 'lunch';
  if (h < 18) return 'snack';
  return 'dinner';
}

export function AddToJournalSheet({ onClose, initialFoodId, initialRecipeId, date, meal, editing }: { onClose: () => void; initialFoodId?: string; initialRecipeId?: string; date?: string; meal?: MealSlot; editing?: JournalEntry }) {
  const { search, lookup, overrides } = useFoods();
  const recipes = useLiveQuery(() => db.recipes.orderBy('name').toArray(), [], []);
  const [tab, setTab] = useState<'food' | 'recipe'>(editing?.kind ?? (initialRecipeId ? 'recipe' : 'food'));
  const [q, setQ] = useState('');
  const [foodId, setFoodId] = useState<string | undefined>(editing?.foodId ?? initialFoodId);
  const [recipeId, setRecipeId] = useState<string | undefined>(editing?.recipeId ?? initialRecipeId);
  const [mode, setMode] = useState<Mode>(editing?.quantity ? 'quantity' : editing?.portion ? 'portion' : 'none');
  const [portion, setPortion] = useState<PortionSize>(editing?.portion ?? 'medium');
  const [amount, setAmount] = useState<string>(editing?.quantity ? String(editing.quantity.amount) : '100');
  const [unit, setUnit] = useState<QuantityUnit>(editing?.quantity?.unit ?? 'g');
  const [servings, setServings] = useState<string>(String(editing?.servings ?? 1));
  const [slot, setSlot] = useState<MealSlot>(editing?.meal ?? meal ?? defaultMeal());
  const [day, setDay] = useState(editing?.date ?? date ?? isoDate(new Date()));
  const [brand, setBrand] = useState(false);

  const food = foodId ? lookup(foodId) : undefined;
  const recipe = recipes.find((r) => r.id === recipeId);
  const results = useMemo(() => (q.length >= 2 ? search(q, 25) : []), [q, search]);
  const recipeResults = recipes.filter((r) => !q || r.name.toLowerCase().includes(q.toLowerCase())).slice(0, 30);

  const quantity = mode === 'quantity' && Number(amount) > 0 ? { amount: Number(amount), unit } : undefined;
  const conversion = food && mode !== 'none' ? toGrams(quantity, food, mode === 'portion' ? portion : undefined, overrides(food.id)) : null;

  const save = async () => {
    const base = { id: editing?.id ?? uid('j'), date: day, meal: slot, createdAt: editing?.createdAt ?? nowIso() };
    let entry: JournalEntry;
    if (tab === 'food') {
      if (!food) return;
      entry = { ...base, kind: 'food', foodId: food.id, label: food.name, ...(quantity ? { quantity } : {}), ...(mode === 'portion' ? { portion } : {}) };
    } else {
      if (!recipe) return;
      entry = { ...base, kind: 'recipe', recipeId: recipe.id, label: recipe.name, servings: Math.max(0.25, Number(servings) || 1) };
    }
    await db.journal.put(entry);
    onClose();
  };

  return (
    <Sheet open onClose={onClose} title={editing ? 'Modifier l’entrée' : 'Ajouter au journal'}>
      {!editing && (
        <div className="tabs">
          <button className={tab === 'food' ? 'active' : ''} onClick={() => setTab('food')}>Aliment</button>
          <button className={tab === 'recipe' ? 'active' : ''} onClick={() => setTab('recipe')}>Recette</button>
        </div>
      )}

      {tab === 'food' && !food && brand && <BrandSearch initialQuery={q} onPicked={(id) => { setBrand(false); setFoodId(id); }} />}
      {tab === 'food' && !food && !brand && (
        <>
          <input className="input" autoFocus placeholder="Rechercher un aliment" value={q} onChange={(e) => setQ(e.target.value)} />
          <ul className="list">
            {results.map((f) => (
              <li key={f.id} className="list-item" onClick={() => setFoodId(f.id)} style={{ cursor: 'pointer' }}>
                <div className="grow">
                  <div>{f.name}</div>
                  <small className="muted">{f.subgroup}</small>
                </div>
              </li>
            ))}
          </ul>
          <button className="btn btn-sm" style={{ marginTop: 8 }} onClick={() => setBrand(true)}>Chercher un produit de marque</button>
        </>
      )}
      {tab === 'food' && food && (
        <div className="stack">
          <div className="row-between">
            <strong>{food.name}</strong>
            {!editing && !initialFoodId && <button className="btn btn-sm" onClick={() => setFoodId(undefined)}>Changer</button>}
          </div>
          <div>
            <span className="muted" style={{ fontSize: '0.85rem' }}>Quantité (facultative)</span>
            <div className="tabs" style={{ marginTop: 6 }}>
              <button className={mode === 'none' ? 'active' : ''} onClick={() => setMode('none')}>Sans quantité</button>
              <button className={mode === 'portion' ? 'active' : ''} onClick={() => setMode('portion')}>Portion</button>
              <button className={mode === 'quantity' ? 'active' : ''} onClick={() => setMode('quantity')}>Quantité</button>
            </div>
            {mode === 'none' && <p className="muted" style={{ fontSize: '0.88rem' }}>L’aliment apparaîtra comme source de nutriments, sans entrer dans les quantités estimées.</p>}
            {mode === 'portion' && (
              <div className="chips">
                {(['small', 'medium', 'large'] as PortionSize[]).map((p) => (
                  <button key={p} className={`chip${portion === p ? ' selected' : ''}`} onClick={() => setPortion(p)}>
                    {PORTION_LABEL[p]} (~{overrides(food.id)?.[p] ?? portionGrams(food)[p]} g)
                  </button>
                ))}
              </div>
            )}
            {mode === 'quantity' && (
              <div className="row">
                <input className="input" style={{ width: 110 }} type="number" min={0} step="any" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} aria-label="Quantité" />
                <select className="input" style={{ width: 'auto' }} value={unit} onChange={(e) => setUnit(e.target.value as QuantityUnit)} aria-label="Unité">
                  {(Object.keys(UNIT_LABEL) as QuantityUnit[]).map((u) => <option key={u} value={u}>{UNIT_LABEL[u]}</option>)}
                </select>
              </div>
            )}
            {conversion && !conversion.ok && (
              <p className="notice warn" style={{ marginTop: 8 }}>
                {conversion.reason === 'no-density' && 'Impossible de convertir ce volume en grammes pour cet aliment : l’entrée sera enregistrée sans quantité estimée. Utilise une portion ou des grammes.'}
                {conversion.reason === 'no-piece-weight' && 'La masse d’une pièce n’est pas connue pour cet aliment. Renseigne-la dans sa fiche, ou utilise une portion.'}
                {conversion.reason === 'invalid' && 'Quantité invalide.'}
              </p>
            )}
            {conversion?.ok && conversion.approximate && <small className="muted">≈ {Math.round(conversion.grams)} g (estimation)</small>}
          </div>
        </div>
      )}

      {tab === 'recipe' && !recipe && (
        <>
          <input className="input" placeholder="Rechercher une recette" value={q} onChange={(e) => setQ(e.target.value)} />
          <ul className="list">
            {recipeResults.map((r) => (
              <li key={r.id} className="list-item" style={{ cursor: 'pointer' }} onClick={() => setRecipeId(r.id)}>
                <div className="grow">{r.name}</div>
              </li>
            ))}
          </ul>
        </>
      )}
      {tab === 'recipe' && recipe && (
        <div className="stack">
          <div className="row-between">
            <strong>{recipe.name}</strong>
            {!editing && !initialRecipeId && <button className="btn btn-sm" onClick={() => setRecipeId(undefined)}>Changer</button>}
          </div>
          <label className="field">
            <span>Nombre de parts consommées (la recette fait {recipe.servings} part{recipe.servings > 1 ? 's' : ''})</span>
            <input className="input" type="number" min={0.25} step={0.25} value={servings} onChange={(e) => setServings(e.target.value)} />
          </label>
        </div>
      )}

      {(food || recipe) && (
        <div className="stack" style={{ marginTop: 12 }}>
          <div className="row">
            <label className="field" style={{ flex: 1 }}>
              <span>Repas</span>
              <select className="input" value={slot} onChange={(e) => setSlot(e.target.value as MealSlot)}>
                {(Object.keys(MEAL_LABEL) as MealSlot[]).map((m) => <option key={m} value={m}>{MEAL_LABEL[m]}</option>)}
              </select>
            </label>
            <label className="field" style={{ flex: 1 }}>
              <span>Date</span>
              <input className="input" type="date" value={day} onChange={(e) => setDay(e.target.value)} />
            </label>
          </div>
          <button className="btn btn-primary" onClick={save}>{editing ? 'Enregistrer' : 'Ajouter'}</button>
        </div>
      )}
    </Sheet>
  );
}
