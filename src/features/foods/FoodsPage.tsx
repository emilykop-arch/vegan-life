import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useFoods } from '../../state/app';
import { Icon, Sheet, formatAmount } from '../../ui/components';
import { NUTRIENTS, NUTRIENT_IDS, type NutrientId } from '../../engine/nutrients';
import { decodeValue } from '../../engine/values';
import type { RefFood } from '../../data/foods';
import { BarcodeLookup } from './BarcodeLookup';
import { BrandSearch } from './BrandSearch';

const FAMILIES: { id: string; label: string; match: (f: RefFood) => boolean }[] = [
  { id: 'legumineuses', label: 'Légumineuses', match: (f) => f.subgroup === 'légumineuses' },
  { id: 'cereales', label: 'Céréales', match: (f) => ['pâtes, riz et céréales', 'farines', 'pains et assimilés'].includes(f.subgroup ?? '') },
  { id: 'oleagineux', label: 'Oléagineux et graines', match: (f) => f.subgroup === 'fruits à coque et graines oléagineuses' },
  { id: 'fruits', label: 'Fruits', match: (f) => f.subgroup === 'fruits' },
  { id: 'legumes', label: 'Légumes', match: (f) => f.subgroup === 'légumes' || f.subgroup === 'pommes de terre et autres tubercules' },
  { id: 'transformes', label: 'Produits végétaux transformés', match: (f) => ['ingrédients pour végétariens', 'tartinables végétariens', 'plats composés', 'charcuteries et alternatives végétales'].includes(f.subgroup ?? '') },
  { id: 'alternatives', label: 'Alternatives végétales', match: (f) => /alternatives végétales/.test(f.subgroup ?? '') || /^boisson (à l|au|végétale)/i.test(f.name) },
  { id: 'epices', label: 'Épices et aromates', match: (f) => ['épices', 'herbes', 'condiments'].includes(f.subgroup ?? '') },
  { id: 'algues', label: 'Algues', match: (f) => f.subgroup === 'algues' },
  { id: 'huiles', label: 'Huiles', match: (f) => f.subgroup === 'huiles et graisses végétales' },
  { id: 'perso', label: 'Mes aliments', match: (f) => f.source === 'off' || f.source === 'custom' },
];

const SORTABLE: NutrientId[] = ['protein', 'fiber', 'iron', 'calcium', 'zinc', 'magnesium', 'iodine', 'selenium', 'potassium', 'vitC', 'b9', 'vitE', 'vitK1', 'ala', 'vitA', 'b12'];

