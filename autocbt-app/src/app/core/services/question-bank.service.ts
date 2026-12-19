import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { OFFICIAL_EXAM_BLUEPRINT, STORAGE_KEYS } from '../constants/exam-blueprint';
import {
  BankSummary,
  ExamConfig,
  OptionKey,
  Question,
  RawBankFile,
  RawFundamentalsFile,
} from '../models/exam.models';
import {
  computeDeduplicationKey,
  computeOptionSetKey,
  normalizeQuestionText,
  pickUniqueQuestions,
  shuffleArray,
} from '../utils/question-normalizer';

@Injectable({ providedIn: 'root' })
export class QuestionBankService {
  private readonly http = inject(HttpClient);

  private readonly _questions = signal<Question[]>([]);
  private readonly _loaded = signal(false);
  private readonly _loading = signal(false);
  private readonly _error = signal<string | null>(null);
  private loadPromise: Promise<Question[]> | null = null;

  readonly questions = this._questions.asReadonly();
  readonly loaded = this._loaded.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly error = this._error.asReadonly();

  readonly summary = computed<BankSummary>(() => {
    const all = this._questions();
    const dedupBankCount = all.filter((q) => q.source === 'bank_4000_dedup').length;
    const fundamentalsCount = all.filter((q) => q.source === 'fundamentals_500').length;
    const optionSets = new Set(all.map((q) => q.optionSetKey));

    const chapterMap = new Map<string, { total: number; optionSets: Set<string> }>();
    for (const q of all) {
      let entry = chapterMap.get(q.chapter);
      if (!entry) {
        entry = { total: 0, optionSets: new Set<string>() };
        chapterMap.set(q.chapter, entry);
      }
      entry.total++;
      entry.optionSets.add(q.optionSetKey);
    }

    // Order chapters by the official blueprint order first
    const orderedNames = [
      ...OFFICIAL_EXAM_BLUEPRINT.map((b) => b.chapter),
      ...Array.from(chapterMap.keys()).filter(
        (c) => !OFFICIAL_EXAM_BLUEPRINT.some((b) => b.chapter === c)
      ),
    ];

    const chapters = orderedNames
      .filter((name) => chapterMap.has(name))
      .map((chapter) => {
        const entry = chapterMap.get(chapter)!;
        return {
          chapter,
          totalCount: entry.total,
          uniqueConceptCount: entry.optionSets.size,
        };
      });

    return {
      totalUnique: all.length,
      dedupBankCount,
      fundamentalsCount,
      uniqueOptionSets: optionSets.size,
      chapters,
    };
  });

  readonly chapterNames = computed<string[]>(() =>
    this.summary().chapters.map((c) => c.chapter)
  );

  async ensureLoaded(): Promise<Question[]> {
    if (this._loaded()) {
      return this._questions();
    }
    if (this.loadPromise) {
      return this.loadPromise;
    }

    this._loading.set(true);
    this._error.set(null);

    this.loadPromise = (async () => {
      try {
        const [bankFile, fundamentalsFile] = await Promise.all([
          firstValueFrom(this.http.get<RawBankFile>('data/automobile_4000_dedup.json')),
          firstValueFrom(this.http.get<RawFundamentalsFile>('data/automobile_fundamentals_500.json')),
        ]);

        const unified = this.mergeAndVerify(bankFile, fundamentalsFile);
        this._questions.set(unified);
        this._loaded.set(true);
        return unified;
      } catch (err) {
        const message =
          err instanceof Error
            ? `Unable to load question bank: ${err.message}`
            : 'Unable to load question bank data.';
        this._error.set(message);
        this.loadPromise = null;
        throw err;
      } finally {
        this._loading.set(false);
      }
    })();

    return this.loadPromise;
  }

  private mergeAndVerify(bankFile: RawBankFile, fundamentalsFile: RawFundamentalsFile): Question[] {
    const seenKeys = new Set<string>();
    const result: Question[] = [];

    for (const raw of bankFile.questions) {
      const dedupKey = computeDeduplicationKey(raw.question, raw.options);
      if (seenKeys.has(dedupKey)) continue;
      seenKeys.add(dedupKey);

      result.push({
        id: raw.id,
        chapter: raw.chapter,
        topic: raw.topic,
        question: raw.question,
        options: { ...raw.options },
        answer: raw.answer,
        answerText: raw.answer_text,
        explanation: raw.explanation,
        source: 'bank_4000_dedup',
        normalizedQuestion: normalizeQuestionText(raw.question),
        optionSetKey: computeOptionSetKey(raw.options),
      });
    }

    for (const raw of fundamentalsFile.questions) {
      const options: Record<OptionKey, string> = { A: '', B: '', C: '', D: '' };
      for (const opt of raw.options) {
        options[opt.label] = opt.text;
      }
      const dedupKey = computeDeduplicationKey(raw.question, options);
      if (seenKeys.has(dedupKey)) continue;
      seenKeys.add(dedupKey);

      result.push({
        id: `FUND${String(raw.number).padStart(4, '0')}`,
        chapter: 'Automobile Fundamentals',
        topic: raw.topic,
        question: raw.question,
        options,
        answer: raw.answer,
        answerText: raw.answer_text,
        explanation: raw.explanation,
        shortcut: raw.shortcut,
        memoryTip: raw.memory_tip,
        source: 'fundamentals_500',
        normalizedQuestion: normalizeQuestionText(raw.question),
        optionSetKey: computeOptionSetKey(options),
      });
    }

    return result;
  }

