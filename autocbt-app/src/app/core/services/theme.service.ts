import { Injectable, effect, signal } from '@angular/core';
import { STORAGE_KEYS } from '../constants/exam-blueprint';

export type ThemeMode = 'light' | 'dark';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly _theme = signal<ThemeMode>(this.readInitialTheme());
  readonly theme = this._theme.asReadonly();

  constructor() {
    effect(() => {
      const current = this._theme();
      if (typeof document !== 'undefined') {
        document.documentElement.setAttribute('data-theme', current);
      }
      try {
        localStorage.setItem(STORAGE_KEYS.theme, current);
      } catch {
        // Ignore storage errors
      }
    });
  }

  toggle(): void {
    this._theme.update((t) => (t === 'light' ? 'dark' : 'light'));
  }

  setTheme(mode: ThemeMode): void {
    this._theme.set(mode);
  }

  private readInitialTheme(): ThemeMode {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.theme);
      if (stored === 'light' || stored === 'dark') return stored;
    } catch {
      // Ignore
    }
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
    return 'light';
  }
}
