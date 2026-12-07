import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { CustomerList } from '../customer-list/customer-list';
import { LocalStorage } from '../../../core/services/localStorage/local-storage';
import { rxResource } from '@angular/core/rxjs-interop';
import { Customer } from '../../../shared/services/customer/customer';
import {
  Customer as CustomerModel,
  CustomerFilters,
  CustomerPaymentStatus,
} from '../../../common/interfaces/customer';
import { genderFromKey, genderKey } from '../../../common/utils/athlete-gender';
import { ORGANIZATION } from '../../../common/constants/local-storage-constants';
import { Organization } from '../../../common/interfaces/organization';
import { EMPTY } from 'rxjs';
import { MatButton } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { TranslocoDirective } from '@jsverse/transloco';
import { MatIcon } from '@angular/material/icon';
import { CustomerFormDialog } from '../customer-form-dialog/customer-form-dialog';
import { ActivatedRoute, Router } from '@angular/router';
import { PageEvent } from '@angular/material/paginator';

const PAGE_SIZE_OPTIONS = [10, 25, 50] as const;
const DEFAULT_PAGE = 1;
const DEFAULT_TAKE = PAGE_SIZE_OPTIONS[0];

// Τα φίλτρα όπως γράφονται στο URL· null βγάζει την παράμετρο από το URL.
type FilterQueryParams = Record<keyof CustomerFilters, string | null>;

// Κείμενο φίλτρου από το URL· κενό ή μόνο κενά = χωρίς φίλτρο.
function textFilter(value: string | undefined): string | undefined {
  return value !== undefined && value.trim() !== '' ? value : undefined;
}

// Μόνο YYYY-MM-DD που είναι υπαρκτή ημερομηνία (όχι 2025-02-30).
function birthDateFilter(value: string | undefined): string | undefined {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value) ? value : undefined;
}

function activeFilter(value: string | undefined): boolean | undefined {
  return value === 'true' ? true : value === 'false' ? false : undefined;
}

function paymentStatusFilter(value: string | undefined): CustomerPaymentStatus | undefined {
  return value === 'paid' || value === 'unpaid' ? value : undefined;
}

@Component({
  selector: 'app-customer-container',
  imports: [CustomerList, MatButton, TranslocoDirective, MatIcon],
  templateUrl: './customer-container.html',
  styleUrl: './customer-container.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CustomerContainer {
  private readonly localStorageService = inject(LocalStorage);
  private readonly customerService = inject(Customer);
  private readonly dialog = inject(MatDialog);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly organizationId = signal(this.localStorageService.getItem<Organization>(ORGANIZATION).id);

  // Query params `?page=&take=` (δένονται μέσω withComponentInputBinding). Άκυρες
  // τιμές πέφτουν στα defaults χωρίς να αλλάξει το URL.
  readonly page = input<string | undefined>();
  readonly take = input<string | undefined>();

  readonly currentPage = computed(() => {
    const page = Number(this.page());
    return Number.isInteger(page) && page >= 1 ? page : DEFAULT_PAGE;
  });

  readonly currentTake = computed(() => {
    const take = Number(this.take());
    return PAGE_SIZE_OPTIONS.find((option) => option === take) ?? DEFAULT_TAKE;
  });

  // Τα φίλτρα από το URL (SPEC-customer-list-filters.md). Το φύλο γράφεται male/female
  // στο URL και γίνεται Άρρεν/Θήλυ για το API. Άκυρη τιμή = χωρίς φίλτρο, όπως στο page.
  readonly name = input<string | undefined>();
  readonly birthDate = input<string | undefined>();
  readonly gender = input<string | undefined>();
  readonly phone = input<string | undefined>();
  readonly sport = input<string | undefined>();
  readonly active = input<string | undefined>();
  readonly paymentStatus = input<string | undefined>();

  readonly filters = computed<CustomerFilters>(() => {
    const filters: CustomerFilters = {
      name: textFilter(this.name()),
      birthDate: birthDateFilter(this.birthDate()),
      gender: genderFromKey(this.gender()) ?? undefined,
      phone: textFilter(this.phone()),
      sport: textFilter(this.sport()),
      active: activeFilter(this.active()),
      paymentStatus: paymentStatusFilter(this.paymentStatus()),
    };
    return Object.fromEntries(
      Object.entries(filters).filter(([, value]) => value !== undefined),
    ) as CustomerFilters;
  });

  dataSourceResource = rxResource({
    params: () => ({
      orgId: this.organizationId(),
      page: this.currentPage(),
      take: this.currentTake(),
      filters: this.filters(),
    }),
    stream: ({ params: { orgId, page, take, filters } }) => {
      if (!orgId) return EMPTY;

      return this.customerService.getCustomers(page, take, filters);
    },
  });

  constructor() {
    // `?page=` πέρα από την τελευταία σελίδα → τελευταία σελίδα. Με 0 πελάτες το
    // pageCount είναι 0, οπότε η συνθήκη itemCount > 0 αποτρέπει redirect loop.
    effect(() => {
      if (this.dataSourceResource.isLoading()) return;

      const meta = this.dataSourceResource.value()?.meta;
      if (meta && meta.itemCount > 0 && meta.page > meta.pageCount) {
        this.updateQueryParams({ page: meta.pageCount });
      }
    });
  }

  onPageChange({ pageIndex, pageSize }: PageEvent) {
    this.updateQueryParams({ page: pageIndex + 1, take: pageSize });
  }

  // Νέα φίλτρα → URL με page=1· το take μένει. Τα κενά φίλτρα βγαίνουν από το URL.
  setFilters(filters: CustomerFilters) {
    const queryParams: FilterQueryParams = {
      name: textFilter(filters.name) ?? null,
      birthDate: filters.birthDate || null,
      gender: filters.gender ? genderKey(filters.gender) : null,
      phone: textFilter(filters.phone) ?? null,
      sport: textFilter(filters.sport) ?? null,
      active: filters.active === undefined ? null : String(filters.active),
      paymentStatus: filters.paymentStatus ?? null,
    };
    this.updateQueryParams({ ...queryParams, page: DEFAULT_PAGE });
  }

  private updateQueryParams(queryParams: { page: number; take?: number } & Partial<FilterQueryParams>) {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams,
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  addNewCustomer() {
    const options = {
      width: '800px',
      height: '650px',
    };
    const dialogRef = this.dialog.open(CustomerFormDialog, options);

    dialogRef.afterClosed().subscribe((saved?: CustomerModel) => {
      if (saved) {
        this.dataSourceResource.reload();
      }
    });
  }
}
