import { CommonModule } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ExamSessionService } from '../../core/services/exam-session.service';
import { ThemeService } from '../../core/services/theme.service';
import { ToastService } from '../../core/services/toast.service';
import { formatDuration } from '../../core/utils/question-normalizer';
import { AppFooterComponent } from '../../shared/footer/app-footer';
import { TourService, TourStep } from '../../shared/tour/tour.service';

const HISTORY_TOUR_STEPS: readonly TourStep[] = [
  {
    id: 'history-guide',
    icon: '💡',
    badge: 'Latest Report',
    title: 'How View Latest Report Works',
    description:
      'Your most recently finished test always appears at the top of the table. Only that latest test has its full question-by-question report saved for /result.',
    mobileTip: 'Tap Print / Save PDF on /result to keep a copy before starting another test.',
    targetSelector: '[data-tour="report-guide"]',
  },
  {
    id: 'history-stats',
    icon: '📈',
    badge: 'Summary',
    title: 'Track Your Progress',
    description:
      'Total Attempts counts completed tests, Best Score highlights your highest percentage, and Average Accuracy shows your mean accuracy across all saved attempts.',
    mobileTip: 'All history is stored privately in your browser — no login needed.',
    targetSelector: '[data-tour="history-stats"]',
  },
  {
    id: 'history-table',
    icon: '📋',
    badge: 'Newest First',
    title: 'Newest Attempt Is Always on Top',
    description:
      'The top row marked "LATEST" matches the "View Latest Report →" button. Older rows keep your score, accuracy, counts, and time taken (up to 30 attempts).',
    mobileTip: 'On small screens, swipe the table left/right to see every column.',
    targetSelector: '[data-tour="history-table"]',
  },
];

@Component({
  selector: 'app-history',
  imports: [CommonModule, RouterLink, AppFooterComponent],
  templateUrl: './history.html',
  styleUrl: './history.scss',
})
export class HistoryComponent {
  protected readonly session = inject(ExamSessionService);
  protected readonly theme = inject(ThemeService);
  private readonly toast = inject(ToastService);
  private readonly tour = inject(TourService);

  protected readonly bestScore = computed(() => {
    const list = this.session.history();
    if (list.length === 0) return 0;
    return Math.max(...list.map((a) => a.percentage));
  });

  protected readonly avgAccuracy = computed(() => {
    const list = this.session.history();
    if (list.length === 0) return 0;
    const sum = list.reduce((acc, a) => acc + a.accuracy, 0);
    return Math.round((sum / list.length) * 100) / 100;
  });

  protected readonly latestAttempt = computed(() => this.session.history()[0] ?? null);

  formatTime(seconds: number): string {
    return formatDuration(seconds, false);
  }

  startTour(): void {
    this.tour.start(HISTORY_TOUR_STEPS);
  }

  clearAll(): void {
    this.session.clearHistory();
    this.toast.show('Attempt history cleared.', 'info');
  }
}
