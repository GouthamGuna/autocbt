import { CanDeactivateFn } from '@angular/router';

export interface CanLeaveExam {
  canLeave(): boolean;
}

export const examActiveGuard: CanDeactivateFn<CanLeaveExam> = (component) => {
  return component.canLeave();
};
