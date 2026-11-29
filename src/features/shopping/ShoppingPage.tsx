import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, nowIso, uid } from '../../db/db';
import { STORAGE_LABEL, type PantryItem, type ShoppingItem, type StorageLocation } from '../../db/schema';
import { Empty, Icon, Sheet } from '../../ui/components';
import { useFoods } from '../../state/app';
import { AISLES, aisleFor } from './shoppingLogic';
import { formatQuantity, UNIT_LABEL } from '../../engine/units';
import type { Quantity, QuantityUnit } from '../../engine/types';
import { parseIngredientLine } from '../../engine/recipeParser';
import { bestMatch } from '../../data/foods';
import { expiringSoon, recipesForPantry } from './antiWaste';
import { isoDate } from '../../engine/averages';
import { guideFor } from '../../knowledge/foodGuides';

export function ShoppingPage() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('vue') ?? 'liste';
  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Courses et stocks</h1>
          <p>Liste de courses, placards, réfrigérateur et congélateur.</p>
        </div>
      </div>
      <div className="tabs">
        {[['liste', 'Liste de courses'], ['stocks', 'Mes stocks'], ['anti-gaspi', 'Anti-gaspi']].map(([id, label]) => (
          <button key={id} className={tab === id ? 'active' : ''} onClick={() => setParams({ vue: id }, { replace: true })}>{label}</button>
        ))}
      </div>
      {tab === 'liste' && <ShoppingList />}
      {tab === 'stocks' && <Pantry />}
      {tab === 'anti-gaspi' && <AntiWaste />}
    </div>
  );
}

function parseQuick(text: string, foods: ReturnType<typeof useFoods>['foods']) {
  const p = parseIngredientLine(text);
  const food = bestMatch(foods, p.name);
  const quantity: Quantity | undefined = p.quantity ?? (p.countHint ? { amount: p.countHint, unit: 'piece' } : undefined);
  return { name: p.name || text, foodId: food?.id, quantity, aisle: aisleFor(food?.subgroup, p.name) };
}

