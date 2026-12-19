import { CommonModule } from '@angular/common';
import { Component, HostListener, OnDestroy, OnInit, computed, inject } from '@angular/core';
import { TourService } from './tour.service';

@Component({
  selector: 'app-tour',
  imports: [CommonModule],
  templateUrl: './app-tour.html',
  styleUrl: './app-tour.scss',
})
export class AppTourComponent implements OnInit, OnDestroy {
  protected readonly tour = inject(TourService);

  private readonly captureScrollHandler = () => {
    this.tour.recalculateSpotlight();
  };

  ngOnInit(): void {
    if (typeof document !== 'undefined') {
      document.addEventListener('scroll', this.captureScrollHandler, true);
    }
  }

  ngOnDestroy(): void {
    if (typeof document !== 'undefined') {
      document.removeEventListener('scroll', this.captureScrollHandler, true);
    }
  }

  /**
   * Smart desktop popover placement so the card never covers the spotlighted target.
   * On mobile (<= 680px), CSS overrides this into a clean bottom sheet.
   */
  protected readonly cardPlacement = computed<Record<string, string> | null>(() => {
    const spot = this.tour.spotlight();
    if (!spot || typeof window === 'undefined' || window.innerWidth <= 680) {
      return null;
    }

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const cardW = Math.min(440, vw - 32);
    const estCardH = 310;
    const gap = 16;

    // Horizontal alignment: align near target, strictly clamped inside viewport
    const desiredLeft = spot.left + spot.width / 2 - cardW / 2;
    const left = Math.max(16, Math.min(desiredLeft, vw - cardW - 16));

    // Vertical placement: prefer below if space, else above, else centered bottom
    const spaceBelow = vh - (spot.top + spot.height);
    const spaceAbove = spot.top;

    if (spaceBelow >= estCardH + gap) {
      return {
        top: `${Math.round(spot.top + spot.height + gap)}px`,
        left: `${Math.round(left)}px`,
        bottom: 'auto',
        transform: 'none',
        width: `${cardW}px`,
      };
    }

    if (spaceAbove >= estCardH + gap) {
      return {
        bottom: `${Math.round(vh - spot.top + gap)}px`,
        left: `${Math.round(left)}px`,
        top: 'auto',
        transform: 'none',
        width: `${cardW}px`,
      };
    }

    return {
      left: '50%',
      bottom: '20px',
      top: 'auto',
      transform: 'translateX(-50%)',
      width: `${cardW}px`,
    };
  });

  @HostListener('window:resize')
  onResize(): void {
    this.tour.recalculateSpotlight();
  }

  @HostListener('window:scroll')
  onScroll(): void {
    this.tour.recalculateSpotlight();
  }

  @HostListener('window:keydown', ['$event'])
  onKeyDown(event: KeyboardEvent): void {
    if (!this.tour.active()) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      this.tour.skip();
    } else if (event.key === 'ArrowRight' || event.key === 'Enter') {
      event.preventDefault();
      this.tour.next();
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      this.tour.previous();
    }
  }
}
