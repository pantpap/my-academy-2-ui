import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter, Router } from '@angular/router';
import { MatPaginator } from '@angular/material/paginator';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { NEVER, Observable, of, throwError } from 'rxjs';
import { OwingAthletesTable } from './owing-athletes-table';
import { DashboardApi } from '../../../shared/services/dashboard/dashboard';
import { NotificationService } from '../../../core/services/notification/notification.service';
import { OwingAthlete, OwingAthletesPage } from '../../../common/interfaces/dashboard';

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

// SPEC-organization-dashboard.md, T5.
describe('OwingAthletesTable', () => {
  let fixture: ComponentFixture<OwingAthletesTable>;
  let getOwingAthletes: ReturnType<typeof vi.fn>;
  let notification: { success: ReturnType<typeof vi.fn>; error: ReturnType<typeof vi.fn> };

  // waitForData: false για αιτήματα που δεν τελειώνουν ποτέ (NEVER).
  async function render(page$: Observable<OwingAthletesPage>, waitForData = true) {
    getOwingAthletes = vi.fn().mockReturnValue(page$);
    notification = { success: vi.fn(), error: vi.fn() };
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
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(OwingAthletesTable);
    if (waitForData) {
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
  const headers = () =>
    Array.from(fixture.nativeElement.querySelectorAll('th')).map((th) => text(th as Element));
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
});
