import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatCard, MatCardContent } from '@angular/material/card';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { EMPTY } from 'rxjs';
import { currentRole } from '../../core/guards/current-role';
import { NotificationService } from '../../core/services/notification/notification.service';
import { DashboardApi } from '../../shared/services/dashboard/dashboard';
import { Skeleton } from '../../shared/components/skeleton/skeleton';
import { OwingAthletesTable } from './owing-athletes-table/owing-athletes-table';

// Dashboard του οργανισμού (SPEC-organization-dashboard.md). Ο admin βλέπει ό,τι
// έβλεπε και πριν: το δικό του dashboard είναι ξεχωριστό spec.
@Component({
  selector: 'app-dashboard',
  imports: [MatCard, MatCardContent, TranslocoDirective, Skeleton, OwingAthletesTable],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Dashboard {
  private readonly dashboardApi = inject(DashboardApi);
  private readonly notification = inject(NotificationService);
  private readonly transloco = inject(TranslocoService);

  protected readonly isAdmin = currentRole() === 'admin';

  protected readonly summaryResource = rxResource({
    stream: () => (this.isAdmin ? EMPTY : this.dashboardApi.getSummary()),
  });

  // Οι τιμές του φίλτρου «Απλήρωτοι μήνες» του πίνακα· κενό αν αποτύχει η σύνοψη.
  protected readonly unpaidMonthsOptions = computed(() =>
    this.summaryResource.hasValue() ? this.summaryResource.value().unpaidMonthsOptions : [],
  );

  constructor() {
    // Αποτυχία φόρτωσης: toast, και οι κάρτες δείχνουν «—» (επιλογή 5).
    effect(() => {
      if (this.summaryResource.error()) {
        this.notification.error(this.transloco.translate('common.error'));
      }
    });
  }
}
