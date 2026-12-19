import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { OPTION_KEYS } from '../../core/constants/exam-blueprint';
import { ExamSessionService } from '../../core/services/exam-session.service';
import { ThemeService } from '../../core/services/theme.service';
import { formatDuration } from '../../core/utils/question-normalizer';
import { AppFooterComponent } from '../../shared/footer/app-footer';

export type ReviewFilter = 'all' | 'correct' | 'wrong' | 'unattempted';

const PAGE_SIZE = 10;

@Component({
  selector: 'app-result',
  imports: [CommonModule, RouterLink, AppFooterComponent],
  templateUrl: './result.html',
  styleUrl: './result.scss',
})
export class ResultComponent implements OnInit {
  private readonly router = inject(Router);
  protected readonly session = inject(ExamSessionService);
  protected readonly theme = inject(ThemeService);

  protected readonly optionKeys = OPTION_KEYS;
  protected readonly pageSize = PAGE_SIZE;

  protected readonly filter = signal<ReviewFilter>('all');
  protected readonly page = signal(1);

  protected readonly result = this.session.result;

  protected readonly stampLabel = computed(() => {
    const r = this.result();
    if (!r) return '';
    if (r.percentage >= 75) return 'EXCELLENCE / QUALIFIED';
    if (r.percentage >= 50) return 'QUALIFIED';
    return 'NEEDS REVIEW';
  });

  protected readonly stampPositive = computed(() => (this.result()?.percentage ?? 0) >= 50);

  protected readonly filteredItems = computed(() => {
    const r = this.result();
    if (!r) return [];
    const f = this.filter();
    if (f === 'all') return r.items;
    return r.items.filter((item) => item.status === f);
  });

  protected readonly totalPages = computed(() =>
    Math.max(1, Math.ceil(this.filteredItems().length / PAGE_SIZE))
  );

  protected readonly pageItems = computed(() => {
    const items = this.filteredItems();
    const p = Math.min(this.page(), this.totalPages());
    const start = (p - 1) * PAGE_SIZE;
    return items.slice(start, start + PAGE_SIZE);
  });

  protected readonly pageButtons = computed(() => {
    const total = this.filteredItems().length;
    const pages = this.totalPages();
    const buttons: Array<{ page: number; label: string }> = [];
    for (let p = 1; p <= pages; p++) {
      const start = (p - 1) * PAGE_SIZE + 1;
      const end = Math.min(p * PAGE_SIZE, total);
      const pad = (n: number) => String(n).padStart(2, '0');
      buttons.push({
        page: p,
        label: pages === 1 ? 'Page 1' : `${pad(start)}–${pad(end)}`,
      });
    }
    return buttons;
  });

  protected readonly rangeText = computed(() => {
    const total = this.filteredItems().length;
    if (total === 0) return 'No matching questions';
    const start = (this.page() - 1) * PAGE_SIZE + 1;
    const end = Math.min(this.page() * PAGE_SIZE, total);
    return `Showing Questions ${String(start).padStart(2, '0')}–${String(end).padStart(2, '0')} of ${total}`;
  });

  ngOnInit(): void {
    if (!this.result()) {
      this.router.navigate(['/']);
    }
  }

  setFilter(f: ReviewFilter): void {
    this.filter.set(f);
    this.page.set(1);
  }

  goToPage(p: number): void {
    if (p < 1 || p > this.totalPages()) return;
    this.page.set(p);
  }

  formatMinutesSeconds(seconds: number): string {
    const safe = Math.max(0, Math.floor(seconds));
    const m = Math.floor(safe / 60);
    const s = safe % 60;
    return `${m}m ${s}s`;
  }

  formatFull(seconds: number): string {
    return formatDuration(seconds, true);
  }

  chapterFillClass(accuracy: number): string {
    if (accuracy >= 70) return 'fill-high';
    if (accuracy >= 40) return 'fill-mid';
    return 'fill-low';
  }

  printReport(): void {
    window.print();
  }
}
