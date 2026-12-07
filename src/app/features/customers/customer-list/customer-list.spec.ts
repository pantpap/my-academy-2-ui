import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ResourceRef, signal } from '@angular/core';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { MatPaginator, PageEvent } from '@angular/material/paginator';
import { MatProgressBar } from '@angular/material/progress-bar';
import { TranslocoService, TranslocoTestingModule } from '@jsverse/transloco';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { MatSelectHarness } from '@angular/material/select/testing';
import { MatDatepickerInputHarness } from '@angular/material/datepicker/testing';

import { CustomerList } from './customer-list';
import { Customer, CustomerFilters, CustomersPagedResponse } from '../../../common/interfaces/customer';

function fakeResource(value: CustomersPagedResponse | undefined, loading = false) {
  return {
    value: signal(value),
    isLoading: signal(loading),
  } as unknown as ResourceRef<CustomersPagedResponse | undefined>;
}

const secondPage: CustomersPagedResponse = {
  data: [],
  meta: { page: 2, take: 25, itemCount: 42, pageCount: 2, hasPreviousPage: true, hasNextPage: false },
};

function athlete(id: number, gender: Customer['gender'], owes = false): Customer {
  return {
    id,
    firstName: `First${id}`,
    lastName: `Last${id}`,
    birthDate: '2010-01-01',
    gender,
    phone: '6900000000',
    sportNames: [],
    sports: [],
    paidUntil: null,
    registrationDate: '2026-09-01',
    active: true,
    inactiveSince: null,
    enrollments: [],
    owes,
  };
}

const withGenders: CustomersPagedResponse = {
  data: [athlete(1, 'Άρρεν'), athlete(2, 'Θήλυ')],
  meta: { page: 1, take: 10, itemCount: 2, pageCount: 1, hasPreviousPage: false, hasNextPage: false },
};

