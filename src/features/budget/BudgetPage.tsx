import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, uid } from '../../db/db';
import type { Expense, PriceRecord, Recipe } from '../../db/schema';
import { useFoods, useSetting } from '../../state/app';
import { Empty, Icon } from '../../ui/components';
import { isoDate } from '../../engine/averages';
import { UNIT_LABEL, formatQuantity } from '../../engine/units';
import type { QuantityUnit } from '../../engine/types';
import { normalize } from '../../data/foods';
import { estimateRecipeCost, formatUnitPrice, monthKey, spendingByMonth, unitPrice } from './costLogic';

type Tab = 'prix' | 'depenses' | 'recettes';
const UNITS: QuantityUnit[] = ['g', 'kg', 'ml', 'cl', 'l', 'piece'];
const euro = (n: number) => n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });
const monthLabel = (m: string) => new Date(m + '-15T12:00').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });

export function BudgetPage() {
  const [tab, setTab] = useState<Tab>('prix');
  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Budget</h1>
          <p>Tes prix, tes dépenses et le coût estimé de tes recettes, à partir de ce que tu saisis.</p>
        </div>
      </div>
      <div className="tabs" role="tablist">
        {([['prix', 'Prix'], ['depenses', 'Dépenses'], ['recettes', 'Coût des recettes']] as [Tab, string][]).map(([id, l]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'active' : ''} onClick={() => setTab(id)}>{l}</button>
        ))}
      </div>
      {tab === 'prix' && <PricesTab />}
      {tab === 'depenses' && <ExpensesTab />}
      {tab === 'recettes' && <RecipeCostTab />}
    </div>
  );
}

