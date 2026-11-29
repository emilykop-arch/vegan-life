import { useEffect, type ReactNode } from 'react';
import type { Coverage, NutrientTotal } from '../engine/compute';
import { NUTRIENTS, type NutrientId } from '../engine/nutrients';
import { EVIDENCE_LABEL, REFS } from '../knowledge/references';
import type { MealInsight } from '../engine/analysis';

const paths: Record<string, ReactNode> = {
  home: <path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
  book: <><path d="M4 4h11a3 3 0 0 1 3 3v13H7a3 3 0 0 1-3-3z" /><path d="M4 17a3 3 0 0 1 3-3h11" /></>,
  spark: <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z" />,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></>,
  cart: <><path d="M3 4h2l2.4 11h11l2-8H6.2" /><circle cx="9" cy="19" r="1.5" /><circle cx="17" cy="19" r="1.5" /></>,
  leaf: <path d="M5 19c0-8 5-14 15-15-1 10-7 15-15 15zm0 0l7-7" />,
  chart: <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21c1-4 4-6 8-6s7 2 8 6" /></>,
  search: <><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  heart: <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  users: <><circle cx="9" cy="8" r="3.5" /><path d="M2 20c.8-3.5 3.5-5 7-5s6.2 1.5 7 5M16 4.5a3.5 3.5 0 0 1 0 7M22 20c-.5-2.5-2-4-4-4.6" /></>,
  more: <><circle cx="5" cy="12" r="1.5" /><circle cx="12" cy="12" r="1.5" /><circle cx="19" cy="12" r="1.5" /></>,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  trash: <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />,
  edit: <path d="M4 20h4L19 9l-4-4L4 16zM14 6l4 4" />,
  copy: <><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3" /></>,
  check: <path d="M5 12l5 5 9-10" />,
  euro: <path d="M17 6a7 7 0 1 0 0 12M4 10h10M4 14h10" />,
  box: <><path d="M3 7l9-4 9 4v10l-9 4-9-4z" /><path d="M3 7l9 4 9-4M12 11v10" /></>,
  camera: <><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></>,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7.5v.5" /></>,
  arrowLeft: <path d="M15 5l-7 7 7 7" />,
  pot: <><path d="M4 10h16v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z" /><path d="M2 10h20M9 6c0-1 1-2 3-2s3 1 3 2" /></>,
  download: <path d="M12 3v12m0 0l-5-5m5 5l5-5M4 21h16" />,
  upload: <path d="M12 21V9m0 0l-5 5m5-5l5 5M4 3h16" />,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5" /></>,
};

export function Icon({ name, size = 22 }: { name: keyof typeof paths | string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name] ?? paths.info}
    </svg>
  );
}

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="sheet-backdrop" onClick={onClose} role="presentation">
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="row-between" style={{ marginBottom: 12 }}>
          <h2 style={{ margin: 0 }}>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Fermer">
            <Icon name="close" size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Empty({ emoji, title, children }: { emoji: string; title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <span className="emoji" aria-hidden>{emoji}</span>
      <strong>{title}</strong>
      {children && <div style={{ marginTop: 8 }}>{children}</div>}
    </div>
  );
}

export function formatAmount(amount: number, id: NutrientId): string {
  const def = NUTRIENTS[id];
  const decimals = amount !== 0 && amount < 1 ? Math.max(def.decimals, 2) : def.decimals;
  return `${amount.toLocaleString('fr-FR', { maximumFractionDigits: decimals, minimumFractionDigits: 0 })} ${def.unit}`;
}

export const COVERAGE_LABEL: Record<Coverage, string> = {
  complete: 'Données complètes',
  partial: 'Données partielles',
  none: 'Pas de donnée quantifiée',
};

/** Affichage d'un total : toujours présenté comme une estimation. */
export function NutrientValue({ total }: { total: NutrientTotal }) {
  if (total.coverage === 'none') return <span className="muted">—</span>;
  const approx = total.approximate || total.coverage === 'partial';
  return (
    <span title={COVERAGE_LABEL[total.coverage]}>
      {approx ? '≈ ' : ''}
      {formatAmount(total.amount, total.nutrient)}
      {total.upper > total.amount + 1e-9 && <small> (≤ {formatAmount(total.upper, total.nutrient)})</small>}
    </span>
  );
}

