import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter, Router } from '@angular/router';
import { MatPaginator } from '@angular/material/paginator';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { MatSelectHarness } from '@angular/material/select/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { MatDialog } from '@angular/material/dialog';
import { NEVER, Observable, of, throwError } from 'rxjs';
import { OwingAthletesTable } from './owing-athletes-table';
import { DashboardApi } from '../../../shared/services/dashboard/dashboard';
import { NotificationService } from '../../../core/services/notification/notification.service';
import { OwingAthlete, OwingAthletesPage } from '../../../common/interfaces/dashboard';
import { Payments } from '../../../shared/services/payment/payment';
import { RosterSeasonEntry } from '../../../common/interfaces/payment';
import {
  PaymentFormDialog,
  PaymentFormDialogResult,
} from '../../payments/payment-form-dialog/payment-form-dialog';

const en = {
  common: { error: 'Something went wrong', noData: 'No data available' },
  table: { name: 'Name' },
  dashboard: {
    columns: {
      sports: 'Sport(s)',
      unpaidMonths: 'Unpaid months',
      phone: 'Phone',
      status: 'Status',
    },
    active: 'Active',
    inactive: 'Inactive',
    filterAll: 'All',
    recordPayment: 'Record payment',
    openAthlete: 'Open athlete',
  },
};

const MARIA: OwingAthlete = {
  athleteId: 12,
  firstName: 'Maria',
  lastName: 'Alexiou',
  phone: '6982222222',
  active: true,
  unpaidMonths: 3,
  owedSports: [
    { id: 1, name: 'Basketball' },
    { id: 2, name: 'Football' },
  ],
  paymentSeasonStartYear: 2025,
};

const ELENI: OwingAthlete = {
  athleteId: 15,
  firstName: 'Eleni',
  lastName: 'Dimou',
  phone: null,
  active: false,
  unpaidMonths: 1,
  owedSports: [{ id: 2, name: 'Football' }],
  paymentSeasonStartYear: 2025,
};

function pageOf(data: OwingAthlete[], itemCount = data.length): OwingAthletesPage {
  return {
    data,
    meta: {
      page: 1,
      take: 10,
      itemCount,
      pageCount: Math.ceil(itemCount / 10),
      hasPreviousPage: false,
      hasNextPage: itemCount > 10,
    },
  };
}

const MARIA_SEASON: RosterSeasonEntry = {
  athleteId: 12,
  firstName: 'Maria',
  lastName: 'Alexiou',
  active: true,
  months: [
    {
      month: 9,
      year: 2025,
      status: 'unpaid',
      owedSports: [{ id: 1, name: 'Basketball' }],
      unpaidSports: [{ id: 1, name: 'Basketball' }],
      entries: [],
    },
  ],
};

