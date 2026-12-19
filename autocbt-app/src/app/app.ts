import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ThemeService } from './core/services/theme.service';
import { ToastService } from './core/services/toast.service';
import { AppTourComponent } from './shared/tour/app-tour';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, AppTourComponent],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  protected readonly theme = inject(ThemeService);
  protected readonly toast = inject(ToastService);
}
