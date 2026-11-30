import { Link } from 'react-router-dom';
import type { Totals } from '../../engine/compute';
import { NUTRIENTS, type NutrientId } from '../../engine/nutrients';
import { computeGauges, referenceContextFromProfile, GAUGE_NUTRIENTS, type Gauge } from '../../engine/gauges';
import { REF_KIND_LABEL } from '../../references/referenceValues';
import type { Profile } from '../../db/schema';
import { formatAmount } from '../../ui/components';

function fmtRef(g: Gauge): string {
  const r = g.reference!;
  return `${r.value.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} ${r.unit.replace('/j', '')}`;
}

function GaugeRow({ g, compact }: { g: Gauge; compact?: boolean }) {
  const def = NUTRIENTS[g.nutrient];
  const pct = Math.round(g.ratio * 100);
  return (
    <Link to={`/nutritrack/${g.nutrient}`} className="gauge" data-testid={`gauge-${g.nutrient}`}>
      <div className="row-between">
        <span>{compact ? def.short : def.label}</span>
        <span className="value">
          {g.partial ? '≈ ' : ''}{formatAmount(g.amount, g.nutrient)}
          {g.reference && <span className="muted"> / {fmtRef(g)}</span>}
        </span>
      </div>
      {g.reference ? (
        <>
          <div className="bar gauge-bar" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={`${def.label} : ${pct} % du repère`}>
            <span style={{ width: `${pct}%` }} className={g.state === 'reached' ? 'reached' : ''} />
          </div>
          {!compact && (
            <small className="muted">
              {g.state === 'reached' ? 'Repère atteint' : `${pct} % du repère`} · {REF_KIND_LABEL[g.reference.kind]}
              {g.partial && ' · données partielles, le total réel peut être plus élevé'}
              {g.aboveUpperLimit && ` · au-dessus de la limite de sécurité (${formatAmount(g.aboveUpperLimit.value, g.nutrient)}), à surveiller sur plusieurs jours`}
            </small>
          )}
        </>
      ) : (
        !compact && <small className="muted">{g.missingReason}</small>
      )}
    </Link>
  );
}

export function DailyGauges({ totals, profile, nutrients = GAUGE_NUTRIENTS, compact }: { totals: Totals; profile: Profile; nutrients?: NutrientId[]; compact?: boolean }) {
  const gauges = computeGauges(totals, referenceContextFromProfile(profile), nutrients);
  const shown = compact ? gauges.filter((g) => g.reference) : gauges;
  const needsProfile = profile.referenceSex === 'unspecified' || !profile.weightKg || !profile.age;
  return (
    <div className="stack" style={{ gap: 10 }}>
      {needsProfile && (
        <p className="muted" style={{ fontSize: '0.88rem', margin: 0 }}>
          Pour des repères adaptés, indique ton âge, ton sexe et ton poids dans <Link to="/profil">Profil</Link>.
        </p>
      )}
      <div className={compact ? 'grid grid-2' : 'stack'} style={{ gap: compact ? 10 : 12 }}>
        {shown.map((g) => <GaugeRow key={g.nutrient} g={g} compact={compact} />)}
      </div>
    </div>
  );
}
