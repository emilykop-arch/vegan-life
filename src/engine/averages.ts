/**
 * Moyennes sur plusieurs jours.
 *
 * La moyenne est calculée sur les jours renseignés (au moins une entrée) et non
 * sur les jours calendaires : le journal étant facultatif, un jour vide n'est
 * pas un jour sans apport. Le nombre de jours utilisés est toujours renvoyé.
 */
import type { NutrientId } from './nutrients';
import type { Coverage, Totals } from './compute';

export interface DayTotals {
  date: string; // AAAA-MM-JJ
  totals: Totals;
  entryCount: number;
}

export interface NutrientAverage {
  nutrient: NutrientId;
  average: number;
  daysUsed: number;
  daysWithGaps: number;
  coverage: Coverage;
  series: { date: string; amount: number; coverage: Coverage }[];
}

export function averageOver(days: DayTotals[], nutrient: NutrientId): NutrientAverage {
  const logged = days.filter((d) => d.entryCount > 0).sort((a, b) => a.date.localeCompare(b.date));
  const series = logged.map((d) => ({ date: d.date, amount: d.totals[nutrient]?.amount ?? 0, coverage: d.totals[nutrient]?.coverage ?? 'none' }));
  const usable = series.filter((s) => s.coverage !== 'none');
  const sum = usable.reduce((acc, s) => acc + s.amount, 0);
  const daysWithGaps = series.filter((s) => s.coverage !== 'complete').length;
  const coverage: Coverage = usable.length === 0 ? 'none' : daysWithGaps > 0 ? 'partial' : 'complete';
  return {
    nutrient,
    average: usable.length ? Math.round((sum / usable.length) * 1e6) / 1e6 : 0,
    daysUsed: usable.length,
    daysWithGaps,
    coverage,
    series,
  };
}

/** Date ISO (AAAA-MM-JJ) en heure locale. */
export function isoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addDays(iso: string, n: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  date.setDate(date.getDate() + n);
  return isoDate(date);
}

/** Lundi de la semaine contenant la date (semaine ISO, du lundi au dimanche). */
export function weekStart(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  const dow = (date.getDay() + 6) % 7; // 0 = lundi
  date.setDate(date.getDate() - dow);
  return isoDate(date);
}

export function dateRange(startIso: string, days: number): string[] {
  return Array.from({ length: days }, (_, i) => addDays(startIso, i));
}

/** Moyennes hebdomadaires successives (une par semaine ISO contenant au moins un jour renseigné). */
export function weeklyAverages(days: DayTotals[], nutrient: NutrientId): { week: string; average: number; daysUsed: number; coverage: Coverage }[] {
  const byWeek = new Map<string, DayTotals[]>();
  for (const d of days) {
    const w = weekStart(d.date);
    byWeek.set(w, [...(byWeek.get(w) ?? []), d]);
  }
  return [...byWeek.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([week, list]) => {
      const avg = averageOver(list, nutrient);
      return { week, average: avg.average, daysUsed: avg.daysUsed, coverage: avg.coverage };
    })
    .filter((w) => w.daysUsed > 0);
}
