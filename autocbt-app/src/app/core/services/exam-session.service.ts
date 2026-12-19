import { Injectable, OnDestroy, computed, inject, signal } from '@angular/core';
import { OFFICIAL_EXAM_CONFIG, STORAGE_KEYS } from '../constants/exam-blueprint';
import {
  ChapterStat,
  ExamAttemptSummary,
  ExamConfig,
  ExamPhase,
  ExamResult,
  OptionKey,
  PaletteCounts,
  PersistedExamSession,
  Question,
  QuestionStatus,
  ReviewedQuestion,
} from '../models/exam.models';
import { formatDuration, roundMarks } from '../utils/question-normalizer';
import { QuestionBankService } from './question-bank.service';

@Injectable({ providedIn: 'root' })
export class ExamSessionService implements OnDestroy {
  private readonly bank = inject(QuestionBankService);

  private readonly _phase = signal<ExamPhase>('idle');
  private readonly _attemptId = signal<string>('');
  private readonly _config = signal<ExamConfig>(OFFICIAL_EXAM_CONFIG);
  private readonly _questions = signal<Question[]>([]);
  private readonly _currentIndex = signal<number>(0);
  private readonly _answers = signal<Record<string, OptionKey | null>>({});
  private readonly _markedIds = signal<string[]>([]);
  private readonly _visitedIds = signal<string[]>([]);
  private readonly _timeRemainingSeconds = signal<number>(OFFICIAL_EXAM_CONFIG.durationMinutes * 60);
  private readonly _startedAt = signal<string>('');
  private readonly _result = signal<ExamResult | null>(this.readLastResult());
  private readonly _history = signal<ExamAttemptSummary[]>(this.readHistory());
  private readonly _savedSessionMeta = signal<PersistedExamSession | null>(this.readPersistedSession());

  private timerHandle: ReturnType<typeof setInterval> | null = null;
  private onAutoSubmitCallback: (() => void) | null = null;

  readonly phase = this._phase.asReadonly();
  readonly config = this._config.asReadonly();
  readonly questions = this._questions.asReadonly();
  readonly currentIndex = this._currentIndex.asReadonly();
  readonly answers = this._answers.asReadonly();
  readonly timeRemainingSeconds = this._timeRemainingSeconds.asReadonly();
  readonly result = this._result.asReadonly();
  readonly history = this._history.asReadonly();
  readonly savedSession = this._savedSessionMeta.asReadonly();

  readonly currentQuestion = computed<Question | null>(() => {
    const qs = this._questions();
    const idx = this._currentIndex();
    return qs[idx] ?? null;
  });

  readonly currentSelectedOption = computed<OptionKey | null>(() => {
    const q = this.currentQuestion();
    if (!q) return null;
    return this._answers()[q.id] ?? null;
  });

  readonly currentIsMarked = computed<boolean>(() => {
    const q = this.currentQuestion();
    if (!q) return false;
    return this._markedIds().includes(q.id);
  });

  readonly questionStatuses = computed<QuestionStatus[]>(() => {
    const qs = this._questions();
    const answers = this._answers();
    const markedSet = new Set(this._markedIds());
    const visitedSet = new Set(this._visitedIds());

    return qs.map((q) => {
      const answered = answers[q.id] != null;
      const marked = markedSet.has(q.id);
      if (answered && marked) return 'answered_and_marked';
      if (marked) return 'marked_for_review';
      if (answered) return 'answered';
      if (visitedSet.has(q.id)) return 'not_answered';
      return 'not_visited';
    });
  });

  readonly paletteCounts = computed<PaletteCounts>(() => {
    const statuses = this.questionStatuses();
    let answered = 0;
    let notAnswered = 0;
    let markedForReview = 0;
    let answeredAndMarked = 0;
    let notVisited = 0;

    for (const s of statuses) {
      switch (s) {
        case 'answered':
          answered++;
          break;
        case 'not_answered':
          notAnswered++;
          break;
        case 'marked_for_review':
          markedForReview++;
          break;
        case 'answered_and_marked':
          answeredAndMarked++;
          break;
        case 'not_visited':
          notVisited++;
          break;
      }
    }

    return {
      answered,
      notAnswered,
      markedForReview,
      answeredAndMarked,
      notVisited,
      total: statuses.length,
    };
  });

