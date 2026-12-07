import {
  Component,
  ChangeDetectionStrategy,
  input,
  output,
  ResourceRef,
  inject,
  computed,
  linkedSignal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { debounceTime, map } from 'rxjs';
import { MatCell, MatCellDef, MatColumnDef, MatHeaderCell, MatHeaderCellDef, MatHeaderRow,
  MatHeaderRowDef, MatNoDataRow, MatRow, MatRowDef, MatTable } from '@angular/material/table';
import { MatOption, MatSelect } from '@angular/material/select';
import { MatDatepicker, MatDatepickerInput, MatDatepickerToggle } from '@angular/material/datepicker';
import {
  Customer,
  CustomerFilters,
  CustomerPaymentStatus,
  CustomersPagedResponse,
} from '../../../common/interfaces/customer';
import { MatIcon } from '@angular/material/icon';
import { TranslocoDirective } from '@jsverse/transloco';
import { MatTooltip } from '@angular/material/tooltip';
import { Router } from '@angular/router';
import { DatePipe } from '@angular/common';
import { MatPaginator, PageEvent } from '@angular/material/paginator';
import { MatProgressBar } from '@angular/material/progress-bar';
import { MatSort, MatSortHeader, Sort } from '@angular/material/sort';
import { ATHLETE_GENDERS, AthleteGender, genderLabelKey } from '../../../common/utils/athlete-gender';
import {
  fromIsoDate,
  provideDayMonthYearDateAdapter,
  toIsoDate,
} from '../../../common/utils/day-month-year-date-adapter';

// Όπως στο dashboard: τα text φίλτρα στέλνονται 300 ms μετά το τελευταίο πλήκτρο.
const TEXT_FILTER_DEBOUNCE_MS = 300;

type TextFilter = 'name' | 'phone' | 'sport';
type TextFilters = Record<TextFilter, string>;
type ActiveOption = 'all' | 'active' | 'inactive';

const textOf = (filters: CustomerFilters): TextFilters => ({
  name: filters.name ?? '',
  phone: filters.phone ?? '',
  sport: filters.sport ?? '',
});

const trimmed = (text: TextFilters): TextFilters => ({
  name: text.name.trim(),
  phone: text.phone.trim(),
  sport: text.sport.trim(),
});

const sameText = (a: TextFilters, b: TextFilters) =>
  a.name === b.name && a.phone === b.phone && a.sport === b.sport;

@Component({
  selector: 'app-customer-list',
  imports: [
    MatTable,
    MatColumnDef,
    MatHeaderCell,
    MatHeaderCellDef,
    MatCell,
    MatCellDef,
    MatHeaderRow,
    MatRow,
    MatHeaderRowDef,
    MatRowDef,
    MatNoDataRow,
    MatSelect,
    MatOption,
    MatDatepicker,
    MatDatepickerInput,
    MatDatepickerToggle,
    MatIcon,
    TranslocoDirective,
    MatTooltip,
    DatePipe,
    MatPaginator,
    MatProgressBar,
    MatSort,
    MatSortHeader,
  ],
  // Το φίλτρο ημερομηνίας γέννησης γράφεται dd/MM/yyyy, όπως η στήλη.
  providers: [provideDayMonthYearDateAdapter()],
  templateUrl: './customer-list.html',
  styleUrl: './customer-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CustomerList {
  private readonly router = inject(Router);
  readonly dataSourceResourceValue =
    input.required<ResourceRef<CustomersPagedResponse | undefined>>();

  // Τα φίλτρα τα κρατά ο container (στο URL)· η λίστα τα δείχνει και στέλνει τις αλλαγές.
  readonly filters = input<CustomerFilters>({});
  readonly filtersChange = output<CustomerFilters>();

  readonly pageChange = output<PageEvent>();

  readonly pageSizeOptions = [10, 25, 50];

  protected readonly genderLabelKey = genderLabelKey;
  protected readonly genders = ATHLETE_GENDERS;

  displayedColumns: string[] = [
    'name',
    'birthDate',
    'gender',
    'phone',
    'sport',
    'active',
    'paymentStatus',
    'actions',
  ];
  // Η γραμμή φίλτρων κάτω από τα ονόματα των στηλών, όπως στο dashboard.
  protected readonly filterColumns = this.displayedColumns.map((column) => `${column}-filter`);

  // Ό,τι έχει γραφτεί στα text φίλτρα. Παίρνει τα κείμενα του URL όταν αλλάζουν από
  // έξω (refresh, back). Μένει ως έχει όταν τα κείμενα του URL δεν άλλαξαν (π.χ. άλλαξε
  // ένα dropdown) ή όταν το URL απλώς έπιασε ό,τι στείλαμε εμείς: ο χρήστης μπορεί να
  // έχει ήδη γράψει κι άλλο και θα έχανε χαρακτήρες.
  private lastEmittedText: TextFilters | null = null;
  protected readonly textDraft = linkedSignal<TextFilters, TextFilters>({
    source: () => textOf(this.filters()),
    computation: (source, previous) => {
      if (!previous) return source;
      const unchanged = sameText(source, previous.source);
      const ours = this.lastEmittedText !== null && sameText(trimmed(source), this.lastEmittedText);
      return unchanged || ours ? previous.value : source;
    },
  });

  constructor() {
    toObservable(this.textDraft)
      .pipe(debounceTime(TEXT_FILTER_DEBOUNCE_MS), map(trimmed), takeUntilDestroyed())
      .subscribe((text) => {
        const current = untracked(this.filters);
        if (sameText(text, trimmed(textOf(current)))) return;
        this.lastEmittedText = text;
        this.filtersChange.emit({
          ...current,
          name: text.name || undefined,
          phone: text.phone || undefined,
          sport: text.sport || undefined,
        });
      });
  }

  protected onTextFilter(field: TextFilter, event: Event) {
    const value = (event.target as HTMLInputElement).value;
    this.textDraft.update((text) => ({ ...text, [field]: value }));
  }

  protected readonly birthDateValue = computed(() => {
    const birthDate = this.filters().birthDate;
    return birthDate ? fromIsoDate(birthDate) : null;
  });

  // Μία ημερομηνία· κενό πεδίο (ή άκυρο κείμενο) = χωρίς φίλτρο.
  protected onBirthDateChange(date: Date | null) {
    const birthDate = date ? toIsoDate(date) : undefined;
    if (birthDate === this.filters().birthDate) return;
    this.filtersChange.emit({ ...this.filters(), birthDate });
  }

  protected activeOption(): ActiveOption {
    const active = this.filters().active;
    return active === undefined ? 'all' : active ? 'active' : 'inactive';
  }

  protected onGenderChange(value: AthleteGender | 'all') {
    this.filtersChange.emit({ ...this.filters(), gender: value === 'all' ? undefined : value });
  }

  protected onActiveChange(value: ActiveOption) {
    this.filtersChange.emit({ ...this.filters(), active: value === 'all' ? undefined : value === 'active' });
  }

  protected onPaymentStatusChange(value: CustomerPaymentStatus | 'all') {
    this.filtersChange.emit({ ...this.filters(), paymentStatus: value === 'all' ? undefined : value });
  }

  onEditClick(customer: Customer) {
    this.router.navigate(['/app/customers', customer.id]);
  }

  protected onSortChange($event: Sort) {
    // TODO: Implement sorting logic
    console.log($event);
  }
}