  getQuestionsByIds(ids: readonly string[]): Question[] {
    const map = new Map(this._questions().map((q) => [q.id, q]));
    const resolved: Question[] = [];
    for (const id of ids) {
      const q = map.get(id);
      if (q) resolved.push(q);
    }
    return resolved;
  }

  generateExamQuestions(config: ExamConfig): Question[] {
    const all = this._questions();
    const recentIds = this.readRecentIds();
    const usedNormalized = new Set<string>();
    const usedOptionSets = new Set<string>();
    const selected: Question[] = [];

    if (config.mode === 'official_80') {
      const activeChapters =
        config.selectedChapters && config.selectedChapters.length > 0
          ? config.selectedChapters
          : OFFICIAL_EXAM_BLUEPRINT.map((b) => b.chapter);
      const isFullBlueprint =
        activeChapters.length === OFFICIAL_EXAM_BLUEPRINT.length &&
        OFFICIAL_EXAM_BLUEPRINT.every((b) => activeChapters.includes(b.chapter));

      if (isFullBlueprint) {
        // Exact 2026 Official Exam Pattern blueprint (sums to 80)
        for (const entry of OFFICIAL_EXAM_BLUEPRINT) {
          const chapterPool = all.filter((q) => q.chapter === entry.chapter);
          const picked = pickUniqueQuestions(
            chapterPool,
            entry.count,
            usedNormalized,
            usedOptionSets,
            recentIds
          );
          selected.push(...picked);
        }
        if (selected.length < config.totalQuestions) {
          const remaining = config.totalQuestions - selected.length;
          selected.push(
            ...pickUniqueQuestions(all, remaining, usedNormalized, usedOptionSets, recentIds)
          );
        }
        return selected.slice(0, config.totalQuestions);
      }

      // Custom subset of chapters: distribute 80 questions evenly across selected chapters
      const filteredPool = all.filter((q) => activeChapters.includes(q.chapter));
      const baseQuota = Math.floor(config.totalQuestions / activeChapters.length);
      const extra = config.totalQuestions % activeChapters.length;

      shuffleArray(activeChapters).forEach((chapter, idx) => {
        const target = baseQuota + (idx < extra ? 1 : 0);
        const chapterPool = filteredPool.filter((q) => q.chapter === chapter);
        selected.push(
          ...pickUniqueQuestions(chapterPool, target, usedNormalized, usedOptionSets, recentIds)
        );
      });

      if (selected.length < config.totalQuestions) {
        selected.push(
          ...pickUniqueQuestions(
            filteredPool,
            config.totalQuestions - selected.length,
            usedNormalized,
            usedOptionSets,
            recentIds
          )
        );
      }

      return selected.slice(0, config.totalQuestions);
    }

    if (config.mode === 'chapter_practice' && config.selectedChapter) {
      const chapterPool = all.filter((q) => q.chapter === config.selectedChapter);
      const count = Math.min(config.totalQuestions, chapterPool.length);
      return pickUniqueQuestions(chapterPool, count, usedNormalized, usedOptionSets, recentIds);
    }

    // Quick drill: balanced random across all chapters
    const perChapter = shuffleArray(OFFICIAL_EXAM_BLUEPRINT);
    const baseQuota = Math.floor(config.totalQuestions / perChapter.length);
    const extra = config.totalQuestions % perChapter.length;

    perChapter.forEach((entry, idx) => {
      const target = baseQuota + (idx < extra ? 1 : 0);
      if (target <= 0) return;
      const pool = all.filter((q) => q.chapter === entry.chapter);
      selected.push(
        ...pickUniqueQuestions(pool, target, usedNormalized, usedOptionSets, recentIds)
      );
    });

    if (selected.length < config.totalQuestions) {
      selected.push(
        ...pickUniqueQuestions(
          all,
          config.totalQuestions - selected.length,
          usedNormalized,
          usedOptionSets,
          recentIds
        )
      );
    }

    return shuffleArray(selected).slice(0, config.totalQuestions);
  }

  recordRecentIds(ids: readonly string[]): void {
    try {
      const existing = Array.from(this.readRecentIds());
      const merged = Array.from(new Set([...ids, ...existing])).slice(0, 240);
      localStorage.setItem(STORAGE_KEYS.recentQuestionIds, JSON.stringify(merged));
    } catch {
      // Ignore storage quota errors
    }
  }

  private readRecentIds(): Set<string> {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.recentQuestionIds);
      if (!raw) return new Set();
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? new Set(parsed.filter((x) => typeof x === 'string')) : new Set();
    } catch {
      return new Set();
    }
  }
}
