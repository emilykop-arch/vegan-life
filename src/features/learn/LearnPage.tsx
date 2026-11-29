import { Link, useParams } from 'react-router-dom';
import { ARTICLES } from '../../knowledge/articles';
import { NUTRIENT_INFO, type AbsorptionFactor } from '../../knowledge/nutrientInfo';
import { EVIDENCE_LABEL, REFS } from '../../knowledge/references';
import { NUTRIENTS, NUTRIENT_IDS, type NutrientId } from '../../engine/nutrients';
import { Icon } from '../../ui/components';

const CATEGORY_LABEL: Record<string, string> = { macro: 'Protéines et fibres', 'fatty-acid': 'Acides gras', mineral: 'Minéraux', vitamin: 'Vitamines' };

function RefList({ ids }: { ids: string[] }) {
  const refs = ids.map((id) => REFS[id]).filter(Boolean);
  if (!refs.length) return null;
  return (
    <section className="card">
      <h2 style={{ marginTop: 0 }}>Références</h2>
      <ol style={{ paddingLeft: 18, margin: 0, fontSize: '0.85rem' }}>
        {refs.map((r) => <li key={r.id} style={{ marginBottom: 6 }}>{r.url ? <a href={r.url} target="_blank" rel="noreferrer">{r.citation}</a> : r.citation}</li>)}
      </ol>
    </section>
  );
}

function Factors({ title, items }: { title: string; items?: AbsorptionFactor[] }) {
  if (!items?.length) return null;
  return (
    <>
      <h3>{title}</h3>
      <ul style={{ paddingLeft: 18 }}>
        {items.map((f) => <li key={f.text} style={{ marginBottom: 6 }}>{f.text} <span className="chip" style={{ fontSize: '0.72rem' }}>{EVIDENCE_LABEL[f.evidence]}</span></li>)}
      </ul>
    </>
  );
}

export function LearnPage() {
  const { topic } = useParams();
  if (topic) {
    const article = ARTICLES.find((a) => a.id === topic);
    if (article) {
      return (
        <div>
          <Link to="/apprendre" className="btn btn-ghost btn-sm"><Icon name="arrowLeft" size={16} /> Encyclopédie</Link>
          <div className="page-header"><div><h1>{article.title}</h1><p>{article.summary}</p></div></div>
          <div className="stack">
            {article.sections.map((s) => <section key={s.heading} className="card"><h2 style={{ marginTop: 0 }}>{s.heading}</h2><p style={{ margin: 0 }}>{s.text}</p></section>)}
            <RefList ids={article.refs} />
          </div>
        </div>
      );
    }
    if ((NUTRIENT_IDS as readonly string[]).includes(topic) && NUTRIENT_INFO[topic as NutrientId]) {
      const id = topic as NutrientId;
      const info = NUTRIENT_INFO[id]!;
      return (
        <div>
          <Link to="/apprendre" className="btn btn-ghost btn-sm"><Icon name="arrowLeft" size={16} /> Encyclopédie</Link>
          <div className="page-header">
            <div><h1>{NUTRIENTS[id].label}</h1>{NUTRIENTS[id].note && <p>{NUTRIENTS[id].note}</p>}</div>
            <Link to={`/nutritrack/${id}`} className="btn"><Icon name="chart" size={18} /> Mes apports et références</Link>
          </div>
          <div className="stack">
            <section className="card">
              <h2 style={{ marginTop: 0 }}>Rôle</h2><p>{info.role}</p>
              <h2>Sources végétales</h2><p>{info.plantSources}</p>
              <Link to={`/aliments?tri=${id}`} className="btn btn-sm">Voir les aliments les plus riches</Link>
            </section>
            {(info.bioavailability || info.favorable || info.unfavorable) && (
              <section className="card">
                <h2 style={{ marginTop: 0 }}>Biodisponibilité</h2>
                {info.bioavailability && <p>{info.bioavailability}</p>}
                <Factors title="Ce qui la favorise" items={info.favorable} />
                <Factors title="Ce qui la limite" items={info.unfavorable} />
              </section>
            )}
            {info.vigilance && <section className="card"><h2 style={{ marginTop: 0 }}>Points de vigilance</h2><p style={{ margin: 0 }}>{info.vigilance}</p></section>}
            {info.uncertainty && <p className="notice">{info.uncertainty}</p>}
            <RefList ids={info.refs} />
          </div>
        </div>
      );
    }
    return <p>Sujet introuvable. <Link to="/apprendre">Retour à l’encyclopédie</Link></p>;
  }

  const byCat = ['macro', 'fatty-acid', 'mineral', 'vitamin'].map((cat) => ({ cat, ids: NUTRIENT_IDS.filter((id) => NUTRIENTS[id].category === cat && NUTRIENT_INFO[id]) }));
  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Nutrition végétale et biodisponibilité</h1>
          <p>Comprendre les nutriments, leurs sources végétales et ce qui influence leur absorption. Des repères généraux, sans jugement ni objectif.</p>
        </div>
      </div>
      <h2>Pour commencer</h2>
      <div className="grid grid-3">
        {ARTICLES.map((a) => (
          <Link key={a.id} to={`/apprendre/${a.id}`} className="card card-link">
            <strong>{a.title}</strong>
            <p className="muted" style={{ fontSize: '0.88rem', margin: '6px 0 0' }}>{a.summary}</p>
          </Link>
        ))}
      </div>
      {byCat.map(({ cat, ids }) => ids.length > 0 && (
        <section key={cat} className="section">
          <h2>{CATEGORY_LABEL[cat] ?? cat}</h2>
          <div className="chips">{ids.map((id) => <Link key={id} to={`/apprendre/${id}`} className="chip">{NUTRIENTS[id].label}</Link>)}</div>
        </section>
      ))}
    </div>
  );
}
