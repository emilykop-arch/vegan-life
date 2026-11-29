import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { NUTRIENTS, NUTRIENT_IDS, type NutrientId } from '../../engine/nutrients';
import { NUTRIENT_INFO } from '../../knowledge/nutrientInfo';
import { EVIDENCE_LABEL, REFS } from '../../knowledge/references';
import { REF_KIND_LABEL, SOURCES, primaryReference, referenceFor, referenceValuesFor } from '../../references/referenceValues';
import { useFoods, useProfile } from '../../state/app';
import { addDays, averageOver, isoDate, weeklyAverages } from '../../engine/averages';
import { byMeal, topSources, type NutrientTotal } from '../../engine/compute';
import { Icon, formatAmount } from '../../ui/components';
import { useJournalRange } from './journal';
import { MEAL_LABEL, type MealSlot } from '../../engine/types';
import { decodeValue } from '../../engine/values';

export function NutrientDetailPage() {
  const { nutrient = '' } = useParams();
  if (!(NUTRIENT_IDS as readonly string[]).includes(nutrient)) return <p>Nutriment inconnu. <Link to="/nutritrack">Retour</Link></p>;
  return <Detail id={nutrient as NutrientId} />;
}

function Detail({ id }: { id: NutrientId }) {
  const def = NUTRIENTS[id];
  const info = NUTRIENT_INFO[id];
  const [profile] = useProfile();
  const [period, setPeriod] = useState<7 | 30 | 90>(30);
  const today = isoDate(new Date());
  const from = addDays(today, -(period - 1));
  const { days } = useJournalRange(from, today);
  const { foods } = useFoods();
  const ref = referenceFor(id);
  const refValues = referenceValuesFor(id, profile.referenceSex);
  const primary = primaryReference(id, { sex: profile.referenceSex, ageBand: profile.ageBand, ironProfile: profile.ironProfile });
  const avg = averageOver(days, id);
  const weeks = weeklyAverages(days, id);

  const combined = useMemo(() => {
    const contributions = days.flatMap((d) => d.totals[id]?.contributions ?? []);
    const t = { contributions } as unknown as NutrientTotal;
    return { sources: topSources(t, 8), meals: byMeal(t) };
  }, [days, id]);

  const richFoods = useMemo(
    () =>
      foods
        .filter((f) => f.source === 'ciqual' && !['épices', 'herbes', 'algues', 'sels', 'aides culinaires'].includes(f.subgroup ?? '') && decodeValue(f.n[id]).kind === 'value')
        .sort((a, b) => (decodeValue(b.n[id]) as { v: number }).v - (decodeValue(a.n[id]) as { v: number }).v)
        .slice(0, 10),
    [foods, id],
  );

  const max = Math.max(...avg.series.map((s) => s.amount), primary?.value ?? 0, 1e-9);
  const mealTotal = Object.values(combined.meals).reduce((a, b) => a + (b ?? 0), 0);

  return (
    <div>
      <Link to="/nutritrack" className="btn btn-ghost btn-sm"><Icon name="arrowLeft" size={16} /> Nutri Track</Link>
      <div className="page-header">
        <div>
          <h1>{def.label}</h1>
          {def.note && <p>{def.note}</p>}
        </div>
        <div className="tabs" style={{ marginBottom: 0 }}>
          {([7, 30, 90] as const).map((p) => <button key={p} className={period === p ? 'active' : ''} onClick={() => setPeriod(p)}>{p} j</button>)}
        </div>
      </div>

      <div className="grid grid-2">
        <section className="card">
          <h2>Mes apports estimés</h2>
          {avg.daysUsed === 0 ? (
            <p className="muted">Aucune donnée quantifiée sur les {period} derniers jours.</p>
          ) : (
            <>
              <p style={{ fontSize: '1.6rem', fontFamily: 'var(--font-display)', margin: 0 }}>≈ {formatAmount(avg.average, id)} <small className="muted" style={{ fontSize: '0.9rem' }}>par jour renseigné</small></p>
              <p className="muted" style={{ fontSize: '0.88rem' }}>Moyenne sur {avg.daysUsed} jour{avg.daysUsed > 1 ? 's' : ''}{avg.daysWithGaps ? `, dont ${avg.daysWithGaps} avec des données partielles (aliments sans quantité ou teneur inconnue)` : ''}. Estimation, pas une mesure.</p>
              <svg viewBox={`0 0 ${Math.max(avg.series.length, 1) * 14} 80`} width="100%" height="90" role="img" aria-label="Évolution quotidienne">
                {primary && <line x1="0" x2={avg.series.length * 14} y1={80 - (primary.value / max) * 76} y2={80 - (primary.value / max) * 76} stroke="var(--muted)" strokeDasharray="3 3" strokeWidth="1" />}
                {avg.series.map((s, i) => {
                  const h = (s.amount / max) * 76;
                  return <rect key={s.date} x={i * 14 + 2} y={80 - h} width={10} height={h} rx={2} fill="var(--info)" opacity={s.coverage === 'complete' ? 0.9 : 0.45}><title>{`${s.date} : ${formatAmount(s.amount, id)}`}</title></rect>;
                })}
              </svg>
              <small className="muted">Barres claires : jours aux données partielles.{primary ? ' Pointillés : référence de la population.' : ''}</small>
              {weeks.length > 1 && (
                <table className="table" style={{ marginTop: 12 }}>
                  <thead><tr><th>Semaine du</th><th className="num">Moyenne</th><th className="num">Jours</th></tr></thead>
                  <tbody>
                    {weeks.map((w) => (
                      <tr key={w.week}><td>{new Date(w.week + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}</td><td className="num">≈ {formatAmount(w.average, id)}</td><td className="num">{w.daysUsed}</td></tr>
                    ))}
                  </tbody>
                </table>
              )}
            </>
          )}
        </section>

        <section className="card">
          <h2>Mes sources sur la période</h2>
          {combined.sources.length === 0 ? <p className="muted">Pas encore de source quantifiée.</p> : (
            <ul className="list">
              {combined.sources.map((s) => (
                <li key={s.foodId ?? s.label} className="list-item">
                  <span className="grow truncate">{s.foodId ? <Link to={`/aliments/${encodeURIComponent(s.foodId)}`}>{s.label}</Link> : s.label}</span>
                  <span className="value">≈ {formatAmount(s.amount, id)}</span>
                </li>
              ))}
            </ul>
          )}
          {mealTotal > 0 && (
            <>
              <h3 style={{ marginTop: 12 }}>Répartition par repas</h3>
              <div className="chips">
                {(Object.entries(combined.meals) as [MealSlot, number][]).map(([m, v]) => <span key={m} className="chip">{MEAL_LABEL[m]} · {Math.round((v / mealTotal) * 100)} %</span>)}
              </div>
            </>
          )}
        </section>

        <section className="card">
          <h2>Références nutritionnelles</h2>
          {refValues.length === 0 ? <p className="muted">Aucune référence retenue pour ce nutriment dans les sources consultées.</p> : (
            <table className="table">
              <tbody>
                {refValues.map((v, i) => (
                  <tr key={i}>
                    <td>{REF_KIND_LABEL[v.kind]}{v.appliesTo ? <><br /><small className="muted">{v.appliesTo}</small></> : null}{v.note ? <><br /><small className="muted">{v.note}</small></> : null}</td>
                    <td className="num">{v.value.toLocaleString('fr-FR')} {v.unit}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {ref?.note && <p className="muted" style={{ fontSize: '0.88rem', marginTop: 8 }}>{ref.note}</p>}
          {ref && <small className="muted">Source : <a href={SOURCES[ref.source].url} target="_blank" rel="noreferrer">{SOURCES[ref.source].citation}</a></small>}
          <p className="notice" style={{ marginTop: 12 }}>Ces références concernent des populations en bonne santé et s’apprécient sur plusieurs semaines. Elles ne correspondent pas forcément à tes besoins individuels et ne permettent aucun diagnostic.</p>
        </section>

        {info && (
          <section className="card">
            <h2>Comprendre</h2>
            <h3>Rôle</h3>
            <p>{info.role}</p>
            <h3>Sources végétales</h3>
            <p>{info.plantSources}</p>
            {info.bioavailability && <><h3>Biodisponibilité</h3><p>{info.bioavailability}</p></>}
            {info.favorable && <><h3>Facteurs favorables</h3><ul>{info.favorable.map((f) => <li key={f.text}>{f.text} <small className="muted">({EVIDENCE_LABEL[f.evidence].toLowerCase()})</small></li>)}</ul></>}
            {info.unfavorable && <><h3>Facteurs pouvant réduire l’absorption</h3><ul>{info.unfavorable.map((f) => <li key={f.text}>{f.text} <small className="muted">({EVIDENCE_LABEL[f.evidence].toLowerCase()})</small></li>)}</ul></>}
            {info.vigilance && <><h3>Points de vigilance</h3><p>{info.vigilance}</p></>}
            {info.uncertainty && <><h3>Incertitudes</h3><p>{info.uncertainty}</p></>}
            <details><summary>Références</summary><ul>{info.refs.map((r) => <li key={r}><small>{REFS[r]?.citation}</small></li>)}</ul></details>
          </section>
        )}

        <section className="card">
          <h2>Aliments végétaux les plus riches (pour 100 g)</h2>
          <p className="muted" style={{ fontSize: '0.85rem' }}>Hors épices, herbes et algues, consommées en petites quantités. Teneur pour 100 g : les portions habituelles varient beaucoup.</p>
          <ul className="list">
            {richFoods.map((f) => (
              <li key={f.id} className="list-item">
                <Link to={`/aliments/${encodeURIComponent(f.id)}`} className="grow truncate">{f.name}</Link>
                <span className="value">{formatAmount((decodeValue(f.n[id]) as { v: number }).v, id)}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
