import { CATEGORIES, type CategoryId, type Entry } from "../models/types";

/**
 * Correlations between checklist questions (binary yes/no, across every
 * category) and the daily metric sliders (continuous 0–10). Because a
 * question's answer is tri-state, we correlate only over entries that answered
 * yes/no and treat "unknown" as genuinely missing — which is what makes this
 * analysable (see ARCHITECTURE.md, "Tags vs. structured questions"). The
 * 0/1-vs-continuous Pearson correlation here is exactly the point-biserial
 * coefficient.
 */

export interface Correlation {
  question: string;
  metric: string;
  /** Point-biserial r in [-1, 1]; positive = "yes" goes with a higher metric. */
  r: number;
  /** Answered pairs the coefficient is based on. */
  n: number;
}

export interface CorrelationResult {
  results: Correlation[];
  /** Smallest pair count we were willing to report. */
  minN: number;
  /** True when there is simply not enough data yet for any pair. */
  insufficient: boolean;
}

const METRICS: { label: string; get: (e: Entry) => number | null }[] = [
  { label: "Mood", get: (e) => e.metrics.mood },
  { label: "Energy", get: (e) => e.metrics.energy },
  { label: "Sleep", get: (e) => e.metrics.sleep.score },
  { label: "Health", get: (e) => e.metrics.health.score },
];

/** Pearson correlation; null when either variable has no variance. */
function pearson(xs: number[], ys: number[]): number | null {
  const n = xs.length;
  if (n < 2) return null;
  let sx = 0;
  let sy = 0;
  for (let i = 0; i < n; i++) {
    sx += xs[i];
    sy += ys[i];
  }
  const mx = sx / n;
  const my = sy / n;
  let num = 0;
  let dx2 = 0;
  let dy2 = 0;
  for (let i = 0; i < n; i++) {
    const a = xs[i] - mx;
    const b = ys[i] - my;
    num += a * b;
    dx2 += a * a;
    dy2 += b * b;
  }
  if (dx2 === 0 || dy2 === 0) return null;
  return num / Math.sqrt(dx2 * dy2);
}

export function strengthLabel(r: number): string {
  const a = Math.abs(r);
  if (a >= 0.5) return "strong";
  if (a >= 0.3) return "moderate";
  return "weak";
}

export interface CorrelationOptions {
  /** Minimum answered pairs before a correlation is reported. */
  minN?: number;
  /** Ignore correlations weaker than this to cut noise. */
  minAbsR?: number;
}

export function computeCorrelations(
  entries: Entry[],
  { minN = 15, minAbsR = 0.2 }: CorrelationOptions = {},
): CorrelationResult {
  // Every (category, question) pair that appears in any entry's checklists,
  // keyed by category + stable question id so a rename doesn't split a
  // question's history and identical labels in two categories stay distinct.
  // The row displays the question's current label.
  const questions = new Map<string, { category: CategoryId; qid: string; label: string }>();
  for (const e of entries) {
    for (const { id } of CATEGORIES) {
      for (const item of e.checklists?.[id] ?? []) {
        const key = `${id}:${item.id}`;
        if (!questions.has(key)) questions.set(key, { category: id, qid: item.id, label: item.label });
      }
    }
  }

  const results: Correlation[] = [];
  let maxPairs = 0;

  for (const { category, qid, label } of questions.values()) {
    for (const metric of METRICS) {
      const xs: number[] = [];
      const ys: number[] = [];
      for (const e of entries) {
        const item = e.checklists?.[category]?.find((c) => c.id === qid);
        if (!item || item.state === "unknown") continue;
        const y = metric.get(e);
        if (y === null) continue; // unrated — no pair for this entry
        xs.push(item.state === "yes" ? 1 : 0);
        ys.push(y);
      }
      maxPairs = Math.max(maxPairs, xs.length);
      if (xs.length < minN) continue;
      const r = pearson(xs, ys);
      if (r === null || Math.abs(r) < minAbsR) continue;
      results.push({ question: label, metric: metric.label, r, n: xs.length });
    }
  }

  results.sort((a, b) => Math.abs(b.r) - Math.abs(a.r));
  return { results, minN, insufficient: maxPairs < minN };
}
