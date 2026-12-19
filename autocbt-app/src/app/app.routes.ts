import { Routes } from '@angular/router';
import { examActiveGuard } from './core/guards/exam-active.guard';

export const routes: Routes = [
  {
    path: '',
    title: 'AutoCBT - Modern',
    loadComponent: () =>
      import('./features/instructions/instructions').then((m) => m.InstructionsComponent),
  },
  {
    path: 'exam',
    title: 'Exam In Progress - AutoCBT',
    canDeactivate: [examActiveGuard],
    loadComponent: () => import('./features/exam/exam').then((m) => m.ExamComponent),
  },
  {
    path: 'result',
    title: 'Result & Review - AutoCBT',
    loadComponent: () => import('./features/result/result').then((m) => m.ResultComponent),
  },
  {
    path: 'history',
    title: 'Attempt History - AutoCBT',
    loadComponent: () => import('./features/history/history').then((m) => m.HistoryComponent),
  },
  {
    path: '**',
    redirectTo: '',
  },
];
