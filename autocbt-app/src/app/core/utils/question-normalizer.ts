import { OptionKey, Question } from '../models/exam.models';

/**
 * Deterministic normalization matching deduplication rules:
 * lowercase, collapse whitespace, trim, strip trailing punctuation.
 */
export function normalizeQuestionText(text: string): string {
  return String(text ?? '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[?.!,;:…]+$/g, '')
    .trim();
}

/**
 * Generates an order-independent key from the values of the options object.
 */
export function computeOptionSetKey(options: Record<OptionKey, string>): string {
  return Object.values(options)
    .map((v) => String(v ?? '').trim())
    .sort()
    .join('\u0000');
}

/**
 * Generates the exact deduplication key (normalized question + exact option value set).
 */
export function computeDeduplicationKey(question: string, options: Record<OptionKey, string>): string {
  return `${normalizeQuestionText(question)}\u0001${computeOptionSetKey(options)}`;
}

/**
 * Deterministic or random Fisher-Yates shuffle returning a new array.
 */
export function shuffleArray<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

/**
 * Rounds marks strictly to 2 decimal places without floating point drift.
 */
export function roundMarks(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Formats seconds as HH:MM:SS (or MM:SS when under an hour if desired).
 */
export function formatDuration(totalSeconds: number, alwaysShowHours = true): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hours > 0 || alwaysShowHours) {
    return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  }
  return `${pad(minutes)}:${pad(seconds)}`;
}

/**
 * Ensures selected questions have strictly unique normalized question text.
 * Preferentially picks distinct option sets (core concepts) before falling back
 * to stem variants so a test never feels repetitive.
 */
export function pickUniqueQuestions(
  candidates: readonly Question[],
  count: number,
  alreadyUsedNormalized: Set<string>,
  alreadyUsedOptionSets: Set<string>,
  recentIds: ReadonlySet<string>,
  rng: () => number = Math.random
): Question[] {
  const fresh = shuffleArray(candidates.filter((q) => !recentIds.has(q.id)), rng);
  const older = shuffleArray(candidates.filter((q) => recentIds.has(q.id)), rng);
  const ordered = [...fresh, ...older];

  const picked: Question[] = [];

  // Pass 1: unique normalized question AND unique concept (option set)
  for (const q of ordered) {
    if (picked.length >= count) break;
    if (alreadyUsedNormalized.has(q.normalizedQuestion)) continue;
    if (alreadyUsedOptionSets.has(q.optionSetKey)) continue;
    alreadyUsedNormalized.add(q.normalizedQuestion);
    alreadyUsedOptionSets.add(q.optionSetKey);
    picked.push(q);
  }

  // Pass 2: if chapter pool has fewer unique option sets than requested, fill with unique normalized questions
  if (picked.length < count) {
    for (const q of ordered) {
      if (picked.length >= count) break;
      if (alreadyUsedNormalized.has(q.normalizedQuestion)) continue;
      alreadyUsedNormalized.add(q.normalizedQuestion);
      alreadyUsedOptionSets.add(q.optionSetKey);
      picked.push(q);
    }
  }

  return picked;
}