describe('CustomerList', () => {
  let component: CustomerList;
  let fixture: ComponentFixture<CustomerList>;

  async function setup(value: CustomersPagedResponse | undefined, loading = false) {
    fixture.componentRef.setInput('dataSourceResourceValue', fakeResource(value, loading));
    await fixture.whenStable();
    return fixture.debugElement.query(By.directive(MatPaginator)).componentInstance as MatPaginator;
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        CustomerList,
        TranslocoTestingModule.forRoot({
          langs: {
            en: {
              gender: { male: 'Male', female: 'Female' },
              table: {
                name: 'Name',
                birthDate: 'Birth date',
                gender: 'Gender',
                contact: 'Contact',
                sport: 'Sport',
                active: 'Active',
                paymentStatus: 'This month',
                paid: 'Paid',
                unpaid: 'Unpaid',
              },
              dashboard: { filterAll: 'All', active: 'Active', inactive: 'Inactive' },
              common: { noData: 'No data available' },
            },
            el: { gender: { male: 'Άρρεν', female: 'Θήλυ' } },
          },
          translocoConfig: { availableLangs: ['en', 'el'], defaultLang: 'en' },
        }),
      ],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(CustomerList);
    component = fixture.componentInstance;
  });

  it('should create', async () => {
    await setup(undefined);
    expect(component).toBeTruthy();
  });

  it('binds the paginator to the response meta', async () => {
    const paginator = await setup(secondPage);

    expect(paginator.length).toBe(42);
    expect(paginator.pageIndex).toBe(1);
    expect(paginator.pageSize).toBe(25);
    expect(paginator.pageSizeOptions).toEqual([10, 25, 50]);
  });

  it('shows an empty first page before the response arrives', async () => {
    const paginator = await setup(undefined);

    expect(paginator.length).toBe(0);
    expect(paginator.pageIndex).toBe(0);
    expect(paginator.pageSize).toBe(10);
  });

  it('emits pageChange when the paginator pages', async () => {
    const paginator = await setup(secondPage);
    const emitted: PageEvent[] = [];
    component.pageChange.subscribe((event) => emitted.push(event));

    const event: PageEvent = { pageIndex: 0, previousPageIndex: 1, pageSize: 25, length: 42 };
    paginator.page.emit(event);

    expect(emitted).toEqual([event]);
  });

  it('shows an indeterminate progress bar while loading', async () => {
    await setup(secondPage, true);

    const progressBar = fixture.debugElement.query(By.directive(MatProgressBar));
    expect(progressBar).toBeTruthy();
    expect((progressBar.componentInstance as MatProgressBar).mode).toBe('indeterminate');
  });

  it('hides the progress bar once loaded', async () => {
    await setup(secondPage, false);

    expect(fixture.debugElement.query(By.directive(MatProgressBar))).toBeNull();
  });

  // SPEC-customer-list-filters.md: η στήλη Φύλο δείχνει τη μεταφρασμένη ετικέτα.
  describe('gender column', () => {
    const genderCells = () =>
      Array.from(fixture.nativeElement.querySelectorAll('td.mat-column-gender') as NodeListOf<HTMLElement>).map(
        (cell) => cell.textContent?.trim(),
      );

    it('shows Male / Female in English', async () => {
      await setup(withGenders);
      expect(genderCells()).toEqual(['Male', 'Female']);
    });

    it('shows Άρρεν / Θήλυ in Greek', async () => {
      TestBed.inject(TranslocoService).setActiveLang('el');
      await setup(withGenders);
      expect(genderCells()).toEqual(['Άρρεν', 'Θήλυ']);
    });
  });

  // SPEC-customer-list-filters.md: η κατάσταση πληρωμής έρχεται από το `owes`.
  it('shows Paid when the athlete owes nothing and Unpaid when they owe', async () => {
    await setup({
      data: [athlete(1, 'Άρρεν', false), athlete(2, 'Θήλυ', true)],
      meta: withGenders.meta,
    });

    const chips = Array.from(
      fixture.nativeElement.querySelectorAll('td.mat-column-paymentStatus') as NodeListOf<HTMLElement>,
    ).map((cell) => cell.textContent?.trim());
    expect(chips).toEqual(['Paid', 'Unpaid']);
  });

  // SPEC-customer-list-filters.md: η γραμμή φίλτρων κάτω από τα ονόματα των στηλών.
  describe('filter row', () => {
    const filterRow = () => fixture.nativeElement.querySelector('[data-testid="filter-row"]') as HTMLElement | null;
    const control = (testId: string) => fixture.nativeElement.querySelector(`[data-testid="${testId}"]`) as HTMLElement;
    const select = (testId: string) =>
      TestbedHarnessEnvironment.loader(fixture).getHarness(MatSelectHarness.with({ selector: `[data-testid="${testId}"]` }));

    let emitted: CustomerFilters[];

    async function render(filters: CustomerFilters = {}, value: CustomersPagedResponse | undefined = withGenders) {
      emitted = [];
      component.filtersChange.subscribe((change) => emitted.push(change));
      fixture.componentRef.setInput('filters', filters);
      await setup(value);
    }

    it('sits in a second header row with one control per column, named after it', async () => {
      await render();

      const cells = Array.from(filterRow()!.querySelectorAll('th'));
      expect(cells.map((cell) => cell.querySelector('[data-testid]')?.getAttribute('data-testid') ?? null)).toEqual([
        'filter-name',
        'filter-birth-date',
        'filter-gender',
        'filter-phone',
        'filter-sport',
        'filter-active',
        'filter-payment-status',
        null, // Actions
      ]);
      const labels = Array.from(filterRow()!.querySelectorAll('[data-testid^="filter-"]')).map((el) =>
        el.getAttribute('aria-label'),
      );
      expect(labels).toEqual(['Name', 'Birth date', 'Gender', 'Contact', 'Sport', 'Active', 'This month']);
    });

    it('shows the values it receives', async () => {
      await render({ name: 'Νίκος', phone: '69', gender: 'Άρρεν', active: false, paymentStatus: 'paid' });

      expect((control('filter-name') as HTMLInputElement).value).toBe('Νίκος');
      expect((control('filter-phone') as HTMLInputElement).value).toBe('69');
      expect(await (await select('filter-gender')).getValueText()).toBe('Male');
      expect(await (await select('filter-active')).getValueText()).toBe('Inactive');
      expect(await (await select('filter-payment-status')).getValueText()).toBe('Paid');
    });

    it('shows All in every dropdown when there are no filters', async () => {
      await render();

      for (const testId of ['filter-gender', 'filter-active', 'filter-payment-status']) {
        expect(await (await select(testId)).getValueText()).toBe('All');
      }
    });

    it.each([
      ['filter-gender', 'Female', { gender: 'Θήλυ' }],
      ['filter-active', 'Active', { active: true }],
      ['filter-active', 'Inactive', { active: false }],
      ['filter-payment-status', 'Unpaid', { paymentStatus: 'unpaid' }],
    ] as const)('%s → %s emits the change, keeping the other filters', async (testId, option, change) => {
      await render({ name: 'Νίκος' });

      const harness = await select(testId);
      await harness.open();
      await harness.clickOptions({ text: option });

      expect(emitted).toEqual([{ name: 'Νίκος', ...change }]);
    });

    it('All removes that filter', async () => {
      await render({ gender: 'Θήλυ', paymentStatus: 'unpaid' });

      const harness = await select('filter-gender');
      await harness.open();
      await harness.clickOptions({ text: 'All' });

      expect(emitted).toEqual([{ paymentStatus: 'unpaid' }]);
    });

    it('shows the no-data text when nothing matches', async () => {
      await render({ name: 'κανένας' }, { data: [], meta: secondPage.meta });

      expect(control('no-data').textContent?.trim()).toBe('No data available');
      expect(filterRow()).not.toBeNull();
    });

    describe('birth date', () => {
      const dateInput = () =>
        TestbedHarnessEnvironment.loader(fixture).getHarness(
          MatDatepickerInputHarness.with({ selector: '[data-testid="filter-birth-date"]' }),
        );

      it('shows the date from the URL as dd/MM/yyyy', async () => {
        await render({ birthDate: '2020-05-11' });
        expect(await (await dateInput()).getValue()).toBe('11/05/2020');
      });

      it('picking a date in the calendar emits it as YYYY-MM-DD', async () => {
        await render({ birthDate: '2020-05-11', gender: 'Θήλυ' });

        const input = await dateInput();
        await input.openCalendar();
        const calendar = await input.getCalendar();
        await calendar.selectCell({ text: '15' });

        expect(emitted).toEqual([{ birthDate: '2020-05-15', gender: 'Θήλυ' }]);
      });

      it('a typed date is read day first', async () => {
        await render();

        const input = await dateInput();
        await input.setValue('03/12/2026');
        await input.blur();

        expect(emitted).toEqual([{ birthDate: '2026-12-03' }]);
      });

      it('clearing the input removes the filter', async () => {
        await render({ birthDate: '2020-05-11', active: true });

        const input = await dateInput();
        await input.setValue('');
        await input.blur();

        expect(emitted).toEqual([{ active: true }]);
      });
    });

    describe('text filters', () => {
      // Το debounce ξεκινά timer στην πρώτη τιμή, άρα τα fake timers μπαίνουν πριν
      // δημιουργηθεί το component.
      beforeEach(() => {
        vi.useFakeTimers();
        fixture.destroy();
        fixture = TestBed.createComponent(CustomerList);
        component = fixture.componentInstance;
      });

      afterEach(() => vi.useRealTimers());

      function type(testId: string, value: string) {
        const input = control(testId) as HTMLInputElement;
        input.value = value;
        input.dispatchEvent(new Event('input'));
        TestBed.tick();
      }

      async function renderNow(filters: CustomerFilters = {}) {
        emitted = [];
        component.filtersChange.subscribe((change) => emitted.push(change));
        fixture.componentRef.setInput('dataSourceResourceValue', fakeResource(withGenders));
        fixture.componentRef.setInput('filters', filters);
        fixture.detectChanges();
        vi.advanceTimersByTime(1000);
        TestBed.tick();
      }

      it.each([
        ['filter-name', 'name'],
        ['filter-phone', 'phone'],
        ['filter-sport', 'sport'],
      ])('%s is sent 300 ms after the last keystroke, trimmed', async (testId, key) => {
        await renderNow({ gender: 'Θήλυ' });

        type(testId, 'Μα');
        vi.advanceTimersByTime(200);
        type(testId, '  Μαρ ');
        vi.advanceTimersByTime(299);
        TestBed.tick();
        expect(emitted).toEqual([]);

        vi.advanceTimersByTime(1);
        TestBed.tick();
        expect(emitted).toEqual([{ gender: 'Θήλυ', [key]: 'Μαρ' }]);
      });

      it('does not emit on load, nor when the text only differs in spaces', async () => {
        await renderNow({ name: 'Μαρία' });
        type('filter-name', 'Μαρία ');
        vi.advanceTimersByTime(1000);
        TestBed.tick();

        expect(emitted).toEqual([]);
      });

      it('clearing a text filter removes it', async () => {
        await renderNow({ name: 'Μαρία', active: true });
        type('filter-name', '');
        vi.advanceTimersByTime(300);
        TestBed.tick();

        expect(emitted).toEqual([{ active: true }]);
      });

      it('keeps what the user typed when the URL catches up with an earlier value', async () => {
        await renderNow();
        type('filter-name', 'Μαρ');
        vi.advanceTimersByTime(300);
        TestBed.tick();
        type('filter-name', 'Μαρία');

        // Το URL φτάνει με την προηγούμενη τιμή (ό,τι στείλαμε).
        fixture.componentRef.setInput('filters', { name: 'Μαρ' });
        fixture.detectChanges();

        expect((control('filter-name') as HTMLInputElement).value).toBe('Μαρία');
      });

      it('takes the URL value when it changes from outside', async () => {
        await renderNow({ name: 'Μαρία' });

        fixture.componentRef.setInput('filters', { name: 'Νίκος' });
        fixture.detectChanges();

        expect((control('filter-name') as HTMLInputElement).value).toBe('Νίκος');
      });
    });
  });
});