export function CoverageNote({ total }: { total: NutrientTotal }) {
  const parts: string[] = [];
  if (total.missing.length) parts.push(`teneur inconnue pour ${total.missing.length} élément${total.missing.length > 1 ? 's' : ''} (${total.missing.slice(0, 3).join(', ')}${total.missing.length > 3 ? '…' : ''})`);
  if (total.unquantifiedSources.length) parts.push(`${total.unquantifiedSources.length} source${total.unquantifiedSources.length > 1 ? 's' : ''} sans quantité`);
  if (total.belowLimit.length) parts.push(`${total.belowLimit.length} valeur${total.belowLimit.length > 1 ? 's' : ''} sous le seuil de quantification`);
  if (total.trace.length) parts.push(`traces dans ${total.trace.length} aliment${total.trace.length > 1 ? 's' : ''}`);
  if (total.approximate) parts.push('quantités approximatives');
  if (!parts.length) return null;
  return <small className="muted">Estimation : {parts.join(' · ')}.</small>;
}

export function InsightCard({ insight }: { insight: MealInsight }) {
  const kindLabel = { favorable: 'Association favorable', attention: 'Point d’attention', info: 'À savoir', suggestion: 'Idée facultative' }[insight.kind];
  return (
    <div className={`insight ${insight.kind}`}>
      <small className="muted">{kindLabel}</small>
      <h3>{insight.title}</h3>
      <p>{insight.text}</p>
      <details>
        <summary>{EVIDENCE_LABEL[insight.evidence]} · sources</summary>
        {insight.uncertainty && <p style={{ marginTop: 6 }}>Incertitudes : {insight.uncertainty}</p>}
        <ul style={{ paddingLeft: 18, margin: '6px 0 0' }}>
          {insight.refs.map((r) => (
            <li key={r}>{REFS[r]?.url ? <a href={REFS[r].url} target="_blank" rel="noreferrer">{REFS[r].citation}</a> : REFS[r]?.citation ?? r}</li>
          ))}
        </ul>
      </details>
    </div>
  );
}

const COVER_PALETTE = ['#dfe9df', '#f6e2d6', '#f7ecd2', '#dde8ef', '#e9e1f0', '#e3efe8'];
const COVER_EMOJI: Record<string, string> = { breakfast: '🥣', lunch: '🥗', dinner: '🍲', dessert: '🍰', gouter: '🍪', snack: '🥜', sauce: '🫙', base: '🧄', batch: '🥡' };

export function RecipeCover({ name, photo, categories, hero }: { name: string; photo?: string; categories: string[]; hero?: boolean }) {
  const hash = [...name].reduce((a, c) => a + c.charCodeAt(0), 0);
  const bg = COVER_PALETTE[hash % COVER_PALETTE.length];
  return (
    <div className={`recipe-cover${hero ? ' hero' : ''}`} style={{ background: photo ? undefined : `linear-gradient(135deg, ${bg}, color-mix(in srgb, ${bg} 60%, #ffffff))` }}>
      {photo ? <img src={photo} alt={name} /> : <span aria-hidden>{COVER_EMOJI[categories[0]] ?? '🌿'}</span>}
    </div>
  );
}

export function TagInput({ value, onChange, placeholder, suggestions = [] }: { value: string[]; onChange: (v: string[]) => void; placeholder?: string; suggestions?: string[] }) {
  const add = (raw: string) => {
    const v = raw.trim();
    if (v && !value.some((x) => x.toLowerCase() === v.toLowerCase())) onChange([...value, v]);
  };
  return (
    <div>
      <div className="chips" style={{ marginBottom: value.length ? 8 : 0 }}>
        {value.map((t) => (
          <button type="button" key={t} className="chip chip-green" onClick={() => onChange(value.filter((x) => x !== t))} aria-label={`Retirer ${t}`}>
            {t} ✕
          </button>
        ))}
      </div>
      <input
        className="input"
        placeholder={placeholder}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ',') {
            e.preventDefault();
            add((e.target as HTMLInputElement).value);
            (e.target as HTMLInputElement).value = '';
          }
        }}
        onBlur={(e) => {
          if (e.target.value) {
            add(e.target.value);
            e.target.value = '';
          }
        }}
      />
      {suggestions.filter((s) => !value.includes(s)).length > 0 && (
        <div className="chips" style={{ marginTop: 8 }}>
          {suggestions
            .filter((s) => !value.includes(s))
            .map((s) => (
              <button type="button" key={s} className="chip" onClick={() => add(s)}>
                + {s}
              </button>
            ))}
        </div>
      )}
    </div>
  );
}
