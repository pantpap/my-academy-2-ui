import { ChangeDetectionStrategy, Component, input } from '@angular/core';

// Placeholder που «πάλλεται» όσο φορτώνουν δεδομένα (SPEC-organization-dashboard.md,
// επιλογή 6). Το χρώμα έρχεται από το θέμα, οπότε δουλεύει σε light και dark mode.
@Component({
  selector: 'app-skeleton',
  template: `<div
    data-testid="skeleton"
    aria-hidden="true"
    class="animate-pulse rounded bg-(--mat-sys-surface-container-highest)"
    [style.width]="width()"
    [style.height]="height()"
  ></div>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Skeleton {
  readonly width = input('100%');
  readonly height = input('1rem');
}