function PricesTab() {
  const prices = useLiveQuery(() => db.prices.orderBy('date').reverse().toArray(), [], [] as PriceRecord[]);
  const { search } = useFoods();
  const [form, setForm] = useState({ productName: '', brand: '', store: '', price: '', amount: '', unit: 'g' as QuantityUnit, date: isoDate(new Date()), foodId: '' });
  const matches = form.productName.length > 2 && !form.foodId ? search(form.productName, 5) : [];

  const add = async () => {
    const price = parseFloat(form.price.replace(',', '.'));
    const amount = parseFloat(form.amount.replace(',', '.'));
    if (!form.productName.trim() || !(price >= 0)) return;
    await db.prices.put({ id: uid('pr'), productName: form.productName.trim(), brand: form.brand.trim() || undefined, store: form.store.trim() || undefined, price, quantity: amount > 0 ? { amount, unit: form.unit } : undefined, date: form.date, foodId: form.foodId || undefined });
    setForm({ ...form, productName: '', brand: '', price: '', amount: '', foodId: '' });
  };

  // Regroupement par produit, trié par prix unitaire croissant (comparaison entre marques et magasins).
  const groups = useMemo(() => {
    const m = new Map<string, PriceRecord[]>();
    for (const p of prices) {
      const k = p.foodId ?? normalize(p.productName);
      m.set(k, [...(m.get(k) ?? []), p]);
    }
    return [...m.values()].map((list) => list.sort((a, b) => (unitPrice(a)?.perUnit ?? Infinity) - (unitPrice(b)?.perUnit ?? Infinity)));
  }, [prices]);

  return (
    <div className="stack">
      <section className="card">
        <h2 style={{ marginTop: 0 }}>Noter un prix</h2>
        <div className="grid grid-2">
          <label className="field"><span>Produit</span><input className="input" value={form.productName} onChange={(e) => setForm({ ...form, productName: e.target.value, foodId: '' })} placeholder="Lentilles corail" /></label>
          <label className="field"><span>Marque (facultatif)</span><input className="input" value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} /></label>
          <label className="field"><span>Magasin (facultatif)</span><input className="input" value={form.store} onChange={(e) => setForm({ ...form, store: e.target.value })} /></label>
          <label className="field"><span>Date</span><input className="input" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></label>
          <label className="field"><span>Prix payé (€)</span><input className="input" inputMode="decimal" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} placeholder="2,49" /></label>
          <div className="field"><span>Quantité achetée</span>
            <div className="row" style={{ flexWrap: 'nowrap' }}>
              <input className="input" inputMode="decimal" style={{ flex: 1 }} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} placeholder="500" aria-label="Quantité" />
              <select className="input" style={{ width: 100 }} value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value as QuantityUnit })} aria-label="Unité">{UNITS.map((u) => <option key={u} value={u}>{UNIT_LABEL[u]}</option>)}</select>
            </div>
          </div>
        </div>
        {matches.length > 0 && (
          <div className="chips" style={{ marginBottom: 10 }}>
            <small className="muted">Lier à un aliment (pour estimer le coût des recettes) :</small>
            {matches.map((f) => <button key={f.id} className="chip" onClick={() => setForm({ ...form, foodId: f.id })}>{f.name}</button>)}
          </div>
        )}
        {form.foodId && <p className="muted" style={{ fontSize: '0.85rem' }}>Lié à l’aliment de référence. <button className="btn-ghost" style={{ border: 0, background: 'none', color: 'var(--primary)', cursor: 'pointer' }} onClick={() => setForm({ ...form, foodId: '' })}>Retirer</button></p>}
        <button className="btn btn-primary" onClick={add} disabled={!form.productName.trim() || !form.price}><Icon name="plus" size={18} /> Enregistrer</button>
      </section>

      {groups.length === 0 ? <Empty emoji="🏷️" title="Aucun prix enregistré">Note les prix de tes achats courants pour comparer les marques et estimer le coût de tes recettes.</Empty> : groups.map((list) => (
        <section key={list[0].id} className="card">
          <h3 style={{ marginTop: 0 }}>{list[0].productName}</h3>
          <ul className="list">
            {list.map((p, i) => (
              <li key={p.id} className="list-item">
                <div className="grow">
                  <strong>{formatUnitPrice(p)}</strong>{i === 0 && list.length > 1 && unitPrice(p) && <span className="chip chip-green" style={{ marginLeft: 6 }}>Prix unitaire le plus bas</span>}
                  <div className="muted" style={{ fontSize: '0.85rem' }}>{euro(p.price)}{p.quantity ? ` les ${formatQuantity(p.quantity)}` : ''}{p.brand ? ` · ${p.brand}` : ''}{p.store ? ` · ${p.store}` : ''} · {new Date(p.date + 'T12:00').toLocaleDateString('fr-FR')}</div>
                </div>
                <button className="icon-btn" onClick={() => db.prices.delete(p.id)} aria-label="Supprimer ce prix"><Icon name="trash" size={16} /></button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function ExpensesTab() {
  const expenses = useLiveQuery(() => db.expenses.orderBy('date').reverse().toArray(), [], [] as Expense[]);
  const [budget, setBudget] = useSetting<number | null>('monthly-budget', null);
  const [form, setForm] = useState({ amount: '', store: '', date: isoDate(new Date()), note: '' });
  const months = spendingByMonth(expenses);
  const current = monthKey(isoDate(new Date()));
  const spentNow = months.find((m) => m.month === current)?.total ?? 0;

  const add = async () => {
    const amount = parseFloat(form.amount.replace(',', '.'));
    if (!(amount > 0)) return;
    await db.expenses.put({ id: uid('ex'), amount, date: form.date, store: form.store.trim() || undefined, note: form.note.trim() || undefined });
    setForm({ ...form, amount: '', note: '' });
  };

  return (
    <div className="stack">
      <section className="card">
        <h2 style={{ marginTop: 0 }}>{monthLabel(current)}</h2>
        <p style={{ fontSize: '1.6rem', margin: '4px 0' }} className="value">{euro(spentNow)}</p>
        {budget ? (
          <>
            <div className="bar" aria-hidden="true"><span style={{ width: `${Math.min(100, (spentNow / budget) * 100)}%` }} /></div>
            <p className="muted" style={{ fontSize: '0.9rem' }}>Budget prévu : {euro(budget)} · {spentNow <= budget ? `reste ${euro(budget - spentNow)}` : `dépassé de ${euro(spentNow - budget)}`}</p>
          </>
        ) : <p className="muted" style={{ fontSize: '0.9rem' }}>Aucun budget mensuel défini (facultatif).</p>}
        <label className="field" style={{ maxWidth: 240 }}>
          <span>Budget mensuel courses (facultatif, €)</span>
          <input className="input" inputMode="decimal" defaultValue={budget ?? ''} key={budget ?? 'none'} onBlur={(e) => { const v = parseFloat(e.target.value.replace(',', '.')); setBudget(v > 0 ? v : null); }} />
        </label>
      </section>
      <section className="card">
        <h2 style={{ marginTop: 0 }}>Ajouter une dépense</h2>
        <div className="grid grid-2">
          <label className="field"><span>Montant (€)</span><input className="input" inputMode="decimal" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></label>
          <label className="field"><span>Date</span><input className="input" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></label>
          <label className="field"><span>Magasin</span><input className="input" value={form.store} onChange={(e) => setForm({ ...form, store: e.target.value })} /></label>
          <label className="field"><span>Note</span><input className="input" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></label>
        </div>
        <button className="btn btn-primary" onClick={add} disabled={!form.amount}><Icon name="plus" size={18} /> Ajouter</button>
      </section>
      {months.length > 0 && (
        <section className="card">
          <h2 style={{ marginTop: 0 }}>Par mois</h2>
          <ul className="list">{months.map((m) => <li key={m.month} className="list-item"><span className="grow" style={{ textTransform: 'capitalize' }}>{monthLabel(m.month)}</span><span className="value">{euro(m.total)}</span></li>)}</ul>
        </section>
      )}
      {expenses.length > 0 && (
        <section className="card">
          <h2 style={{ marginTop: 0 }}>Dernières dépenses</h2>
          <ul className="list">
            {expenses.slice(0, 30).map((e) => (
              <li key={e.id} className="list-item">
                <div className="grow">{euro(e.amount)}<div className="muted" style={{ fontSize: '0.85rem' }}>{new Date(e.date + 'T12:00').toLocaleDateString('fr-FR')}{e.store ? ` · ${e.store}` : ''}{e.note ? ` · ${e.note}` : ''}</div></div>
                <button className="icon-btn" onClick={() => db.expenses.delete(e.id)} aria-label="Supprimer cette dépense"><Icon name="trash" size={16} /></button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function RecipeCostTab() {
  const recipes = useLiveQuery(() => db.recipes.orderBy('name').toArray(), [], [] as Recipe[]);
  const prices = useLiveQuery(() => db.prices.toArray(), [], [] as PriceRecord[]);
  const rows = recipes.map((r) => ({ r, c: estimateRecipeCost(r, prices) })).sort((a, b) => (a.c.total === null ? 1 : 0) - (b.c.total === null ? 1 : 0) || (a.c.total ?? 0) / a.r.servings - (b.c.total ?? 0) / b.r.servings);
  if (!prices.length) return <Empty emoji="🧾" title="Pas encore de prix">Le coût des recettes est estimé uniquement à partir des prix que tu notes dans l’onglet Prix.</Empty>;
  return (
    <div className="stack">
      <p className="notice">Estimation partielle : seuls les ingrédients quantifiés dont tu as noté un prix (dans la même unité de base) sont comptés. Le nombre d’ingrédients pris en compte est indiqué.</p>
      <ul className="list">
        {rows.map(({ r, c }) => (
          <li key={r.id} className="list-item">
            <Link to={`/recettes/${r.id}`} className="grow">{r.name}</Link>
            {c.total === null ? <small className="muted">aucun prix connu</small> : (
              <span style={{ textAlign: 'right' }}>
                <span className="value">{c.priced < c.count ? '≥ ' : '≈ '}{euro(c.total / r.servings)}</span> <small className="muted">/ part</small>
                <div className="muted" style={{ fontSize: '0.78rem' }}>{c.priced}/{c.count} ingrédients chiffrés</div>
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