  readonly formattedTime = computed(() => formatDuration(this._timeRemainingSeconds(), true));
  readonly isLowTime = computed(() => this._timeRemainingSeconds() <= 300 && this._timeRemainingSeconds() > 60);
  readonly isCriticalTime = computed(() => this._timeRemainingSeconds() <= 60);
  readonly canGoPrev = computed(() => this._currentIndex() > 0);
  readonly canGoNext = computed(() => this._currentIndex() < this._questions().length - 1);

  readonly progressPercent = computed(() => {
    const total = this._questions().length;
    if (total === 0) return 0;
    const c = this.paletteCounts();
    return Math.round(((c.answered + c.answeredAndMarked) / total) * 100);
  });

  setAutoSubmitHandler(cb: (() => void) | null): void {
    this.onAutoSubmitCallback = cb;
  }

  async startNewExam(config: ExamConfig): Promise<void> {
    await this.bank.ensureLoaded();
    const questions = this.bank.generateExamQuestions(config);
    const attemptId = `CBT-${Date.now()}`;
    const firstId = questions[0]?.id;

    this.stopTimer();
    this._attemptId.set(attemptId);
    this._config.set(config);
    this._questions.set(questions);
    this._currentIndex.set(0);
    this._answers.set({});
    this._markedIds.set([]);
    this._visitedIds.set(firstId ? [firstId] : []);
    this._timeRemainingSeconds.set(config.durationMinutes * 60);
    this._startedAt.set(new Date().toISOString());
    this._phase.set('active');

    this.bank.recordRecentIds(questions.map((q) => q.id));
    this.persistActiveSession();
    this.startTimer();
  }

  async resumeSavedExam(): Promise<boolean> {
    const saved = this.readPersistedSession();
    if (!saved) return false;
    await this.bank.ensureLoaded();
    const questions = this.bank.getQuestionsByIds(saved.questionIds);
    if (questions.length === 0) {
      this.clearPersistedSession();
      return false;
    }

    this.stopTimer();
    this._attemptId.set(saved.attemptId);
    this._config.set(saved.config);
    this._questions.set(questions);
    this._currentIndex.set(Math.min(saved.currentIndex, questions.length - 1));
    this._answers.set(saved.answers ?? {});
    this._markedIds.set(saved.markedIds ?? []);
    this._visitedIds.set(saved.visitedIds ?? [questions[0].id]);
    this._timeRemainingSeconds.set(Math.max(1, saved.timeRemainingSeconds));
    this._startedAt.set(saved.startedAt);
    this._phase.set('active');

    this.startTimer();
    return true;
  }

  discardSavedExam(): void {
    this.clearPersistedSession();
    this.stopTimer();
    if (this._phase() === 'active') {
      this._phase.set('idle');
    }
  }

  selectOption(option: OptionKey): void {
    const q = this.currentQuestion();
    if (!q || this._phase() !== 'active') return;
    this._answers.update((prev) => ({ ...prev, [q.id]: option }));
    this.markVisited(q.id);
    this.persistActiveSession();
  }

  clearResponse(): void {
    const q = this.currentQuestion();
    if (!q || this._phase() !== 'active') return;
    this._answers.update((prev) => {
      const next = { ...prev };
      delete next[q.id];
      return next;
    });
    this.persistActiveSession();
  }

  toggleMarkForReview(): void {
    const q = this.currentQuestion();
    if (!q || this._phase() !== 'active') return;
    this._markedIds.update((list) =>
      list.includes(q.id) ? list.filter((id) => id !== q.id) : [...list, q.id]
    );
    this.markVisited(q.id);
    this.persistActiveSession();
  }

  markAndNext(): void {
    const q = this.currentQuestion();
    if (!q || this._phase() !== 'active') return;
    if (!this._markedIds().includes(q.id)) {
      this._markedIds.update((list) => [...list, q.id]);
    }
    if (this.canGoNext()) {
      this.goToQuestion(this._currentIndex() + 1);
    } else {
      this.persistActiveSession();
    }
  }

