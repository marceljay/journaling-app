import { CATEGORIES, questionLabelIndex, type CategoryId, type CategoryQuestions, type Entry } from "../models/types";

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

/** One question × one metric. r is null when not computable: too few answered
 *  pairs (n < minN) or no variance in either variable. */
export interface MetricCell {
  metric: string;
  r: number | null;
  n: number;
}

/** All of one question's metric correlations, side by side. */
export interface QuestionCorrelations {
  question: string;
  /** Stable question id — labels can collide (two questions, same wording). */
  qid: string;
  category: CategoryId;
  categoryLabel: string;
  /** One cell per metric, in a fixed order (Mood, Energy, Sleep, Health). */
  cells: MetricCell[];
  /** Strongest |r| across the cells; the group sort key. */
  maxAbsR: number;
}

export interface CorrelationResult {
  results: Correlation[];
  /** results regrouped per question: every metric shown, strongest group first.
   *  A question appears once its strongest metric clears minAbsR. */
  groups: QuestionCorrelations[];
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

/** One metric × another metric, correlated across entries rating both. */
export interface MetricPairCorrelation {
  a: string;
  b: string;
  /** Pearson r, or null when not computable (n < minN or no variance). */
  r: number | null;
  /** Entries with both metrics rated. */
  n: number;
}

export interface MetricCorrelationResult {
  /** Every unordered pair of the four metrics (6 rows), strongest first,
   *  uncomputable pairs last. */
  pairs: MetricPairCorrelation[];
  minN: number;
  /** True when no pair has enough co-rated entries. */
  insufficient: boolean;
}

/**
 * Correlations between the metric sliders themselves — Sleep × Mood,
 * Mood × Energy, … every combination. Both variables are continuous 0–10, so
 * this is a plain Pearson coefficient over the entries that rated both
 * (unrated = null is missing data, as everywhere).
 */
export function computeMetricCorrelations(
  entries: Entry[],
  { minN = 15 }: { minN?: number } = {},
): MetricCorrelationResult {
  const pairs: MetricPairCorrelation[] = [];
  let maxPairs = 0;
  for (let i = 0; i < METRICS.length; i++) {
    for (let j = i + 1; j < METRICS.length; j++) {
      const xs: number[] = [];
      const ys: number[] = [];
      for (const e of entries) {
        const x = METRICS[i].get(e);
        const y = METRICS[j].get(e);
        if (x === null || y === null) continue;
        xs.push(x);
        ys.push(y);
      }
      maxPairs = Math.max(maxPairs, xs.length);
      const r = xs.length < minN ? null : pearson(xs, ys);
      pairs.push({ a: METRICS[i].label, b: METRICS[j].label, r, n: xs.length });
    }
  }
  pairs.sort((a, b) => (b.r === null ? 0 : Math.abs(b.r)) - (a.r === null ? 0 : Math.abs(a.r)));
  return { pairs, minN, insufficient: maxPairs < minN };
}

export interface CorrelationOptions {
  /** Minimum answered pairs before a correlation is reported. */
  minN?: number;
  /** Ignore correlations weaker than this to cut noise. */
  minAbsR?: number;
  /** Current question definitions — resolves renamed labels and hides deleted
   *  questions at read time. Stored entry labels are used as-is when absent. */
  questions?: CategoryQuestions;
}

export function computeCorrelations(
  entries: Entry[],
  { minN = 15, minAbsR = 0.2, questions: definitions }: CorrelationOptions = {},
): CorrelationResult {
  const index = definitions && questionLabelIndex(definitions);
  // Every (category, question) pair that appears in any entry's checklists,
  // keyed by category + stable question id so a rename doesn't split a
  // question's history and identical labels in two categories stay distinct.
  // The row displays the question's current label.
  const questions = new Map<string, { category: CategoryId; qid: string; label: string }>();
  for (const e of entries) {
    for (const { id } of CATEGORIES) {
      const current = index?.[id];
      for (const item of e.checklists?.[id] ?? []) {
        if (current && !current.has(item.id)) continue; // question since deleted — hidden, answer stays stored
        const key = `${id}:${item.id}`;
        if (!questions.has(key))
          questions.set(key, { category: id, qid: item.id, label: current?.get(item.id) ?? item.label });
      }
    }
  }

  const results: Correlation[] = [];
  const groups: QuestionCorrelations[] = [];
  let maxPairs = 0;

  for (const { category, qid, label } of questions.values()) {
    const cells: MetricCell[] = METRICS.map((metric) => {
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
      const r = xs.length < minN ? null : pearson(xs, ys);
      return { metric: metric.label, r, n: xs.length };
    });

    for (const c of cells) {
      if (c.r !== null && Math.abs(c.r) >= minAbsR) {
        results.push({ question: label, metric: c.metric, r: c.r, n: c.n });
      }
    }
    const maxAbsR = Math.max(0, ...cells.map((c) => (c.r === null ? 0 : Math.abs(c.r))));
    if (maxAbsR >= minAbsR) {
      const categoryLabel = CATEGORIES.find((c) => c.id === category)!.label;
      groups.push({ question: label, qid, category, categoryLabel, cells, maxAbsR });
    }
  }

  results.sort((a, b) => Math.abs(b.r) - Math.abs(a.r));
  groups.sort((a, b) => b.maxAbsR - a.maxAbsR);
  return { results, groups, minN, insufficient: maxPairs < minN };
}
