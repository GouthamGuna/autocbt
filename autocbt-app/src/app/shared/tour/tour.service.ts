import { Injectable, computed, signal } from '@angular/core';
import { STORAGE_KEYS } from '../../core/constants/exam-blueprint';

export interface TourStep {
  id: string;
  icon: string;
  badge: string;
  title: string;
  description: string;
  mobileTip?: string;
  targetSelector?: string;
}

export interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
  radius: number;
}

export const HOME_TOUR_STEPS: readonly TourStep[] = [
  {
    id: 'welcome',
    icon: '🚀',
    badge: 'Welcome',
    title: 'Welcome to AutoCBT Self-Test',
    description:
      'Practice for the 2026 Diploma Automobile Engineering exam with 80 strictly non-repeating questions, 90 minutes timer, and +1.00 / -0.33 negative marking.',
    mobileTip: 'Designed for one-hand phone & tablet use — tap Next below to take a quick tour.',
  },
  {
    id: 'theme',
    icon: '🎨',
    badge: 'Day / Night',
    title: 'Switch Between Day & Night Themes',
    description:
      'Tap the sun/moon icon in the top bar anytime to toggle between Porcelain & Racing Teal (Day) and Carbon Cockpit & Electric Mint (Night).',
    mobileTip: 'Night mode reduces glare and saves OLED battery while studying at night.',
    targetSelector: '[data-tour="theme-toggle"]',
  },
  {
    id: 'history',
    icon: '📊',
    badge: 'History & Report',
    title: 'How History & Latest Report Work',
    description:
      'Every finished test is saved in History with the newest attempt on top. Clicking "View Latest Report →" opens the full question-by-question report (/result) for that newest attempt only.',
    mobileTip: 'Tip: Use Print / Save PDF on /result before starting a new test to keep older reports.',
    targetSelector: '[data-tour="history-link"]',
  },
  {
    id: 'chapters',
    icon: '📚',
    badge: '11 Subjects',
    title: 'Official Blueprint & Subject Filter',
    description:
      'All 11 Diploma subjects are included with the exact 2026 weightage (total 80 Qs). Uncheck any subject if you want a custom focused test.',
    mobileTip: 'Scroll inside the chapter list on mobile or use Select All / Clear.',
    targetSelector: '[data-tour="chapter-selector"]',
  },
  {
    id: 'launch',
    icon: '⏱️',
    badge: 'Auto-Save',
    title: 'Start Full Mock or Quick 20-Q Drill',
    description:
      'Start the full 80-Question Self-Test (90 mins) or try a Quick 20-Q Drill (20 mins). Your active answers and timer auto-save so a page refresh will not lose progress.',
    mobileTip: 'Use the Resume banner at the top anytime you return mid-test.',
    targetSelector: '[data-tour="launch-bar"]',
  },
  {
    id: 'palette',
    icon: '📋',
    badge: 'Mobile Tip',
    title: 'Use the Question Palette Anytime',
    description:
      'During the exam, tap the 📋 Palette (80) button to see all 80 question numbers, filter by Answered / Left / Marked, and jump straight to any question.',
    mobileTip: 'Color guide: Green = Answered · Rose = Not Answered · Violet = Marked · Gray = Not Visited.',
  },
] as const;

@Injectable({ providedIn: 'root' })
export class TourService {
  private readonly _active = signal(false);
  private readonly _stepIndex = signal(0);
  private readonly _steps = signal<readonly TourStep[]>(HOME_TOUR_STEPS);
  private readonly _spotlight = signal<SpotlightRect | null>(null);

  private activeTargetEl: HTMLElement | null = null;
  private rafId: number | null = null;
  private settleTimers: ReturnType<typeof setTimeout>[] = [];

  readonly active = this._active.asReadonly();
  readonly stepIndex = this._stepIndex.asReadonly();
  readonly steps = this._steps.asReadonly();
  readonly spotlight = this._spotlight.asReadonly();

  readonly currentStep = computed<TourStep | null>(() => {
    if (!this._active()) return null;
    return this._steps()[this._stepIndex()] ?? null;
  });