  saveAndNext(): void {
    if (this._phase() !== 'active') return;
    if (this.canGoNext()) {
      this.goToQuestion(this._currentIndex() + 1);
    } else {
      this.persistActiveSession();
    }
  }

  previousQuestion(): void {
    if (this.canGoPrev()) {
      this.goToQuestion(this._currentIndex() - 1);
    }
  }

  goToQuestion(index: number): void {
    const qs = this._questions();
    if (index < 0 || index >= qs.length) return;
    this._currentIndex.set(index);
    const target = qs[index];
    if (target) {
      this.markVisited(target.id);
    }
    this.persistActiveSession();
  }

  submitExam(autoSubmitted = false): ExamResult {
    this.stopTimer();
    const config = this._config();
    const qs = this._questions();
    const answers = this._answers();
    const markedSet = new Set(this._markedIds());

    let correct = 0;
    let wrong = 0;
    let unattempted = 0;

    const chapterAgg = new Map<
      string,
      { total: number; correct: number; wrong: number; unattempted: number }
    >();

    const items: ReviewedQuestion[] = qs.map((q, index) => {
      const selectedOption = answers[q.id] ?? null;
      let status: 'correct' | 'wrong' | 'unattempted' = 'unattempted';
      let marksAwarded = 0;

      if (selectedOption === null) {
        unattempted++;
      } else if (selectedOption === q.answer) {
        status = 'correct';
        correct++;
        marksAwarded = config.positiveMark;
      } else {
        status = 'wrong';
        wrong++;
        marksAwarded = -config.negativeMark;
      }

      let ch = chapterAgg.get(q.chapter);
      if (!ch) {
        ch = { total: 0, correct: 0, wrong: 0, unattempted: 0 };
        chapterAgg.set(q.chapter, ch);
      }
      ch.total++;
      if (status === 'correct') ch.correct++;
      else if (status === 'wrong') ch.wrong++;
      else ch.unattempted++;

      return {
        index,
        question: q,
        selectedOption,
        status,
        marksAwarded: roundMarks(marksAwarded),
        isMarked: markedSet.has(q.id),
      };
    });

    const positiveScore = roundMarks(correct * config.positiveMark);
    const negativePenalty = roundMarks(wrong * config.negativeMark);
    const netScore = roundMarks(positiveScore - negativePenalty);
    const maxScore = roundMarks(qs.length * config.positiveMark);
    const attempted = correct + wrong;
    const accuracy = attempted > 0 ? roundMarks((correct / attempted) * 100) : 0;
    const percentage = maxScore > 0 ? roundMarks((Math.max(0, netScore) / maxScore) * 100) : 0;
    const timeAllowedSeconds = config.durationMinutes * 60;
    const timeTakenSeconds = Math.max(0, timeAllowedSeconds - this._timeRemainingSeconds());

    const chapterStats: ChapterStat[] = Array.from(chapterAgg.entries()).map(([chapter, s]) => {
      const chAttempted = s.correct + s.wrong;
      return {
        chapter,
        total: s.total,
        correct: s.correct,
        wrong: s.wrong,
        unattempted: s.unattempted,
        score: roundMarks(s.correct * config.positiveMark - s.wrong * config.negativeMark),
        accuracy: chAttempted > 0 ? roundMarks((s.correct / chAttempted) * 100) : 0,
      };
    });

    const result: ExamResult = {
      attemptId: this._attemptId() || `CBT-${Date.now()}`,
      completedAt: new Date().toISOString(),
      config,
      totalQuestions: qs.length,
      attempted,
      correct,
      wrong,
      unattempted,
      positiveScore,
      negativePenalty,
      netScore,
      maxScore,
      percentage,
      accuracy,
      timeTakenSeconds,
      timeAllowedSeconds,
      autoSubmitted,
      chapterStats,
      items,
    };

    this._result.set(result);
    this._phase.set('submitted');
    this.clearPersistedSession();
    this.saveLastResult(result);
    this.appendHistory({
      attemptId: result.attemptId,
      completedAt: result.completedAt,
      title: result.config.title,
      mode: result.config.mode,
      totalQuestions: result.totalQuestions,
      correct: result.correct,
      wrong: result.wrong,
      unattempted: result.unattempted,
      netScore: result.netScore,
      maxScore: result.maxScore,
      percentage: result.percentage,
      accuracy: result.accuracy,
      timeTakenSeconds: result.timeTakenSeconds,
    });

    return result;
  }

