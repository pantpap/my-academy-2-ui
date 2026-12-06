import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { NEVER, Observable, of, throwError } from 'rxjs';
import { By } from '@angular/platform-browser';
import { Dashboard } from './dashboard';
import { OwingAthletesTable } from './owing-athletes-table/owing-athletes-table';
import { DashboardApi } from '../../shared/services/dashboard/dashboard';
import { NotificationService } from '../../core/services/notification/notification.service';
import { DashboardSummary, OwingAthletesPage } from '../../common/interfaces/dashboard';

const en = {
  common: { error: 'Something went wrong' },
  dashboard: {
    totalAthletes: 'Total athletes',
    activeInactive: '{{active}} active · {{inactive}} inactive',
    owingAthletes: 'Athletes who owe',
  },
};

const SUMMARY: DashboardSummary = {
  totalAthletes: 60,
  activeAthletes: 52,
  inactiveAthletes: 8,
  owingAthletes: 17,
  unpaidMonthsOptions: [1, 3],
};

const EMPTY_PAGE: OwingAthletesPage = {
  data: [],
  meta: { page: 1, take: 10, itemCount: 0, pageCount: 0, hasPreviousPage: false, hasNextPage: false },
};

const ORGANIZATION_KEY = 'CS_ACADEMY_ORGANIZATION';

// SPEC-organization-dashboard.md, T3.
describe('Dashboard', () => {
  let fixture: ComponentFixture<Dashboard>;
  let getSummary: ReturnType<typeof vi.fn>;
  let getOwingAthletes: ReturnType<typeof vi.fn>;
  let notification: { success: ReturnType<typeof vi.fn>; error: ReturnType<typeof vi.fn> };

  // waitForData: false για αιτήματα που δεν τελειώνουν ποτέ (NEVER), όπου το
  // whenStable() θα περίμενε για πάντα.
  async function render(
    role: 'admin' | 'organization',
    summary$: Observable<DashboardSummary>,
    waitForData = true,
  ) {
    localStorage.setItem(ORGANIZATION_KEY, JSON.stringify({ id: 1, name: 'Org', role }));
    getSummary = vi.fn().mockReturnValue(summary$);
    getOwingAthletes = vi.fn().mockReturnValue(of(EMPTY_PAGE));
    notification = { success: vi.fn(), error: vi.fn() };
    await TestBed.configureTestingModule({
      imports: [
        Dashboard,
        TranslocoTestingModule.forRoot({
          langs: { en },
          preloadLangs: true,
          translocoConfig: { availableLangs: ['en'], defaultLang: 'en' },
        }),
      ],
      providers: [
        provideRouter([]),
        { provide: DashboardApi, useValue: { getSummary, getOwingAthletes } },
        { provide: NotificationService, useValue: notification },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(Dashboard);
    if (waitForData) {
      await fixture.whenStable();
    } else {
      TestBed.tick();
    }
    fixture.detectChanges();
  }

  afterEach(() => localStorage.removeItem(ORGANIZATION_KEY));

  const card = (testId: string) =>
    fixture.nativeElement.querySelector(`[data-testid="${testId}"]`) as HTMLElement;
  const text = (element: HTMLElement) => element.textContent!.replace(/\s+/g, ' ').trim();

  it('shows the total with active and inactive underneath', async () => {
    await render('organization', of(SUMMARY));

    const total = card('total-card');
    expect(text(total)).toContain('Total athletes');
    expect(text(card('total-value'))).toBe('60');
    expect(text(total)).toContain('52 active · 8 inactive');
  });

  it('shows how many athletes owe', async () => {
    await render('organization', of(SUMMARY));

    expect(text(card('owing-card'))).toContain('Athletes who owe');
    expect(text(card('owing-value'))).toBe('17');
  });

  it('shows skeletons instead of numbers while loading', async () => {
    await render('organization', NEVER, false);

    expect(fixture.nativeElement.querySelectorAll('[data-testid="skeleton"]').length).toBeGreaterThan(0);
    expect(card('total-value')).toBeNull();
    expect(card('owing-value')).toBeNull();
  });

  it('shows a toast and "—" when the summary fails to load', async () => {
    await render('organization', throwError(() => new Error('boom')));

    expect(notification.error).toHaveBeenCalledTimes(1);
    expect(notification.error).toHaveBeenCalledWith('Something went wrong');
    expect(text(card('total-value'))).toBe('—');
    expect(text(card('owing-value'))).toBe('—');
    expect(text(card('total-card'))).not.toContain('active');
  });

  it('cards are information only: no links or buttons', async () => {
    await render('organization', of(SUMMARY));

    for (const testId of ['total-card', 'owing-card']) {
      expect(card(testId).querySelector('a, button')).toBeNull();
      expect(card(testId).getAttribute('role')).toBeNull();
    }
  });

  it('shows the table of athletes who owe under the cards', async () => {
    await render('organization', of(SUMMARY));

    const table = fixture.nativeElement.querySelector('app-owing-athletes-table');
    expect(table).not.toBeNull();
    expect(card('owing-card').compareDocumentPosition(table) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(getOwingAthletes).toHaveBeenCalledTimes(1);
  });

  it('passes the unpaid-month counts of the summary to the table filter', async () => {
    await render('organization', of(SUMMARY));

    const table = fixture.debugElement.query(By.directive(OwingAthletesTable))
      .componentInstance as OwingAthletesTable;
    expect(table.unpaidMonthsOptions()).toEqual([1, 3]);
  });

  it('gives the table filter no counts when the summary fails', async () => {
    await render('organization', throwError(() => new Error('boom')));

    const table = fixture.debugElement.query(By.directive(OwingAthletesTable))
      .componentInstance as OwingAthletesTable;
    expect(table.unpaidMonthsOptions()).toEqual([]);
  });

  it('reloads the summary after a payment is recorded from the table', async () => {
    await render('organization', of(SUMMARY));
    const table = fixture.debugElement.query(By.directive(OwingAthletesTable))
      .componentInstance as OwingAthletesTable;

    table.paymentRecorded.emit();
    await fixture.whenStable();

    expect(getSummary).toHaveBeenCalledTimes(2);
  });

  it('leaves the admin dashboard unchanged and does not load the summary', async () => {
    await render('admin', of(SUMMARY));

    expect(getSummary).not.toHaveBeenCalled();
    expect(getOwingAthletes).not.toHaveBeenCalled();
    expect(card('total-card')).toBeNull();
    expect(text(fixture.nativeElement)).toBe('dashboard works!');
  });
});
