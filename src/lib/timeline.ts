import type { ClipCard } from '../../shared/types.ts';

/**
 * Applies the target duration auto-trim rule in order:
 * Keeps active non-removed cards until cumulative duration fits the target duration.
 * Excess cards are flagged `trimmed = true` so users can visually see what was dropped
 * and restore or reshuffle at any time.
 */
export function applyAutoTrim(cards: ClipCard[], targetDurationSec: number): ClipCard[] {
  let cumulative = 0;
  let order = 0;

  // Ensure locked cards always stay first if they aren't removed
  const activePool = cards.filter((c) => !c.removed);
  const removedPool = cards.filter((c) => c.removed);

  const locked = activePool.filter((c) => c.locked);
  const unlocked = activePool.filter((c) => !c.locked);
  const ordered = [...locked, ...unlocked];

  const processed = ordered.map((card) => {
    const wouldTotal = cumulative + card.durationSec;
    // Always keep at least 1 card even if its duration slightly exceeds target,
    // otherwise trim any card that pushes cumulative duration past target + 0.4s grace.
    const keep = order === 0 || wouldTotal <= targetDurationSec + 0.4;
    if (keep) {
      cumulative = wouldTotal;
      order += 1;
      return { ...card, trimmed: false, orderIndex: order };
    }
    return { ...card, trimmed: true, orderIndex: 0 };
  });

  return [
    ...processed,
    ...removedPool.map((c) => ({ ...c, trimmed: false, orderIndex: 0 })),
  ];
}

/**
 * Fisher-Yates shuffle on unlocked active cards, then auto-trims excess cards
 * past targetDurationSec so the final sequence fits snugly.
 */
export function mixAndTrimCards(cards: ClipCard[], targetDurationSec: number): ClipCard[] {
  const locked = cards.filter((c) => !c.removed && c.locked);
  const unlocked = cards.filter((c) => !c.removed && !c.locked);
  const removed = cards.filter((c) => c.removed);

  const shuffled = [...unlocked];
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  return applyAutoTrim([...locked, ...shuffled, ...removed], targetDurationSec);
}

/**
 * Returns a summary of active kept cards, trimmed excess cards, and duration totals.
 */
export function summarizeTimeline(cards: ClipCard[], targetDurationSec: number) {
  const kept = cards
    .filter((c) => !c.removed && !c.trimmed)
    .sort((a, b) => a.orderIndex - b.orderIndex);
  const trimmed = cards.filter((c) => !c.removed && c.trimmed);
  const totalPoolSec = cards
    .filter((c) => !c.removed)
    .reduce((sum, c) => sum + c.durationSec, 0);
  const keptSec = kept.reduce((sum, c) => sum + c.durationSec, 0);
  const trimmedSec = trimmed.reduce((sum, c) => sum + c.durationSec, 0);

  return {
    kept,
    trimmed,
    totalPoolSec: Math.round(totalPoolSec * 10) / 10,
    keptSec: Math.round(keptSec * 10) / 10,
    trimmedSec: Math.round(trimmedSec * 10) / 10,
    targetDurationSec,
    overflowSec: Math.max(0, Math.round((totalPoolSec - targetDurationSec) * 10) / 10),
    shortfallSec: Math.max(0, Math.round((targetDurationSec - keptSec) * 10) / 10),
  };
}

/**
 * Splits a narration script into short caption chunks for live subtitle preview.
 */
export function splitScriptIntoCaptions(script: string, maxWordsPerCue = 5): string[] {
  const clean = script.trim();
  if (!clean) return ['Paste your script to preview subtitles'];

  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length <= 3) {
    // Handle languages with fewer spaces (e.g., Burmese, Thai, CJK) by character slicing
    const chars = Array.from(clean);
    if (chars.length > 26) {
      const cues: string[] = [];
      for (let i = 0; i < chars.length; i += 24) {
        cues.push(chars.slice(i, i + 24).join('').trim());
      }
      return cues.filter(Boolean);
    }
    return [clean];
  }

  const cues: string[] = [];
  for (let i = 0; i < words.length; i += maxWordsPerCue) {
    cues.push(words.slice(i, i + maxWordsPerCue).join(' '));
  }
  return cues;
}
