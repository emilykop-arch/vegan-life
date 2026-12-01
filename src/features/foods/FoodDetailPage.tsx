import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { useFoods } from '../../state/app';
import { InsightCard, Icon } from '../../ui/components';
import { nutrientsByCategory, type NutrientCategory } from '../../engine/nutrients';
import { analyzeMeal } from '../../engine/analysis';
import { foodTags } from '../../engine/foodTags';
import { guideFor } from '../../knowledge/foodGuides';
import { displayValue } from './FoodsPage';
import { portionGrams, PORTION_LABEL } from '../../engine/units';
import { db } from '../../db/db';
import type { PortionSize } from '../../engine/types';
import { AddToJournalSheet } from '../nutritrack/AddToJournalSheet';

const CAT_LABEL: Record<NutrientCategory, string> = { macro: 'Macronutriments et fibres', 'fatty-acid': 'Acides gras', mineral: 'Minéraux', vitamin: 'Vitamines' };

const TAG_LABEL: Record<string, string> = {
  'source-vitC': 'Source de vitamine C', 'source-iron': 'Source de fer', 'source-zinc': 'Source de zinc', 'source-calcium': 'Source de calcium',
  'source-magnesium': 'Source de magnésium', 'source-iodine': 'Source d’iode', 'source-selenium': 'Source de sélénium', 'source-vitA': 'Source de vitamine A',
  'source-b9': 'Source de folates', 'source-b12': 'Source de vitamine B12', 'source-vitD': 'Source de vitamine D', 'source-omega3': 'Source d’oméga-3 (ALA)', 'source-fiber': 'Source de fibres',
  'protein-family': 'Famille riche en protéines', 'phytate-rich': 'Famille riche en phytates', fermented: 'Fermenté', sprouted: 'Germé', 'oxalate-rich': 'Riche en oxalates',
  'low-oxalate-greens': 'Pauvre en oxalates', fortified: 'Enrichi', algae: 'Algue', 'polyphenol-drink': 'Riche en polyphénols',
};

