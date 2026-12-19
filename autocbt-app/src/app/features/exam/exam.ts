import { CommonModule } from '@angular/common';
import {
  Component,
  HostListener,
  OnDestroy,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import { OPTION_KEYS } from '../../core/constants/exam-blueprint';
import { CanLeaveExam } from '../../core/guards/exam-active.guard';
import { OptionKey, QuestionStatus } from '../../core/models/exam.models';
import { ExamSessionService } from '../../core/services/exam-session.service';
import { ThemeService } from '../../core/services/theme.service';
import { ToastService } from '../../core/services/toast.service';

export type PaletteFilter = 'all' | 'answered' | 'unanswered' | 'marked';

@Component({
  selector: 'app-exam',
  imports: [CommonModule],
  templateUrl: './exam.html',
  styleUrl: './exam.scss',
})
export class ExamComponent implements OnInit, OnDestroy, CanLeaveExam {
  private readonly router = inject(Router);
  protected readonly session = inject(ExamSessionService);
  protected readonly theme = inject(ThemeService);
  private readonly toast = inject(ToastService);

  protected readonly optionKeys = OPTION_KEYS;

  protected readonly paletteOpen = signal(false);
  protected readonly paletteFilter = signal<PaletteFilter>('all');
  protected readonly showInstructionsModal = signal(false);
  protected readonly showSubmitModal = signal(false);
  protected readonly isFullscreen = signal(false);

  private allowingNavigation = false;

  protected readonly filteredPaletteItems = computed(() => {
    const statuses = this.session.questionStatuses();
    const filter = this.paletteFilter();
    const items: Array<{ index: number; number: string; status: QuestionStatus }> = [];

    statuses.forEach((status, index) => {
      const include =
        filter === 'all' ||
        (filter === 'answered' && (status === 'answered' || status === 'answered_and_marked')) ||
        (filter === 'unanswered' && (status === 'not_answered' || status === 'not_visited')) ||
        (filter === 'marked' &&
          (status === 'marked_for_review' || status === 'answered_and_marked'));

      if (include) {
        items.push({
          index,
          number: String(index + 1).padStart(2, '0'),
          status,
        });
      }
    });

    return items;
  });

  protected readonly submitSummary = computed(() => {
    const c = this.session.paletteCounts();
    const total = c.total || 1;
    const answeredTotal = c.answered + c.answeredAndMarked;
    const markedOnly = c.markedForReview;
    const unansweredTotal = c.notAnswered + c.notVisited + markedOnly;
    return {
      total: c.total,
      answeredTotal,
      answeredPct: Math.round((answeredTotal / total) * 100),
      markedTotal: c.markedForReview + c.answeredAndMarked,
      markedPct: Math.round(((c.markedForReview + c.answeredAndMarked) / total) * 100),
      unansweredTotal,
      unansweredPct: Math.round((unansweredTotal / total) * 100),
    };
  });

  protected readonly formattedQuestionNumber = computed(() =>
    String(this.session.currentIndex() + 1).padStart(2, '0')
  );

  ngOnInit(): void {
    if (this.session.phase() !== 'active' || this.session.questions().length === 0) {
      this.allowingNavigation = true;
      this.router.navigate(['/']);
      return;
    }

    this.session.ensureTimerRunning();
    this.session.setAutoSubmitHandler(() => {
      this.allowingNavigation = true;
      this.toast.show('⏰ Time is up! Submitting self-test automatically…', 'warning', 4500);
      this.router.navigate(['/result']);
    });
  }

  ngOnDestroy(): void {
    this.session.setAutoSubmitHandler(null);
  }

  canLeave(): boolean {
    if (this.allowingNavigation || this.session.phase() !== 'active') {
      return true;
    }
    return window.confirm(
      'Your exam is still in progress. Your answers and timer are auto-saved locally. Leave the exam screen?'
    );
  }

  @HostListener('window:keydown', ['$event'])
  handleKeyDown(event: KeyboardEvent): void {
    if (this.session.phase() !== 'active') return;
    if (this.showInstructionsModal() || this.showSubmitModal()) {
      if (event.key === 'Escape') {
        this.showInstructionsModal.set(false);
        this.showSubmitModal.set(false);
      }
      return;
    }

    const target = event.target as HTMLElement | null;
    if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;

    const key = event.key.toUpperCase();

    if (key === '1' || key === 'A') {
      event.preventDefault();
      this.selectOption('A');
    } else if (key === '2' || key === 'B') {
      event.preventDefault();
      this.selectOption('B');
    } else if (key === '3' || key === 'C') {
      event.preventDefault();
      this.selectOption('C');
    } else if (key === '4' || key === 'D') {
      event.preventDefault();
      this.selectOption('D');
    } else if (key === 'X' || event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault();
      this.clearResponse();
    } else if (key === 'M') {
      event.preventDefault();
      this.markAndNext();
    } else if (key === 'P' || event.key === 'ArrowLeft') {
      event.preventDefault();
      this.previous();
    } else if (key === 'N' || event.key === 'Enter' || event.key === 'ArrowRight') {
      event.preventDefault();
      this.saveAndNext();
    } else if (event.key === 'Escape' && this.paletteOpen()) {
      this.paletteOpen.set(false);
    }
  }

  @HostListener('document:fullscreenchange')
  onFullscreenChange(): void {
    this.isFullscreen.set(!!document.fullscreenElement);
  }

  selectOption(option: OptionKey): void {
    this.session.selectOption(option);
  }

  clearResponse(): void {
    if (this.session.currentSelectedOption() === null) return;
    this.session.clearResponse();
    this.toast.show('Selected response cleared.', 'info', 1800);
  }

  markAndNext(): void {
    this.session.markAndNext();
    this.toast.show('Marked for review.', 'info', 1600);
  }

  saveAndNext(): void {
    if (!this.session.canGoNext()) {
      this.toast.show(
        `You have reached Question ${this.session.questions().length}. Review and submit when ready.`,
        'info',
        2600
      );
      this.openSubmitModal();
      return;
    }
    this.session.saveAndNext();
  }

  previous(): void {
    this.session.previousQuestion();
  }

  jumpTo(index: number): void {
    this.session.goToQuestion(index);
    this.paletteOpen.set(false);
  }

  setPaletteFilter(filter: PaletteFilter): void {
    this.paletteFilter.set(filter);
  }

  togglePalette(force?: boolean): void {
    this.paletteOpen.update((open) => (force !== undefined ? force : !open));
  }

  openInstructions(): void {
    this.showInstructionsModal.set(true);
  }

  closeInstructions(): void {
    this.showInstructionsModal.set(false);
  }

  openSubmitModal(): void {
    this.paletteOpen.set(false);
    this.showSubmitModal.set(true);
  }

  closeSubmitModal(): void {
    this.showSubmitModal.set(false);
  }

  async confirmSubmit(): Promise<void> {
    this.allowingNavigation = true;
    this.showSubmitModal.set(false);
    this.session.submitExam(false);
    this.toast.show('Self-test submitted successfully!', 'success', 2500);
    await this.router.navigate(['/result']);
  }

  async toggleFullscreen(): Promise<void> {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      this.toast.show('Fullscreen mode is not supported in this browser.', 'warning', 2200);
    }
  }
}
