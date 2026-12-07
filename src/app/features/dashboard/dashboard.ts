import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatCard, MatCardContent } from '@angular/material/card';
import { MatIcon } from '@angular/material/icon';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { EMPTY } from 'rxjs';
import { currentRole } from '../../core/guards/current-role';
import { NotificationService } from '../../core/services/notification/notification.service';
import { DashboardApi } from '../../shared/services/dashboard/dashboard';
import { DashboardSummary } from '../../common/interfaces/dashboard';
import { Skeleton } from '../../shared/components/skeleton/skeleton';
import { OwingAthletesTable } from './owing-athletes-table/owing-athletes-table';

// Dashboard του οργανισμού (SPEC-organization-dashboard.md). Ο admin βλέπει ό,τι
// έβλεπε και πριν: το δικό του dashboard είναι ξεχωριστό spec.
@Component({
  selector: 'app-dashboard',
  imports: [MatCard, MatCardContent, MatIcon, TranslocoDirective, Skeleton, OwingAthletesTable],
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

  // Ποσοστά για τις μπάρες των καρτών· 0 χωρίς σύνοψη ή χωρίς αθλητές.
  protected readonly activePercent = computed(() =>
    this.percentOfTotal((summary) => summary.activeAthletes),
  );
  protected readonly owingPercent = computed(() =>
    this.percentOfTotal((summary) => summary.owingAthletes),
  );
  // Το κείμενο «N% του συνόλου» δείχνει ακέραιο (SPEC «Card design»).
  protected readonly owingPercentRounded = computed(() => Math.round(this.owingPercent()));

  constructor() {
    // Αποτυχία φόρτωσης: toast, και οι κάρτες δείχνουν «—» (επιλογή 5).
    effect(() => {
      if (this.summaryResource.error()) {
        this.notification.error(this.transloco.translate('common.error'));
      }
    });
  }

  private percentOfTotal(part: (summary: DashboardSummary) => number): number {
    if (!this.summaryResource.hasValue()) {
      return 0;
    }
    const summary = this.summaryResource.value();
    return summary.totalAthletes > 0 ? (part(summary) / summary.totalAthletes) * 100 : 0;
  }
}
