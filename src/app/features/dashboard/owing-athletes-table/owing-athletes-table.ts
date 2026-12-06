import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  untracked,
} from '@angular/core';
import { rxResource, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { debounceTime, distinctUntilChanged, map } from 'rxjs';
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
import { MatOption, MatSelect } from '@angular/material/select';
import { MatDialog } from '@angular/material/dialog';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { DashboardApi } from '../../../shared/services/dashboard/dashboard';
import { NotificationService } from '../../../core/services/notification/notification.service';
import { Skeleton } from '../../../shared/components/skeleton/skeleton';
import { OwingAthlete, OwingAthletesQuery } from '../../../common/interfaces/dashboard';
import { RosterSeasonMonth } from '../../../common/interfaces/payment';
import { Payments } from '../../../shared/services/payment/payment';
import {
  PaymentFormDialog,
  PaymentFormDialogData,
  PaymentFormDialogResult,
} from '../../payments/payment-form-dialog/payment-form-dialog';

// Ίδιες επιλογές με το @IsIn του GET /dashboard/owing-athletes.
const PAGE_SIZE_OPTIONS = [10, 20, 30, 50];
const SKELETON_ROWS = [1, 2, 3, 4, 5];
// Όπως η αναζήτηση της σελίδας Πληρωμές (SPEC-organization-dashboard.md, επιλογή 2).
const TEXT_FILTER_DEBOUNCE_MS = 300;

type TextFilter = 'name' | 'sport' | 'phone';
type TextFilters = Record<TextFilter, string>;
type StatusFilter = 'all' | 'active' | 'inactive';
type FilterParams = Omit<OwingAthletesQuery, 'page' | 'take'>;

const NO_TEXT: TextFilters = { name: '', sport: '', phone: '' };

const trimmed = (filters: TextFilters): TextFilters => ({
  name: filters.name.trim(),
  sport: filters.sport.trim(),
  phone: filters.phone.trim(),
});

const sameText = (a: TextFilters, b: TextFilters) =>
  a.name === b.name && a.sport === b.sport && a.phone === b.phone;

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
    MatSelect,
    MatOption,
    TranslocoDirective,
    Skeleton,
  ],
  templateUrl: './owing-athletes-table.html',
  styleUrl: './owing-athletes-table.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OwingAthletesTable {
  private readonly dashboardApi = inject(DashboardApi);
  private readonly router = inject(Router);
  private readonly notification = inject(NotificationService);
  private readonly transloco = inject(TranslocoService);
  private readonly payments = inject(Payments);
  private readonly dialog = inject(MatDialog);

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
  // Η γραμμή φίλτρων κάτω από τα ονόματα των στηλών (αλλαγή 2026-12-07).
  protected readonly filterColumns = this.displayedColumns.map((column) => `${column}-filter`);

  // Οι τιμές του φίλτρου «Απλήρωτοι μήνες» (unpaidMonthsOptions της σύνοψης).
  readonly unpaidMonthsOptions = input<number[]>([]);

  // Μετά από επιτυχή πληρωμή, ώστε το dashboard να ξαναφορτώσει τη σύνοψη.
  readonly paymentRecorded = output<void>();

  // Τα φίλτρα εφαρμόζονται σε όλους τους αθλητές που οφείλουν (BE), όχι μόνο στη σελίδα.
  protected readonly textFilters = signal<TextFilters>(NO_TEXT);
  protected readonly unpaidMonthsFilter = signal<number | 'all'>('all');
  protected readonly statusFilter = signal<StatusFilter>('all');

  private readonly debouncedText = toSignal(
    toObservable(this.textFilters).pipe(
      debounceTime(TEXT_FILTER_DEBOUNCE_MS),
      map(trimmed),
      distinctUntilChanged(sameText),
    ),
    // equal: η πρώτη τιμή του debounce (κενά φίλτρα, νέο object) δεν είναι αλλαγή·
    // αλλιώς 300 ms μετά τη φόρτωση θα ξαναφόρτωνε και θα γύριζε στη σελίδα 1.
    { initialValue: NO_TEXT, equal: sameText },
  );

  // Μόνο τα ενεργά φίλτρα· «Όλα» ή κενό κείμενο = καμία παράμετρος.
  private readonly filters = computed<FilterParams>(() => {
    const text = this.debouncedText();
    const unpaidMonths = this.unpaidMonthsFilter();
    const status = this.statusFilter();
    return {
      ...(text.name && { name: text.name }),
      ...(text.sport && { sport: text.sport }),
      ...(text.phone && { phone: text.phone }),
      ...(unpaidMonths !== 'all' && { unpaidMonths }),
      ...(status !== 'all' && { active: status === 'active' }),
    };
  });

  // Κάθε αλλαγή φίλτρου γυρίζει στη σελίδα 1 (επιλογή 3)· το μέγεθος σελίδας μένει.
  protected readonly page = linkedSignal({ source: this.filters, computation: () => 1 });
  protected readonly take = signal(PAGE_SIZE_OPTIONS[0]);

  readonly athletesResource = rxResource({
    params: () => ({ page: this.page(), take: this.take(), ...this.filters() }),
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

    // Αν η τρέχουσα σελίδα δεν υπάρχει πια (π.χ. μετά από πληρωμή), πάει στη νέα
    // τελευταία (απόφαση χρήστη, T9). Χωρίς κανέναν που οφείλει μένει εκεί που είναι.
    effect(() => {
      if (this.athletesResource.isLoading() || !this.athletesResource.hasValue()) return;
      const { meta } = this.athletesResource.value();
      if (meta.itemCount > 0 && meta.page > meta.pageCount) {
        untracked(() => this.page.set(meta.pageCount));
      }
    });

    // Αν η επιλεγμένη τιμή του φίλτρου «Απλήρωτοι μήνες» δεν είναι πια επιλογή
    // (π.χ. μετά από πληρωμή), το φίλτρο γυρίζει στο «Όλα» (απόφαση χρήστη, T9).
    effect(() => {
      const options = this.unpaidMonthsOptions();
      untracked(() => {
        const selected = this.unpaidMonthsFilter();
        if (selected !== 'all' && !options.includes(selected)) {
          this.unpaidMonthsFilter.set('all');
        }
      });
    });
  }

  protected onPageChange({ pageIndex, pageSize }: PageEvent) {
    this.page.set(pageIndex + 1);
    this.take.set(pageSize);
  }

  protected onTextFilter(filter: TextFilter, event: Event) {
    const value = (event.target as HTMLInputElement).value;
    this.textFilters.update((filters) => ({ ...filters, [filter]: value }));
  }

  // Φορτώνει τους μήνες του αθλητή για τη σεζόν πληρωμής και ανοίγει το dialog
  // χωρίς τσεκαρισμένο μήνα (SPEC-organization-dashboard.md, T9).
  protected recordPayment(athlete: OwingAthlete) {
    const seasonStartYear = athlete.paymentSeasonStartYear;
    if (seasonStartYear === null) return;

    this.payments.getRosterSeason(seasonStartYear, '', athlete.athleteId).subscribe({
      next: ([entry]) => {
        if (entry) {
          this.openPaymentDialog(athlete, seasonStartYear, entry.months);
        } else {
          this.showError();
        }
      },
      error: () => this.showError(),
    });
  }

  private openPaymentDialog(
    athlete: OwingAthlete,
    seasonStartYear: number,
    months: RosterSeasonMonth[],
  ) {
    const ref = this.dialog.open<PaymentFormDialog, PaymentFormDialogData, PaymentFormDialogResult>(
      PaymentFormDialog,
      {
        width: '700px',
        data: {
          athleteId: athlete.athleteId,
          athleteName: `${athlete.firstName} ${athlete.lastName}`,
          seasonStartYear,
          months,
        },
      },
    );

    // Ίδια φίλτρα και σελίδα· μόνο μετά από επιτυχή αποθήκευση.
    ref.afterClosed().subscribe((result) => {
      if (result?.success) {
        this.athletesResource.reload();
        this.paymentRecorded.emit();
      }
    });
  }

  private showError() {
    this.notification.error(this.transloco.translate('common.error'));
  }

  protected openAthlete(athlete: OwingAthlete) {
    this.router.navigate(['/app/customers', athlete.athleteId]);
  }
}
