import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  EXAM_DURATION_MINUTES,
  EXAM_TOTAL_QUESTIONS,
  NEGATIVE_MARK,
  OFFICIAL_EXAM_BLUEPRINT,
  OFFICIAL_EXAM_CONFIG,
  POSITIVE_MARK,
} from '../../core/constants/exam-blueprint';
import { ExamSessionService } from '../../core/services/exam-session.service';
import { QuestionBankService } from '../../core/services/question-bank.service';
import { ThemeService } from '../../core/services/theme.service';
import { ToastService } from '../../core/services/toast.service';
import { formatDuration } from '../../core/utils/question-normalizer';
import { AppFooterComponent } from '../../shared/footer/app-footer';
import { TourService } from '../../shared/tour/tour.service';

@Component({
  selector: 'app-instructions',
  imports: [CommonModule, RouterLink, AppFooterComponent],
  templateUrl: './instructions.html',
  styleUrl: './instructions.scss',
})
export class InstructionsComponent implements OnInit {
  private readonly router = inject(Router);
  protected readonly bank = inject(QuestionBankService);
  protected readonly session = inject(ExamSessionService);
  protected readonly theme = inject(ThemeService);
  protected readonly tour = inject(TourService);
  private readonly toast = inject(ToastService);

  protected readonly blueprint = OFFICIAL_EXAM_BLUEPRINT;
  protected readonly totalQuestions = EXAM_TOTAL_QUESTIONS;
  protected readonly durationMinutes = EXAM_DURATION_MINUTES;
  protected readonly positiveMark = POSITIVE_MARK;
  protected readonly negativeMark = NEGATIVE_MARK;

  protected readonly selectedChapters = signal<Set<string>>(
    new Set(OFFICIAL_EXAM_BLUEPRINT.map((b) => b.chapter))
  );
  protected readonly starting = signal(false);

  protected readonly chapterCards = computed(() => {
    const summaryMap = new Map(this.bank.summary().chapters.map((c) => [c.chapter, c]));
    return OFFICIAL_EXAM_BLUEPRINT.map((entry) => {
      const info = summaryMap.get(entry.chapter);
      return {
        chapter: entry.chapter,
        quota: entry.count,
        totalCount: info?.totalCount ?? 0,
        uniqueConceptCount: info?.uniqueConceptCount ?? 0,
      };
    });
  });

  protected readonly selectedCount = computed(() => this.selectedChapters().size);
  protected readonly allSelected = computed(
    () => this.selectedChapters().size === OFFICIAL_EXAM_BLUEPRINT.length
  );
  protected readonly canStart = computed(
    () => this.selectedChapters().size > 0 && this.bank.loaded() && !this.starting()
  );
  protected readonly availableSelectedPool = computed(() => {
    const selected = this.selectedChapters();
    return this.chapterCards()
      .filter((c) => selected.has(c.chapter))
      .reduce((sum, c) => sum + c.totalCount, 0);
  });

  protected readonly savedSessionTime = computed(() => {
    const saved = this.session.savedSession();
    return saved ? formatDuration(saved.timeRemainingSeconds, true) : '';
  });

  protected readonly savedSessionAnswered = computed(() => {
    const saved = this.session.savedSession();
    if (!saved) return 0;
    return Object.values(saved.answers ?? {}).filter((v) => v != null).length;
  });

  ngOnInit(): void {
    this.bank.ensureLoaded().catch(() => {
      this.toast.show('Failed to load question bank files.', 'danger', 4500);
    });
    this.tour.maybeAutoStart();
  }

  startTour(): void {
    this.tour.start();
  }

  isChapterSelected(chapter: string): boolean {
    return this.selectedChapters().has(chapter);
  }

  toggleChapter(chapter: string): void {
    this.selectedChapters.update((current) => {
      const next = new Set(current);
      if (next.has(chapter)) next.delete(chapter);
      else next.add(chapter);
      return next;
    });
  }

  selectAllChapters(): void {
    this.selectedChapters.set(new Set(OFFICIAL_EXAM_BLUEPRINT.map((b) => b.chapter)));
  }

  clearAllChapters(): void {
    this.selectedChapters.set(new Set());
  }

  async startOfficialTest(): Promise<void> {
    if (!this.canStart()) return;
    this.starting.set(true);
    try {
      const selected = Array.from(this.selectedChapters());
      await this.session.startNewExam({
        ...OFFICIAL_EXAM_CONFIG,
        title: this.allSelected()
          ? 'Automobile Engineering Self-Assessment'
          : `Custom Assessment (${selected.length} Domains)`,
        selectedChapters: selected,
      });
      this.toast.show(
        '80-Question Self-Test started! 100% non-repeated questions.',
        'success',
        3000
      );
      await this.router.navigate(['/exam']);
    } catch {
      this.toast.show('Unable to start the test. Please try again.', 'danger');
    } finally {
      this.starting.set(false);
    }
  }

  async startQuickDrill(): Promise<void> {
    if (!this.bank.loaded() || this.starting()) return;
    this.starting.set(true);
    try {
      await this.session.startNewExam({
        mode: 'quick_20',
        title: 'Quick 20-Question Drill',
        totalQuestions: 20,
        durationMinutes: 20,
        positiveMark: POSITIVE_MARK,
        negativeMark: NEGATIVE_MARK,
      });
      this.toast.show('Quick 20-Question Drill started (20 mins)!', 'info', 2800);
      await this.router.navigate(['/exam']);
    } catch {
      this.toast.show('Unable to start quick drill.', 'danger');
    } finally {
      this.starting.set(false);
    }
  }

  async resumeAttempt(): Promise<void> {
    this.starting.set(true);
    try {
      const ok = await this.session.resumeSavedExam();
      if (ok) {
        this.toast.show('Resumed your saved exam session.', 'info', 2500);
        await this.router.navigate(['/exam']);
      } else {
        this.toast.show('Saved session could not be restored.', 'warning');
      }
    } finally {
      this.starting.set(false);
    }
  }

  discardAttempt(): void {
    this.session.discardSavedExam();
    this.toast.show('Saved attempt discarded.', 'info', 2200);
  }
}