function ShoppingList() {
  const items = useLiveQuery(() => db.shopping.toArray(), [], [] as ShoppingItem[]);
  const { foods } = useFoods();
  const [text, setText] = useState('');
  const [priceFor, setPriceFor] = useState<ShoppingItem | null>(null);

  const grouped = useMemo(() => {
    const m = new Map<string, ShoppingItem[]>();
    for (const i of [...items].sort((a, b) => Number(a.checked) - Number(b.checked) || a.name.localeCompare(b.name, 'fr'))) m.set(i.aisle, [...(m.get(i.aisle) ?? []), i]);
    return [...m.entries()].sort(([a], [b]) => AISLES.indexOf(a) - AISLES.indexOf(b));
  }, [items]);
  const budget = items.reduce((a, i) => a + (i.price ?? 0), 0);
  const priced = items.filter((i) => i.price !== undefined).length;

  const add = async () => {
    if (!text.trim()) return;
    const p = parseQuick(text.trim(), foods);
    await db.shopping.put({ id: uid('s'), ...p, checked: false, createdAt: nowIso() });
    setText('');
  };

  const moveCheckedToPantry = async () => {
    const checked = items.filter((i) => i.checked);
    const today = isoDate(new Date());
    await db.pantry.bulkPut(checked.map((i) => ({ id: uid('k'), name: i.name, foodId: i.foodId, location: (i.aisle === 'Surgelés' ? 'freezer' : ['Fruits et légumes', 'Frais végétal'].includes(i.aisle) ? 'fridge' : 'pantry') as StorageLocation, quantity: i.quantity, purchasedAt: today, createdAt: nowIso() })));
    const pricesToSave = checked.filter((i) => i.price !== undefined);
    await db.prices.bulkPut(pricesToSave.map((i) => ({ id: uid('pr'), productName: i.name, foodId: i.foodId, price: i.price!, quantity: i.quantity, date: today })));
    if (pricesToSave.length) await db.expenses.put({ id: uid('e'), date: today, amount: Math.round(pricesToSave.reduce((a, i) => a + i.price!, 0) * 100) / 100, note: 'Courses (liste)' });
    await db.shopping.bulkDelete(checked.map((i) => i.id));
  };

  return (
    <div className="stack">
      <div className="row">
        <input className="input" style={{ flex: 1 }} placeholder="Ajouter (ex. 500 g de pois chiches)" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} aria-label="Ajouter un produit" />
        <button className="btn btn-primary" onClick={add}><Icon name="plus" size={18} /></button>
      </div>
      <div className="row">
        <Link to="/planning" className="btn btn-sm"><Icon name="calendar" size={16} /> Générer depuis le planning</Link>
        {items.some((i) => i.checked) && <button className="btn btn-sm" onClick={moveCheckedToPantry}>Ranger les produits cochés dans mes stocks</button>}
        {items.length > 0 && <button className="btn btn-sm btn-ghost" onClick={() => confirm('Vider la liste ?') && db.shopping.clear()}>Vider</button>}
      </div>
      {items.length === 0 ? (
        <div className="card"><Empty emoji="🛒" title="Ta liste est vide">Ajoute des produits ou génère la liste depuis ton planning ou une recette.</Empty></div>
      ) : (
        grouped.map(([aisle, list]) => (
          <section key={aisle} className="card">
            <h3>{aisle}</h3>
            <ul className="list">
              {list.map((i) => (
                <li key={i.id} className="list-item">
                  <label className="checkbox grow">
                    <input type="checkbox" checked={i.checked} onChange={(e) => db.shopping.update(i.id, { checked: e.target.checked })} />
                    <span style={{ textDecoration: i.checked ? 'line-through' : undefined, opacity: i.checked ? 0.55 : 1 }}>
                      {i.name}
                      {i.quantity && <small className="muted"> · {formatQuantity(i.quantity)}</small>}
                    </span>
                  </label>
                  <button className="chip" onClick={() => setPriceFor(i)}>{i.price !== undefined ? `${i.price.toFixed(2)} €` : '+ prix'}</button>
                  <button className="icon-btn" onClick={() => db.shopping.delete(i.id)} aria-label={`Retirer ${i.name}`}><Icon name="trash" size={16} /></button>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
      {priced > 0 && <p className="muted">Budget prévisionnel : <strong>{budget.toFixed(2)} €</strong> pour {priced} produit{priced > 1 ? 's' : ''} chiffré{priced > 1 ? 's' : ''} sur {items.length}.</p>}
      {priceFor && <PriceSheet item={priceFor} onClose={() => setPriceFor(null)} />}
    </div>
  );
}

function PriceSheet({ item, onClose }: { item: ShoppingItem; onClose: () => void }) {
  const [price, setPrice] = useState(item.price?.toString() ?? '');
  const last = useLiveQuery(() => db.prices.where('productName').equals(item.name).reverse().sortBy('date'), [item.name], []);
  return (
    <Sheet open onClose={onClose} title={`Prix · ${item.name}`}>
      <label className="field"><span>Prix payé ou prévu (€)</span><input className="input" type="number" min={0} step="0.01" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} autoFocus /></label>
      {last.length > 0 && <p className="muted">Dernier prix enregistré : {last[0].price.toFixed(2)} € le {new Date(last[0].date).toLocaleDateString('fr-FR')}{last[0].store ? ` (${last[0].store})` : ''}.</p>}
      <button className="btn btn-primary" onClick={async () => { await db.shopping.update(item.id, { price: price === '' ? undefined : Math.max(0, Number(price)) }); onClose(); }}>Enregistrer</button>
    </Sheet>
  );
}

function Pantry() {
  const items = useLiveQuery(() => db.pantry.toArray(), [], [] as PantryItem[]);
  const [editing, setEditing] = useState<PantryItem | null>(null);
  const today = isoDate(new Date());
  return (
    <div className="stack">
      <button className="btn btn-primary" style={{ alignSelf: 'flex-start' }} onClick={() => setEditing({ id: uid('k'), name: '', location: 'pantry', createdAt: nowIso() })}><Icon name="plus" size={18} /> Ajouter un produit</button>
      {(['fridge', 'pantry', 'freezer'] as StorageLocation[]).map((loc) => {
        const list = items.filter((i) => i.location === loc).sort((a, b) => (a.bestBefore ?? '9').localeCompare(b.bestBefore ?? '9'));
        return (
          <section key={loc} className="card">
            <h3>{STORAGE_LABEL[loc]} <small className="muted">({list.length})</small></h3>
            {list.length === 0 ? <p className="muted">Rien d’enregistré.</p> : (
              <ul className="list">
                {list.map((i) => (
                  <li key={i.id} className="list-item" onClick={() => setEditing(i)} style={{ cursor: 'pointer' }}>
                    <div className="grow">
                      <div>{i.name}</div>
                      <small className="muted">
                        {[i.quantity ? formatQuantity(i.quantity) : i.approxLevel ? { plenty: 'en quantité', some: 'un peu', low: 'presque fini' }[i.approxLevel] : null, i.bestBefore ? `à consommer avant le ${new Date(i.bestBefore + 'T12:00').toLocaleDateString('fr-FR')}` : null].filter(Boolean).join(' · ')}
                      </small>
                    </div>
                    {i.bestBefore && i.bestBefore <= today && <span className="chip chip-sun">à utiliser</span>}
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
      {editing && <PantrySheet item={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function PantrySheet({ item, onClose }: { item: PantryItem; onClose: () => void }) {
  const [p, setP] = useState(item);
  const { foods } = useFoods();
  const exists = useLiveQuery(() => db.pantry.get(item.id), [item.id]);
  return (
    <Sheet open onClose={onClose} title={exists ? 'Modifier le produit' : 'Ajouter aux stocks'}>
      <label className="field"><span>Produit</span><input className="input" value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} autoFocus /></label>
      <label className="field"><span>Emplacement</span>
        <select className="input" value={p.location} onChange={(e) => setP({ ...p, location: e.target.value as StorageLocation })}>
          {(Object.keys(STORAGE_LABEL) as StorageLocation[]).map((l) => <option key={l} value={l}>{STORAGE_LABEL[l]}</option>)}
        </select>
      </label>
      <div className="row">
        <label className="field" style={{ flex: 1 }}><span>Quantité (facultative)</span><input className="input" type="number" min={0} step="any" value={p.quantity?.amount ?? ''} onChange={(e) => setP({ ...p, quantity: e.target.value ? { amount: Number(e.target.value), unit: p.quantity?.unit ?? 'g' } : undefined })} /></label>
        <label className="field"><span>Unité</span>
          <select className="input" value={p.quantity?.unit ?? 'g'} onChange={(e) => p.quantity && setP({ ...p, quantity: { ...p.quantity, unit: e.target.value as QuantityUnit } })}>
            {(Object.keys(UNIT_LABEL) as QuantityUnit[]).map((u) => <option key={u} value={u}>{UNIT_LABEL[u]}</option>)}
          </select>
        </label>
      </div>
      {!p.quantity && (
        <div className="chips" style={{ marginBottom: 12 }}>
          {(['plenty', 'some', 'low'] as const).map((l) => <button key={l} className={`chip${p.approxLevel === l ? ' selected' : ''}`} onClick={() => setP({ ...p, approxLevel: l })}>{{ plenty: 'En quantité', some: 'Un peu', low: 'Presque fini' }[l]}</button>)}
        </div>
      )}
      <div className="row">
        <label className="field" style={{ flex: 1 }}><span>Date d’achat (facultative)</span><input className="input" type="date" value={p.purchasedAt ?? ''} onChange={(e) => setP({ ...p, purchasedAt: e.target.value || undefined })} /></label>
        <label className="field" style={{ flex: 1 }}><span>Date limite (facultative)</span><input className="input" type="date" value={p.bestBefore ?? ''} onChange={(e) => setP({ ...p, bestBefore: e.target.value || undefined })} /></label>
      </div>
      <div className="row">
        <button className="btn btn-primary" disabled={!p.name.trim()} onClick={async () => { await db.pantry.put({ ...p, name: p.name.trim(), foodId: p.foodId ?? bestMatch(foods, p.name)?.id }); onClose(); }}>Enregistrer</button>
        {exists && <button className="btn btn-danger" onClick={async () => { await db.pantry.delete(p.id); onClose(); }}>Retirer (consommé)</button>}
      </div>
    </Sheet>
  );
}

function AntiWaste() {
  const pantry = useLiveQuery(() => db.pantry.toArray(), [], [] as PantryItem[]);
  const recipes = useLiveQuery(() => db.recipes.toArray(), [], []);
  const { lookup } = useFoods();
  const today = isoDate(new Date());
  const soon = expiringSoon(pantry, today, 3);
  const suggestions = recipesForPantry(recipes, pantry, soon).slice(0, 8);
  return (
    <div className="stack">
      <section className="card">
        <h2>À utiliser prochainement</h2>
        {soon.length === 0 ? <p className="muted">Aucun produit n’arrive à sa date limite dans les 3 prochains jours. Ajoute des dates limites dans « Mes stocks » pour en profiter.</p> : (
          <ul className="list">
            {soon.map((p) => {
              const food = p.foodId ? lookup(p.foodId) : undefined;
              const g = guideFor(food?.subgroup, food?.name ?? p.name);
              return (
                <li key={p.id} className="list-item" style={{ alignItems: 'flex-start' }}>
                  <div className="grow">
                    <strong>{p.name}</strong> <span className="chip chip-sun">{p.bestBefore! < today ? 'date dépassée' : `avant le ${new Date(p.bestBefore! + 'T12:00').toLocaleDateString('fr-FR')}`}</span>
                    {g && <p className="muted" style={{ fontSize: '0.88rem', margin: '4px 0 0' }}>Conservation : {g.storage}</p>}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <p className="muted" style={{ fontSize: '0.85rem' }}>Une date « à consommer de préférence avant » dépassée ne signifie pas que le produit est impropre : observe, sens, goûte. Les dates « à consommer jusqu’au » doivent être respectées.</p>
      </section>
      <section className="card">
        <h2>Recettes avec ce que tu as</h2>
        {suggestions.length === 0 ? <p className="muted">Ajoute des produits à tes stocks pour obtenir des idées.</p> : (
          <ul className="list">
            {suggestions.map((s) => (
              <li key={s.recipe.id} className="list-item">
                <Link to={`/recettes/${s.recipe.id}`} className="grow">
                  <div>{s.recipe.name}</div>
                  <small className="muted">Utilise : {s.uses.join(', ')}{s.missing ? ` · ${s.missing} ingrédient${s.missing > 1 ? 's' : ''} à prévoir` : ' · tout est disponible'}</small>
                </Link>
                {s.urgent.length > 0 && <span className="chip chip-sun">prioritaire</span>}
              </li>
            ))}
          </ul>
        )}
        <Link to="/assistant?mode=restes" className="btn btn-sm" style={{ marginTop: 8 }}><Icon name="spark" size={16} /> Demander une idée à l’assistant</Link>
      </section>
      <section className="card">
        <h2>Bases pour valoriser les restes</h2>
        <ul>
          <li><strong>Bouillon d’épluchures</strong> : fanes, pelures d’oignon et parures de légumes propres, 45 min à frémir, puis filtrer.</li>
          <li><strong>Pesto de fanes</strong> : fanes de carottes ou de radis, huile, ail, graines ou oléagineux, citron.</li>
          <li><strong>Soupe ou velouté</strong> : légumes fatigués + une poignée de lentilles corail pour l’onctuosité.</li>
          <li><strong>Riz sauté</strong> : riz de la veille, légumes émincés, tofu, sauce soja.</li>
          <li><strong>Banane très mûre</strong> : congelée en rondelles pour smoothies, ou écrasée dans un gâteau à la place d’un liant.</li>
          <li><strong>Pain rassis</strong> : chapelure, croûtons, pain perdu végétal à la boisson soja.</li>
        </ul>
      </section>
    </div>
  );
}