export function FoodDetailPage() {
  const { id = '' } = useParams();
  const foodId = decodeURIComponent(id);
  const { lookup, ready } = useFoods();
  const food = lookup(foodId);
  const override = useLiveQuery(() => db.foodOverrides.get(foodId), [foodId]);
  const custom = useLiveQuery(() => db.customFoods.get(foodId), [foodId]);
  const [adding, setAdding] = useState(false);

  if (!ready) return <p className="muted">Chargement…</p>;
  if (!food) return <p>Aliment introuvable. <Link to="/aliments">Retour aux aliments</Link></p>;

  const tags = [...foodTags(food)].filter((t) => TAG_LABEL[t]);
  const insights = analyzeMeal([{ food }], { includeSuggestions: false });
  const guide = guideFor(food.subgroup, food.name);
  const defaults = portionGrams(food);

  const savePortion = async (size: PortionSize, grams: number) => {
    await db.foodOverrides.put({ ...(override ?? { foodId }), foodId, portions: { ...(override?.portions ?? {}), [size]: grams } });
  };
  const savePiece = async (grams: number | undefined) => {
    await db.foodOverrides.put({ ...(override ?? { foodId }), foodId, pieceGrams: grams });
  };

  return (
    <div>
      <Link to="/aliments" className="btn btn-ghost btn-sm"><Icon name="arrowLeft" size={16} /> Aliments</Link>
      <div className="page-header">
        <div>
          <h1>{food.name}</h1>
          <p>{[food.group, food.subgroup].filter(Boolean).join(' · ')}{'sci' in food && food.sci ? ` · ${food.sci}` : ''}</p>
        </div>
        <button className="btn btn-primary" onClick={() => setAdding(true)}><Icon name="plus" size={18} /> Ajouter au journal</button>
      </div>
      {'check' in food && Boolean(food.check) && <p className="notice warn">Produit transformé classé végétal automatiquement d’après son nom : vérifie la liste d’ingrédients des produits que tu achètes.</p>}
      {tags.length > 0 && (
        <div className="chips" style={{ margin: '12px 0' }}>
          {tags.map((t) => <span key={t} className={`chip ${t.startsWith('source') ? 'chip-green' : 'chip-info'}`}>{TAG_LABEL[t]}</span>)}
        </div>
      )}

      <div className="grid grid-2">
        <section className="card">
          <h2>Composition pour 100 g</h2>
          {(['macro', 'fatty-acid', 'mineral', 'vitamin'] as NutrientCategory[]).map((cat) => (
            <div key={cat} style={{ marginBottom: 12 }}>
              <h3>{CAT_LABEL[cat]}</h3>
              <table className="table">
                <tbody>
                  {nutrientsByCategory(cat).map((n) => (
                    <tr key={n.id}>
                      <td><Link to={`/nutritrack/${n.id}`}>{n.label}</Link></td>
                      <td className="num">{displayValue(food, n.id)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
          <small className="muted">
            {food.source === 'ciqual' ? 'Source : Anses, table CIQUAL 2025. « — » : donnée absente de la table, non complétée.' : food.source === 'usda' ? `Source : USDA, table SR28 (aliment absent de CIQUAL ; fiche d’origine « ${(food as { sci?: string }).sci ?? ''} »). « — » : donnée absente de la table (l’iode n’y est pas mesuré), non complétée.` : custom?.sourceRef ? <>Source : <a href={custom.sourceRef} target="_blank" rel="noreferrer">Open Food Facts</a>{custom.sourceUpdatedAt ? `, mise à jour du ${new Date(custom.sourceUpdatedAt).toLocaleDateString('fr-FR')}` : ''}.</> : 'Aliment saisi par toi.'}
          </small>
        </section>

        <div className="stack">
          {insights.length > 0 && (
            <section className="card stack">
              <h2>Biodisponibilité</h2>
              {insights.map((i) => <InsightCard key={i.id} insight={i} />)}
            </section>
          )}
          {guide && (
            <section className="card">
              <h2>En cuisine · {guide.family}</h2>
              <h3>Utilisation</h3>
              <p>{guide.kitchen}</p>
              <h3>Préparation</h3>
              <p>{guide.preparation}</p>
              <h3>Conservation</h3>
              <p>{guide.storage}</p>
              <h3>Substitutions</h3>
              <p>{guide.substitutions}</p>
            </section>
          )}
          <section className="card">
            <h2>Mes portions</h2>
            <p className="muted">Repères indicatifs de l’application, à ajuster selon tes habitudes. Ils servent quand tu ne pèses pas.</p>
            {(['small', 'medium', 'large'] as PortionSize[]).map((s) => (
              <label key={s} className="row-between" style={{ marginBottom: 8 }}>
                <span>{PORTION_LABEL[s]}</span>
                <span className="row">
                  <input className="input" style={{ width: 90 }} type="number" min={0} step="any" defaultValue={override?.portions?.[s] ?? defaults[s]} onBlur={(e) => Number(e.target.value) > 0 && savePortion(s, Number(e.target.value))} aria-label={`${PORTION_LABEL[s]} en grammes`} /> g
                </span>
              </label>
            ))}
            <label className="row-between">
              <span>Masse d’une pièce (si pertinent)</span>
              <span className="row">
                <input className="input" style={{ width: 90 }} type="number" min={0} step="any" defaultValue={override?.pieceGrams ?? food.pieceGrams ?? ''} onBlur={(e) => savePiece(Number(e.target.value) > 0 ? Number(e.target.value) : undefined)} aria-label="Masse d’une pièce en grammes" /> g
              </span>
            </label>
          </section>
          {custom && (
            <button className="btn btn-danger" onClick={async () => { if (confirm('Supprimer cet aliment de ta liste ?')) { await db.customFoods.delete(foodId); history.back(); } }}>
              <Icon name="trash" size={18} /> Supprimer cet aliment
            </button>
          )}
        </div>
      </div>
      {adding && <AddToJournalSheet onClose={() => setAdding(false)} initialFoodId={food.id} />}
    </div>
  );
}
