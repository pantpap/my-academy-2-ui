import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import {
  MatCell,
  MatCellDef,
  MatColumnDef,
  MatHeaderCell,
  MatHeaderCellDef,
  MatHeaderRow,
  MatHeaderRowDef,
  MatNoDataRow,
  MatRow,
  MatRowDef,
  MatTable,
} from '@angular/material/table';
import { MatPaginator, PageEvent } from '@angular/material/paginator';
import { MatIcon } from '@angular/material/icon';
import { MatIconButton } from '@angular/material/button';
import { MatTooltip } from '@angular/material/tooltip';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { DashboardApi } from '../../../shared/services/dashboard/dashboard';
import { NotificationService } from '../../../core/services/notification/notification.service';
import { Skeleton } from '../../../shared/components/skeleton/skeleton';
import { OwingAthlete } from '../../../common/interfaces/dashboard';

// Ίδιες επιλογές με το @IsIn του GET /dashboard/owing-athletes.
const PAGE_SIZE_OPTIONS = [10, 20, 30, 50];
const SKELETON_ROWS = [1, 2, 3, 4, 5];

// Οι αθλητές που οφείλουν (SPEC-organization-dashboard.md). Η σειρά είναι σταθερή
// (BE), οπότε δεν υπάρχει matSort. Το κλικ στη γραμμή δεν κάνει τίποτα· οι
// ενέργειες είναι κουμπιά στη στήλη Actions.
@Component({
  selector: 'app-owing-athletes-table',
  imports: [
    MatTable,
    MatColumnDef,
    MatHeaderCell,
    MatHeaderCellDef,
    MatCell,
    MatCellDef,
    MatHeaderRow,
    MatHeaderRowDef,
    MatRow,
    MatRowDef,
    MatNoDataRow,
    MatPaginator,
    MatIcon,
    MatIconButton,
    MatTooltip,
    TranslocoDirective,
    Skeleton,
  ],
  templateUrl: './owing-athletes-table.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OwingAthletesTable {
  private readonly dashboardApi = inject(DashboardApi);
  private readonly router = inject(Router);
  private readonly notification = inject(NotificationService);
  private readonly transloco = inject(TranslocoService);

  protected readonly pageSizeOptions = PAGE_SIZE_OPTIONS;
  protected readonly skeletonRows = SKELETON_ROWS;
  protected readonly displayedColumns = [
    'name',
    'sports',
    'unpaidMonths',
    'phone',
    'status',
    'actions',
  ];

  protected readonly page = signal(1);
  protected readonly take = signal(PAGE_SIZE_OPTIONS[0]);

  readonly athletesResource = rxResource({
    params: () => ({ page: this.page(), take: this.take() }),
    stream: ({ params }) => this.dashboardApi.getOwingAthletes(params),
  });

  // Όσο φορτώνει, ο πίνακας αδειάζει ώστε η «κενή» γραμμή να δείξει skeletons.
  protected readonly rows = computed<OwingAthlete[]>(() =>
    !this.athletesResource.isLoading() && this.athletesResource.hasValue()
      ? this.athletesResource.value().data
      : [],
  );

  // Κρατά το τελευταίο σύνολο όσο φορτώνει η επόμενη σελίδα, ώστε ο paginator
  // να μη «πηδάει» στο 0.
  protected readonly itemCount = linkedSignal<number | undefined, number>({
    source: () =>
      this.athletesResource.hasValue() ? this.athletesResource.value().meta.itemCount : undefined,
    computation: (count, previous) => count ?? previous?.value ?? 0,
  });

  constructor() {
    // Αποτυχία φόρτωσης: toast, και ο πίνακας δείχνει common.error (επιλογή 5).
    effect(() => {
      if (this.athletesResource.error()) {
        this.notification.error(this.transloco.translate('common.error'));
      }
    });
  }

  protected onPageChange({ pageIndex, pageSize }: PageEvent) {
    this.page.set(pageIndex + 1);
    this.take.set(pageSize);
  }

  protected openAthlete(athlete: OwingAthlete) {
    this.router.navigate(['/app/customers', athlete.athleteId]);
  }
}