// SPEC-organization-dashboard.md, T5.
describe('OwingAthletesTable', () => {
  let fixture: ComponentFixture<OwingAthletesTable>;
  let getOwingAthletes: ReturnType<typeof vi.fn>;
  let notification: { success: ReturnType<typeof vi.fn>; error: ReturnType<typeof vi.fn> };
  // T9: φόρτωση των μηνών του αθλητή και το dialog πληρωμής.
  let getRosterSeason: ReturnType<typeof vi.fn>;
  let openDialog: ReturnType<typeof vi.fn>;
  let rosterSeason$: Observable<RosterSeasonEntry[]>;
  let dialogResult$: Observable<PaymentFormDialogResult | undefined>;

  beforeEach(() => {
    rosterSeason$ = of([MARIA_SEASON]);
    dialogResult$ = of(undefined);
  });

  // waitForData: false για αιτήματα που δεν τελειώνουν ποτέ (NEVER).
  // fakeTimers: το debounce των φίλτρων κειμένου ξεκινά τον πρώτο του timer στη
  // φόρτωση, οπότε τα fake timers πρέπει να μπουν πριν δημιουργηθεί το component.
  async function render(
    page$: Observable<OwingAthletesPage>,
    waitForData = true,
    unpaidMonthsOptions: number[] = [1, 3],
    fakeTimers = false,
  ) {
    if (fakeTimers) {
      vi.useFakeTimers();
    }
    getOwingAthletes = vi.fn().mockReturnValue(page$);
    notification = { success: vi.fn(), error: vi.fn() };
    getRosterSeason = vi.fn(() => rosterSeason$);
    openDialog = vi.fn(() => ({ afterClosed: () => dialogResult$ }));
    await TestBed.configureTestingModule({
      imports: [
        OwingAthletesTable,
        TranslocoTestingModule.forRoot({
          langs: { en },
          preloadLangs: true,
          translocoConfig: { availableLangs: ['en'], defaultLang: 'en' },
        }),
      ],
      providers: [
        provideRouter([]),
        { provide: DashboardApi, useValue: { getOwingAthletes } },
        { provide: NotificationService, useValue: notification },
        { provide: Payments, useValue: { getRosterSeason } },
        { provide: MatDialog, useValue: { open: openDialog } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(OwingAthletesTable);
    fixture.componentRef.setInput('unpaidMonthsOptions', unpaidMonthsOptions);
    // Με fake timers το whenStable() δεν τελειώνει· τα δεδομένα των tests έρχονται
    // συγχρονισμένα (of), οπότε αρκεί ένα tick.
    if (waitForData && !fakeTimers) {
      await fixture.whenStable();
    } else {
      TestBed.tick();
    }
    fixture.detectChanges();
  }

  const text = (element: Element) => element.textContent!.replace(/\s+/g, ' ').trim();
  const rows = () =>
    Array.from(fixture.nativeElement.querySelectorAll('tr[data-testid="owing-row"]')) as HTMLElement[];
  const cells = (row: Element) => Array.from(row.querySelectorAll('td')).map(text);
  // Πρώτη γραμμή κεφαλίδας: τα ονόματα των στηλών. Δεύτερη: τα φίλτρα (αλλαγή 2026-12-07).
  const headerRows = () =>
    Array.from(fixture.nativeElement.querySelectorAll('thead tr')) as HTMLElement[];
  const headers = () => Array.from(headerRows()[0].querySelectorAll('th')).map(text);
  const filterRow = () =>
    fixture.nativeElement.querySelector('tr[data-testid="filter-row"]') as HTMLElement | null;
  const paginator = () =>
    fixture.debugElement.query(By.directive(MatPaginator)).componentInstance as MatPaginator;

  it('shows the columns in order', async () => {
    await render(of(pageOf([MARIA])));

    expect(headers()).toEqual(['Name', 'Sport(s)', 'Unpaid months', 'Phone', 'Status', '']);
  });

  it('shows one row per athlete: name, owed sports, unpaid months, phone and status', async () => {
    await render(of(pageOf([MARIA, ELENI])));

    const [maria, eleni] = rows();
    expect(rows().length).toBe(2);
    expect(cells(maria).slice(0, 4)).toEqual([
      'Maria Alexiou',
      'Basketball, Football',
      '3',
      '6982222222',
    ]);
    expect(maria.querySelector('mat-icon[fontIcon="check_circle"]')).not.toBeNull();

    // Χωρίς τηλέφωνο: κενό κελί. Ανενεργός: cancel_circle.
    expect(cells(eleni).slice(0, 4)).toEqual(['Eleni Dimou', 'Football', '1', '']);
    expect(eleni.querySelector('mat-icon[fontIcon="cancel_circle"]')).not.toBeNull();
  });

  it('loads the first page of 10 and offers 10/20/30/50 rows per page', async () => {
    await render(of(pageOf([MARIA], 42)));

    expect(getOwingAthletes).toHaveBeenCalledTimes(1);
    expect(getOwingAthletes).toHaveBeenCalledWith({ page: 1, take: 10 });
    expect(paginator().pageSizeOptions).toEqual([10, 20, 30, 50]);
    expect(paginator().pageSize).toBe(10);
    expect(paginator().pageIndex).toBe(0);
    expect(paginator().length).toBe(42);
  });

  it('sends the page and the page size the user picks', async () => {
    await render(of(pageOf([MARIA], 42)));

    paginator().page.emit({ pageIndex: 1, previousPageIndex: 0, pageSize: 20, length: 42 });
    await fixture.whenStable();

    expect(getOwingAthletes).toHaveBeenLastCalledWith({ page: 2, take: 20 });
    expect(paginator().pageIndex).toBe(1);
    expect(paginator().pageSize).toBe(20);
  });

  it('the open-athlete button goes to the athlete', async () => {
    await render(of(pageOf([MARIA])));
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    const button = rows()[0].querySelector('button[data-testid="open-athlete"]') as HTMLButtonElement;
    expect(button.querySelector('mat-icon')!.getAttribute('fontIcon')).toBe('person');
    expect(button.getAttribute('aria-label')).toBe('Open athlete');
    button.click();

    expect(navigate).toHaveBeenCalledWith(['/app/customers', 12]);
  });

  it('clicking a row does nothing', async () => {
    await render(of(pageOf([MARIA])));
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const navigateByUrl = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);

    rows()[0].click();
    rows()[0].querySelector('td')!.click();

    expect(navigate).not.toHaveBeenCalled();
    expect(navigateByUrl).not.toHaveBeenCalled();
  });

  it('shows the "no data" text when nobody owes', async () => {
    await render(of(pageOf([])));

    expect(rows().length).toBe(0);
    expect(text(fixture.nativeElement)).toContain('No data available');
  });

  it('shows skeleton rows while loading', async () => {
    await render(NEVER, false);

    expect(rows().length).toBe(0);
    expect(fixture.nativeElement.querySelectorAll('[data-testid="skeleton"]').length).toBeGreaterThan(0);
    expect(text(fixture.nativeElement)).not.toContain('No data available');
  });

  it('shows a toast and the error text in the table when loading fails', async () => {
    await render(throwError(() => new Error('boom')));

    expect(notification.error).toHaveBeenCalledTimes(1);
    expect(notification.error).toHaveBeenCalledWith('Something went wrong');
    expect(rows().length).toBe(0);
    expect(text(fixture.nativeElement)).toContain('Something went wrong');
    expect(text(fixture.nativeElement)).not.toContain('No data available');
  });

  describe('filters', () => {
    const lastQuery = () => getOwingAthletes.mock.lastCall![0];
    const select = (testId: string) =>
      TestbedHarnessEnvironment.loader(fixture).getHarness(
        MatSelectHarness.with({ selector: `[data-testid="${testId}"]` }),
      );

    function type(testId: string, value: string) {
      const input = fixture.nativeElement.querySelector(`input[data-testid="${testId}"]`) as HTMLInputElement;
      input.value = value;
      input.dispatchEvent(new Event('input'));
      TestBed.tick();
    }

    afterEach(() => vi.useRealTimers());

    // SPEC-organization-dashboard.md, «Filter row (change 2026-12-07)».
    it('sit in a second header row, under the column names, with an empty cell for Actions', async () => {
      await render(of(pageOf([MARIA])));

      expect(headerRows().length).toBe(2);
      expect(headerRows()[1]).toBe(filterRow());
      const filters = Array.from(filterRow()!.querySelectorAll('th')).map(
        (th) => th.querySelector('[data-testid^="filter-"]')?.getAttribute('data-testid') ?? null,
      );
      expect(filters).toEqual([
        'filter-name',
        'filter-sport',
        'filter-unpaid-months',
        'filter-phone',
        'filter-status',
        null,
      ]);
      expect(text(filterRow()!.querySelectorAll('th')[5])).toBe('');
      // Χωρίς mat-form-field, label ή placeholder· ο τίτλος της στήλης φαίνεται από πάνω.
      expect(fixture.nativeElement.querySelector('thead mat-form-field, thead mat-label')).toBeNull();
      for (const input of Array.from(filterRow()!.querySelectorAll('input'))) {
        expect(input.getAttribute('placeholder')).toBeNull();
      }
    });

    it('each filter is named after its column', async () => {
      await render(of(pageOf([MARIA])));

      const labels = Array.from(filterRow()!.querySelectorAll('[data-testid^="filter-"]')).map((el) =>
        el.getAttribute('aria-label'),
      );
      expect(labels).toEqual(['Name', 'Sport(s)', 'Unpaid months', 'Phone', 'Status']);
    });

    it.each([
      ['loading', () => NEVER, false],
      ['nobody owes', () => of(pageOf([])), true],
      ['loading fails', () => throwError(() => new Error('boom')), true],
    ] as const)('stay visible while %s', async (_case, page$, waitForData) => {
      await render(page$(), waitForData);

      expect(filterRow()).not.toBeNull();
      expect(filterRow()!.querySelectorAll('[data-testid^="filter-"]').length).toBe(5);
    });

    it.each([
      ['filter-name', 'name'],
      ['filter-sport', 'sport'],
      ['filter-phone', 'phone'],
    ])('the %s text filter is sent 300 ms after the last keystroke', async (testId, param) => {
      await render(of(pageOf([MARIA])), true, [1, 3], true);

      type(testId, 'pa');
      vi.advanceTimersByTime(200);
      type(testId, '  papas ');
      vi.advanceTimersByTime(299);
      TestBed.tick();
      expect(getOwingAthletes).toHaveBeenCalledTimes(1);

      vi.advanceTimersByTime(1);
      TestBed.tick();
      expect(getOwingAthletes).toHaveBeenCalledTimes(2);
      expect(lastQuery()).toEqual({ page: 1, take: 10, [param]: 'papas' });
    });

    it('sends nothing again once the first debounce passes after loading', async () => {
      await render(of(pageOf([MARIA], 42)), true, [1, 3], true);
      paginator().page.emit({ pageIndex: 1, previousPageIndex: 0, pageSize: 10, length: 42 });
      TestBed.tick();

      vi.advanceTimersByTime(1000);
      TestBed.tick();

      expect(getOwingAthletes).toHaveBeenCalledTimes(2);
      expect(lastQuery()).toEqual({ page: 2, take: 10 });
    });

    it('clearing a text filter removes its param', async () => {
      await render(of(pageOf([MARIA])), true, [1, 3], true);

      type('filter-name', 'papas');
      vi.advanceTimersByTime(300);
      TestBed.tick();
      expect(lastQuery()).toEqual({ page: 1, take: 10, name: 'papas' });

      type('filter-name', '   ');
      vi.advanceTimersByTime(300);
      TestBed.tick();

      expect(getOwingAthletes).toHaveBeenCalledTimes(3);
      expect(lastQuery()).toEqual({ page: 1, take: 10 });
    });

    it('the unpaid months filter offers All plus the given counts and sends the one picked', async () => {
      await render(of(pageOf([MARIA])));
      const unpaid = await select('filter-unpaid-months');

      expect(await unpaid.getValueText()).toBe('All');
      await unpaid.open();
      expect(await Promise.all((await unpaid.getOptions()).map((o) => o.getText()))).toEqual([
        'All',
        '1',
        '3',
      ]);

      await unpaid.clickOptions({ text: '3' });
      expect(lastQuery()).toEqual({ page: 1, take: 10, unpaidMonths: 3 });

      await unpaid.open();
      await unpaid.clickOptions({ text: 'All' });
      expect(lastQuery()).toEqual({ page: 1, take: 10 });
    });

    it('the status filter sends active=true / false, and All removes it', async () => {
      await render(of(pageOf([MARIA])));
      const status = await select('filter-status');

      expect(await status.getValueText()).toBe('All');
      await status.open();
      expect(await Promise.all((await status.getOptions()).map((o) => o.getText()))).toEqual([
        'All',
        'Active',
        'Inactive',
      ]);

      await status.clickOptions({ text: 'Inactive' });
      expect(lastQuery()).toEqual({ page: 1, take: 10, active: false });

      await status.open();
      await status.clickOptions({ text: 'Active' });
      expect(lastQuery()).toEqual({ page: 1, take: 10, active: true });

      await status.open();
      await status.clickOptions({ text: 'All' });
      expect(lastQuery()).toEqual({ page: 1, take: 10 });
    });

    it('combines filters', async () => {
      await render(of(pageOf([MARIA])));

      await (await select('filter-status')).clickOptions({ text: 'Active' });
      await (await select('filter-unpaid-months')).clickOptions({ text: '1' });

      expect(lastQuery()).toEqual({ page: 1, take: 10, active: true, unpaidMonths: 1 });
    });

    it('changing a filter goes back to page 1 and keeps the page size', async () => {
      await render(of(pageOf([MARIA], 42)));
      paginator().page.emit({ pageIndex: 2, previousPageIndex: 0, pageSize: 20, length: 42 });
      await fixture.whenStable();
      expect(lastQuery()).toEqual({ page: 3, take: 20 });

      await (await select('filter-status')).clickOptions({ text: 'Inactive' });

      expect(lastQuery()).toEqual({ page: 1, take: 20, active: false });
      expect(paginator().pageIndex).toBe(0);
    });
  });

  // SPEC-organization-dashboard.md, T9.
  describe('record payment', () => {
    const recordButton = (row: Element) =>
      row.querySelector('button[data-testid="record-payment"]') as HTMLButtonElement;
    const lastQuery = () => getOwingAthletes.mock.lastCall![0];

    async function clickRecord(row = 0) {
      recordButton(rows()[row]).click();
      await fixture.whenStable();
    }

    it('each row has a record-payment button with the add_card icon', async () => {
      await render(of(pageOf([MARIA, ELENI])));

      for (const row of rows()) {
        const button = recordButton(row);
        expect(button.querySelector('mat-icon')!.getAttribute('fontIcon')).toBe('add_card');
        expect(button.getAttribute('aria-label')).toBe('Record payment');
      }
    });

    it("loads the athlete's months for the payment season and opens the dialog with no month ticked", async () => {
      await render(of(pageOf([MARIA])));

      await clickRecord();

      expect(getRosterSeason).toHaveBeenCalledWith(2025, '', 12);
      expect(openDialog).toHaveBeenCalledTimes(1);
      const [component, config] = openDialog.mock.lastCall!;
      expect(component).toBe(PaymentFormDialog);
      expect(config.data).toEqual({
        athleteId: 12,
        athleteName: 'Maria Alexiou',
        seasonStartYear: 2025,
        months: MARIA_SEASON.months,
      });
    });

    it('after a successful payment, reloads the table with the same filters and page, and tells the dashboard', async () => {
      await render(of(pageOf([MARIA], 42)));
      paginator().page.emit({ pageIndex: 1, previousPageIndex: 0, pageSize: 10, length: 42 });
      await fixture.whenStable();
      const status = await TestbedHarnessEnvironment.loader(fixture).getHarness(
        MatSelectHarness.with({ selector: '[data-testid="filter-status"]' }),
      );
      await status.clickOptions({ text: 'Active' });
      paginator().page.emit({ pageIndex: 1, previousPageIndex: 0, pageSize: 10, length: 42 });
      await fixture.whenStable();
      const callsBefore = getOwingAthletes.mock.calls.length;
      const recorded: unknown[] = [];
      fixture.componentInstance.paymentRecorded.subscribe(() => recorded.push(true));
      dialogResult$ = of({ success: true });

      await clickRecord();

      expect(getOwingAthletes.mock.calls.length).toBe(callsBefore + 1);
      expect(lastQuery()).toEqual({ page: 2, take: 10, active: true });
      expect(recorded).toEqual([true]);
    });

    it.each([
      ['closed without a result', undefined],
      ['not successful', { success: false }],
    ])('reloads nothing when the dialog is %s', async (_, result) => {
      await render(of(pageOf([MARIA])));
      const recorded: unknown[] = [];
      fixture.componentInstance.paymentRecorded.subscribe(() => recorded.push(true));
      dialogResult$ = of(result);

      await clickRecord();

      expect(getOwingAthletes).toHaveBeenCalledTimes(1);
      expect(recorded).toEqual([]);
    });

    it.each([
      ['the months fail to load', () => throwError(() => new Error('boom'))],
      ['the athlete is not in the season', () => of([])],
    ])('shows a toast and opens no dialog when %s', async (_, roster) => {
      await render(of(pageOf([MARIA])));
      rosterSeason$ = roster();

      await clickRecord();

      expect(notification.error).toHaveBeenCalledWith('Something went wrong');
      expect(openDialog).not.toHaveBeenCalled();
    });
  });

  describe('after a reload', () => {
    const lastQuery = () => getOwingAthletes.mock.lastCall![0];

    // Απόφαση του χρήστη (T9): άδεια σελίδα μετά από reload → η νέα τελευταία σελίδα.
    it('moves to the last page when the current page no longer exists', async () => {
      await render(of(pageOf([MARIA], 30)));
      getOwingAthletes.mockImplementation(({ page }: { page: number }) =>
        of(
          page === 3
            ? {
                data: [],
                meta: { page: 3, take: 10, itemCount: 20, pageCount: 2, hasPreviousPage: true, hasNextPage: false },
              }
            : pageOf([MARIA], 20),
        ),
      );

      paginator().page.emit({ pageIndex: 2, previousPageIndex: 0, pageSize: 10, length: 30 });
      await fixture.whenStable();

      expect(lastQuery()).toEqual({ page: 2, take: 10 });
    });

    it('stays put when nobody owes any more', async () => {
      await render(of(pageOf([MARIA], 30)));
      getOwingAthletes.mockReturnValue(of(pageOf([], 0)));

      paginator().page.emit({ pageIndex: 2, previousPageIndex: 0, pageSize: 10, length: 30 });
      await fixture.whenStable();

      expect(lastQuery()).toEqual({ page: 3, take: 10 });
      expect(text(fixture.nativeElement)).toContain('No data available');
    });

    // Απόφαση του χρήστη (T9): αν η τιμή του φίλτρου φύγει από τις επιλογές → «Όλα».
    it('sets the unpaid months filter back to All when its value is no longer an option', async () => {
      await render(of(pageOf([MARIA], 42)));
      const unpaid = await TestbedHarnessEnvironment.loader(fixture).getHarness(
        MatSelectHarness.with({ selector: '[data-testid="filter-unpaid-months"]' }),
      );
      await unpaid.clickOptions({ text: '3' });
      expect(lastQuery()).toEqual({ page: 1, take: 10, unpaidMonths: 3 });

      fixture.componentRef.setInput('unpaidMonthsOptions', [1, 2]);
      await fixture.whenStable();

      expect(lastQuery()).toEqual({ page: 1, take: 10 });
      expect(await unpaid.getValueText()).toBe('All');
    });

    it('keeps the unpaid months filter while its value is still an option', async () => {
      await render(of(pageOf([MARIA], 42)));
      const unpaid = await TestbedHarnessEnvironment.loader(fixture).getHarness(
        MatSelectHarness.with({ selector: '[data-testid="filter-unpaid-months"]' }),
      );
      await unpaid.clickOptions({ text: '3' });
      const calls = getOwingAthletes.mock.calls.length;

      fixture.componentRef.setInput('unpaidMonthsOptions', [2, 3]);
      await fixture.whenStable();

      expect(getOwingAthletes.mock.calls.length).toBe(calls);
      expect(await unpaid.getValueText()).toBe('3');
    });
  });
});