  readonly isFirstStep = computed(() => this._stepIndex() === 0);
  readonly isLastStep = computed(() => this._stepIndex() >= this._steps().length - 1);
  readonly progressPercent = computed(() => {
    const total = this._steps().length;
    if (total === 0) return 0;
    return Math.round(((this._stepIndex() + 1) / total) * 100);
  });

  maybeAutoStart(): void {
    try {
      if (localStorage.getItem(STORAGE_KEYS.tourCompleted) === 'true') {
        return;
      }
    } catch {
      return;
    }
    setTimeout(() => {
      if (!this._active()) {
        this.start();
      }
    }, 550);
  }

  start(steps: readonly TourStep[] = HOME_TOUR_STEPS): void {
    this._steps.set(steps);
    this._stepIndex.set(0);
    this._active.set(true);
    this.focusCurrentTarget(true);
  }

  next(): void {
    if (this.isLastStep()) {
      this.finish();
      return;
    }
    this._stepIndex.update((i) => i + 1);
    this.focusCurrentTarget(true);
  }

  previous(): void {
    if (this.isFirstStep()) return;
    this._stepIndex.update((i) => i - 1);
    this.focusCurrentTarget(true);
  }

  goTo(index: number): void {
    if (index < 0 || index >= this._steps().length) return;
    this._stepIndex.set(index);
    this.focusCurrentTarget(true);
  }

  skip(): void {
    this.finish();
  }

  finish(): void {
    this.clearTimers();
    this.activeTargetEl = null;
    this._spotlight.set(null);
    this._active.set(false);
    try {
      localStorage.setItem(STORAGE_KEYS.tourCompleted, 'true');
    } catch {
      // Ignore storage quota errors
    }
  }

  recalculateSpotlight(): void {
    if (!this._active() || !this.activeTargetEl) return;
    if (this.rafId !== null) return;
    this.rafId = requestAnimationFrame(() => {
      this.rafId = null;
      this.measureTarget(this.activeTargetEl);
    });
  }

  private focusCurrentTarget(shouldScroll: boolean): void {
    this.clearTimers();
    const selector = this.currentStep()?.targetSelector;
    if (!selector || typeof document === 'undefined') {
      this.activeTargetEl = null;
      this._spotlight.set(null);
      return;
    }

    const el = document.querySelector<HTMLElement>(selector);
    if (!el) {
      this.activeTargetEl = null;
      this._spotlight.set(null);
      return;
    }

    this.activeTargetEl = el;

    if (shouldScroll) {
      const scroller = el.closest<HTMLElement>('.page-scroll');
      const isFixedHeader = !!el.closest('.portal-header, .exam-top-bar');
      if (isFixedHeader) {
        scroller?.scrollTo({ top: 0, behavior: 'smooth' });
      } else if (scroller) {
        const scrollerRect = scroller.getBoundingClientRect();
        const rect = el.getBoundingClientRect();
        const isSmallScreen = window.innerWidth <= 680;
        const offsetInside = isSmallScreen
          ? Math.max(16, scrollerRect.height * 0.14)
          : Math.max(24, (scrollerRect.height - rect.height) / 2);
        const targetTop = scroller.scrollTop + (rect.top - scrollerRect.top) - offsetInside;
        scroller.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' });
      } else {
        el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
      }
    }

    // Measure immediately and again after smooth scroll settles
    this.measureTarget(el);
    for (const delay of [120, 280, 480]) {
      this.settleTimers.push(setTimeout(() => this.measureTarget(el), delay));
    }
  }

  private measureTarget(el: HTMLElement | null): void {
    if (!el || !this._active()) {
      this._spotlight.set(null);
      return;
    }
    const r = el.getBoundingClientRect();
    const pad = r.width < 120 && r.height < 60 ? 6 : 8;
    const computedRadius = parseFloat(window.getComputedStyle(el).borderRadius || '12') || 12;

    this._spotlight.set({
      top: Math.max(4, r.top - pad),
      left: Math.max(4, r.left - pad),
      width: Math.min(window.innerWidth - 8, r.width + pad * 2),
      height: Math.min(window.innerHeight - 8, r.height + pad * 2),
      radius: Math.min(20, Math.max(10, computedRadius + 2)),
    });
  }

  private clearTimers(): void {
    for (const t of this.settleTimers) {
      clearTimeout(t);
    }
    this.settleTimers = [];
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }
}