export function FoodsPage() {
  const { foods, ready, search } = useFoods();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const family = params.get('famille') ?? '';
  const sortBy = (params.get('tri') as NutrientId | null) ?? null;
  const [compare, setCompare] = useState<string[]>([]);
  const [showBarcode, setShowBarcode] = useState(false);
  const [showBrand, setShowBrand] = useState(false);
  const nav = useNavigate();

  const setParam = (k: string, v: string) => {
    const p = new URLSearchParams(params);
    if (v) p.set(k, v);
    else p.delete(k);
    setParams(p, { replace: true });
  };

  const results = useMemo(() => {
    let list = q ? search(q, 300) : foods;
    const fam = FAMILIES.find((f) => f.id === family);
    if (fam) list = list.filter(fam.match);
    if (sortBy) {
      list = list
        .filter((f) => decodeValue(f.n[sortBy]).kind === 'value')
        .sort((a, b) => (decodeValue(b.n[sortBy]) as { v: number }).v - (decodeValue(a.n[sortBy]) as { v: number }).v);
    } else if (!q) list = [...list].sort((a, b) => a.name.localeCompare(b.name, 'fr'));
    return list.slice(0, 120);
  }, [foods, q, family, sortBy, search]);

  const toggleCompare = (id: string) => setCompare((c) => (c.includes(id) ? c.filter((x) => x !== id) : c.length >= 4 ? c : [...c, id]));

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Aliments</h1>
          <p>{ready ? `${foods.length} aliments végétaux · table CIQUAL 2025 (Anses)` : 'Chargement de la table…'}</p>
        </div>
        <div className="row">
          <button className="btn btn-primary" onClick={() => setShowBrand(true)}>
            <Icon name="search" size={18} /> Produit de marque
          </button>
          <button className="btn" onClick={() => setShowBarcode(true)}>
            <Icon name="camera" size={18} /> Code-barres
          </button>
        </div>
      </div>

      <div className="search" style={{ marginBottom: 12 }}>
        <Icon name="search" size={18} />
        <input className="input" type="search" placeholder="Rechercher un aliment (ex. lentille, tofu, kiwi)" value={q} onChange={(e) => setParam('q', e.target.value)} aria-label="Rechercher un aliment" />
      </div>
      <div className="chips-scroll" style={{ marginBottom: 10 }}>
        <button className={`chip${!family ? ' selected' : ''}`} onClick={() => setParam('famille', '')}>Tous</button>
        {FAMILIES.map((f) => (
          <button key={f.id} className={`chip${family === f.id ? ' selected' : ''}`} onClick={() => setParam('famille', family === f.id ? '' : f.id)}>
            {f.label}
          </button>
        ))}
      </div>
      <div className="row" style={{ marginBottom: 16 }}>
        <label className="row" style={{ gap: 6 }}>
          <span className="muted" style={{ fontSize: '0.9rem' }}>Classer par teneur pour 100 g :</span>
          <select className="input" style={{ width: 'auto', minHeight: 36, padding: '4px 10px' }} value={sortBy ?? ''} onChange={(e) => setParam('tri', e.target.value)}>
            <option value="">Ordre alphabétique</option>
            {SORTABLE.map((id) => (
              <option key={id} value={id}>{NUTRIENTS[id].label}</option>
            ))}
          </select>
        </label>
      </div>
      {sortBy && <p className="notice" style={{ marginBottom: 12 }}>Classement par teneur pour 100 g, à titre informatif : les quantités réellement consommées varient beaucoup d’un aliment à l’autre (une épice contre une légumineuse, par exemple). Les aliments sans donnée pour ce nutriment sont masqués.</p>}

      {compare.length > 0 && <CompareTable ids={compare} onRemove={toggleCompare} />}

      <ul className="list card" style={{ padding: '4px 16px' }}>
        {results.map((f) => (
          <li key={f.id} className="list-item">
            <Link to={`/aliments/${encodeURIComponent(f.id)}`} className="grow" style={{ textDecoration: 'none', color: 'inherit' }}>
              <div className="truncate" style={{ fontWeight: 500 }}>{f.name}</div>
              <small className="muted">
                {f.subgroup}
                {f.check ? ' · composition à vérifier' : ''}
              </small>
            </Link>
            {sortBy && <span className="value">{formatAmount((decodeValue(f.n[sortBy]) as { v: number }).v, sortBy)}</span>}
            <button className={`chip${compare.includes(f.id) ? ' selected' : ''}`} onClick={() => toggleCompare(f.id)} aria-pressed={compare.includes(f.id)}>
              Comparer
            </button>
          </li>
        ))}
        {ready && results.length === 0 && <li className="list-item muted">Aucun aliment trouvé.</li>}
      </ul>
      {showBarcode && <BarcodeLookup onClose={() => setShowBarcode(false)} />}
      {showBrand && (
        <Sheet open onClose={() => setShowBrand(false)} title="Produit de marque">
          <BrandSearch initialQuery={q} onPicked={(id) => { setShowBrand(false); nav(`/aliments/${encodeURIComponent(id)}`); }} />
        </Sheet>
      )}
    </div>
  );
}

function CompareTable({ ids, onRemove }: { ids: string[]; onRemove: (id: string) => void }) {
  const { lookup } = useFoods();
  const foods = ids.map(lookup).filter(Boolean) as RefFood[];
  return (
    <section className="card" style={{ marginBottom: 16 }}>
      <h2>Comparaison pour 100 g</h2>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Nutriment</th>
              {foods.map((f) => (
                <th key={f.id} className="num">
                  {f.name.split(',')[0]}{' '}
                  <button className="btn-ghost" style={{ border: 0, cursor: 'pointer', background: 'none' }} onClick={() => onRemove(f.id)} aria-label={`Retirer ${f.name}`}>✕</button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {NUTRIENT_IDS.filter((id) => foods.some((f) => f.n[id] !== undefined)).map((id) => (
              <tr key={id}>
                <td>{NUTRIENTS[id].label}</td>
                {foods.map((f) => (
                  <td key={f.id} className="num">{displayValue(f, id)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function displayValue(f: RefFood, id: NutrientId): string {
  const v = decodeValue(f.n[id]);
  switch (v.kind) {
    case 'value':
      return formatAmount(v.v, id);
    case 'trace':
      return 'traces';
    case 'lt':
      return `< ${formatAmount(v.limit, id)}`;
    default:
      return '—';
  }
}