  clearHistory(): void {
    this._history.set([]);
    try {
      localStorage.removeItem(STORAGE_KEYS.attemptHistory);
    } catch {
      // Ignore storage error
    }
  }

  ensureTimerRunning(): void {
    if (this._phase() === 'active' && !this.timerHandle) {
      this.startTimer();
    }
  }

  pauseTimer(): void {
    this.stopTimer();
    if (this._phase() === 'active') {
      this.persistActiveSession();
    }
  }

  ngOnDestroy(): void {
    this.stopTimer();
  }

  private markVisited(id: string): void {
    if (!this._visitedIds().includes(id)) {
      this._visitedIds.update((list) => [...list, id]);
    }
  }

  private startTimer(): void {
    this.stopTimer();
    this.timerHandle = setInterval(() => {
      if (this._phase() !== 'active') {
        this.stopTimer();
        return;
      }
      const next = this._timeRemainingSeconds() - 1;
      if (next <= 0) {
        this._timeRemainingSeconds.set(0);
        this.submitExam(true);
        this.onAutoSubmitCallback?.();
        return;
      }
      this._timeRemainingSeconds.set(next);
      // Persist every 5 seconds to keep disk writes minimal while safe against refreshes
      if (next % 5 === 0) {
        this.persistActiveSession();
      }
    }, 1000);
  }

  private stopTimer(): void {
    if (this.timerHandle !== null) {
      clearInterval(this.timerHandle);
      this.timerHandle = null;
    }
  }

  private persistActiveSession(): void {
    if (this._phase() !== 'active') return;
    const payload: PersistedExamSession = {
      attemptId: this._attemptId(),
      config: this._config(),
      questionIds: this._questions().map((q) => q.id),
      currentIndex: this._currentIndex(),
      answers: this._answers(),
      markedIds: this._markedIds(),
      visitedIds: this._visitedIds(),
      timeRemainingSeconds: this._timeRemainingSeconds(),
      startedAt: this._startedAt(),
      lastSavedAt: new Date().toISOString(),
    };
    this._savedSessionMeta.set(payload);
    try {
      localStorage.setItem(STORAGE_KEYS.activeSession, JSON.stringify(payload));
    } catch {
      // Ignore storage errors
    }
  }

  private clearPersistedSession(): void {
    this._savedSessionMeta.set(null);
    try {
      localStorage.removeItem(STORAGE_KEYS.activeSession);
    } catch {
      // Ignore
    }
  }

  private readPersistedSession(): PersistedExamSession | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.activeSession);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as PersistedExamSession;
      if (!parsed?.questionIds?.length || parsed.timeRemainingSeconds <= 0) return null;
      return parsed;
    } catch {
      return null;
    }
  }

  private saveLastResult(result: ExamResult): void {
    try {
      localStorage.setItem(STORAGE_KEYS.lastResult, JSON.stringify(result));
    } catch {
      // Ignore
    }
  }

  private readLastResult(): ExamResult | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.lastResult);
      return raw ? (JSON.parse(raw) as ExamResult) : null;
    } catch {
      return null;
    }
  }

  private appendHistory(entry: ExamAttemptSummary): void {
    const updated = [entry, ...this._history()].slice(0, 30);
    this._history.set(updated);
    try {
      localStorage.setItem(STORAGE_KEYS.attemptHistory, JSON.stringify(updated));
    } catch {
      // Ignore
    }
  }

  private readHistory(): ExamAttemptSummary[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.attemptHistory);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
}
