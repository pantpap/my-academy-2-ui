import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { BehaviorSubject, Observable, of, throwError } from 'rxjs';
import { BreakpointObserver, BreakpointState } from '@angular/cdk/layout';

import { Header } from './header';
import { ThemeService } from '../../../core/services/theme/theme.service';
import { LanguageService } from '../../../core/services/language/language.service';
import { SidebarState } from '../../../core/services/sidebar/sidebar-state';
import { Subscriptions } from '../../services/subscription/subscription';
import { NotificationService } from '../../../core/services/notification/notification.service';
import { OwnSubscription } from '../../../common/interfaces/subscription';

const en = {
  header: {
    switchToLight: 'Switch to light mode',
    switchToDark: 'Switch to dark mode',
    switchLanguage: 'Switch language',
    menu: 'Menu',
    subscription: {
      expiresInDays: 'Subscription expires in {{days}} days',
      expiresInOneDay: 'Subscription expires in 1 day',
      expiresToday: 'Subscription expires today',
      expired: 'Your subscription has expired. Please contact the administrator.',
    },
  },
};

const PAID: OwnSubscription = { status: 'paid', expiresAt: '2027-06-30', daysLeft: 200 };

describe('Header', () => {
  let component: Header;
  let fixture: ComponentFixture<Header>;
  let themeService: ThemeService;
  let languageService: LanguageService;
  let narrow$: BehaviorSubject<BreakpointState>;

  beforeEach(async () => {
    localStorage.clear();
    narrow$ = new BehaviorSubject<BreakpointState>({ matches: false, breakpoints: {} });
    await TestBed.configureTestingModule({
      imports: [
        Header,
        TranslocoTestingModule.forRoot({
          langs: { en },
          translocoConfig: {
            availableLangs: ['en', 'el'],
            defaultLang: 'en',
          },
        }),
      ],
      providers: [
        { provide: Subscriptions, useValue: { getOwn: () => of(PAID) } },
        { provide: BreakpointObserver, useValue: { observe: () => narrow$ } },
      ],
    }).compileComponents();

    themeService = TestBed.inject(ThemeService);
    languageService = TestBed.inject(LanguageService);
    fixture = TestBed.createComponent(Header);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should render a theme toggle button', () => {
    const buttons = fixture.nativeElement.querySelectorAll('button[mat-icon-button]');
    // menu button + language button + theme toggle button
    expect(buttons.length).toBeGreaterThanOrEqual(3);
  });

  it('should toggle theme on button click', () => {
    const initial = themeService.theme();
    const buttons = fixture.nativeElement.querySelectorAll('button[mat-icon-button]');
    const toggleBtn = buttons[buttons.length - 1]; // last button is theme toggle
    toggleBtn.click();
    expect(themeService.theme()).not.toBe(initial);
  });

  it('should show dark_mode icon in light theme', async () => {
    themeService.set('light');
    await fixture.whenStable();
    fixture.detectChanges();
    const icons = fixture.nativeElement.querySelectorAll('mat-icon');
    const themeIcon = icons[icons.length - 1];
    expect(themeIcon.textContent).toContain('dark_mode');
  });

  it('should show light_mode icon in dark theme', async () => {
    themeService.set('dark');
    await fixture.whenStable();
    fixture.detectChanges();
    const icons = fixture.nativeElement.querySelectorAll('mat-icon');
    const themeIcon = icons[icons.length - 1];
    expect(themeIcon.textContent).toContain('light_mode');
  });

  // SPEC-sidebar-collapse.md
  describe('burger', () => {
    function burger(): HTMLButtonElement {
      return fixture.nativeElement.querySelector('[data-testid="sidebar-toggle"]');
    }

    it('has a translated aria-label', () => {
      expect(burger().getAttribute('aria-label')).toBe('Menu');
    });

    it('collapses and expands the sidebar on click', () => {
      const sidebarState = TestBed.inject(SidebarState);
      expect(sidebarState.collapsed()).toBe(false);

      burger().click();
      expect(sidebarState.collapsed()).toBe(true);

      burger().click();
      expect(sidebarState.collapsed()).toBe(false);
    });

    it('reports aria-expanded according to the sidebar state', async () => {
      expect(burger().getAttribute('aria-expanded')).toBe('true');

      burger().click();
      fixture.detectChanges();
      await fixture.whenStable();

      expect(burger().getAttribute('aria-expanded')).toBe('false');
    });

    // SPEC-fixed-sidebar-scroll.md: κάτω από 1131px το aria-expanded δείχνει το overlay.
    it('reports aria-expanded for the overlay sidebar in a narrow window', async () => {
      narrow$.next({ matches: true, breakpoints: {} });
      fixture.detectChanges();
      await fixture.whenStable();
      expect(burger().getAttribute('aria-expanded')).toBe('false');

      burger().click();
      fixture.detectChanges();
      await fixture.whenStable();

      expect(burger().getAttribute('aria-expanded')).toBe('true');
    });
  });
});

// SPEC-organization-dashboard.md, T11: chip συνδρομής, μόνο για οργανισμούς.
describe('Header subscription chip', () => {
  const ORGANIZATION_KEY = 'CS_ACADEMY_ORGANIZATION';
  let fixture: ComponentFixture<Header>;
  let getOwn: ReturnType<typeof vi.fn>;
  let notification: { success: ReturnType<typeof vi.fn>; error: ReturnType<typeof vi.fn> };

  async function render(role: 'admin' | 'organization', own$: Observable<OwnSubscription>) {
    localStorage.clear();
    localStorage.setItem(ORGANIZATION_KEY, JSON.stringify({ id: 1, name: 'Org', role }));
    getOwn = vi.fn().mockReturnValue(own$);
    notification = { success: vi.fn(), error: vi.fn() };
    await TestBed.configureTestingModule({
      imports: [
        Header,
        TranslocoTestingModule.forRoot({
          langs: { en },
          preloadLangs: true,
          translocoConfig: { availableLangs: ['en'], defaultLang: 'en' },
        }),
      ],
      providers: [
        { provide: Subscriptions, useValue: { getOwn } },
        { provide: NotificationService, useValue: notification },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(Header);
    await fixture.whenStable();
    fixture.detectChanges();
  }

  afterEach(() => localStorage.clear());

  const chip = (): HTMLElement | null =>
    fixture.nativeElement.querySelector('[data-testid="subscription-chip"]');

  it.each([
    [12, 'Subscription expires in 12 days'],
    [2, 'Subscription expires in 2 days'],
    [1, 'Subscription expires in 1 day'],
    [0, 'Subscription expires today'],
  ])('shows an amber chip when expiring with %i days left', async (daysLeft, text) => {
    await render('organization', of({ status: 'expiring', expiresAt: '2026-12-18', daysLeft }));

    expect(chip()?.textContent?.trim()).toBe(text);
    expect(chip()?.classList).toContain('subscription-chip--expiring');
    expect(chip()?.classList).not.toContain('subscription-chip--expired');
  });

  it('shows a red chip when the subscription has expired', async () => {
    await render('organization', of({ status: 'unpaid', expiresAt: '2026-11-30', daysLeft: -6 }));

    expect(chip()?.textContent?.trim()).toBe(
      'Your subscription has expired. Please contact the administrator.',
    );
    expect(chip()?.classList).toContain('subscription-chip--expired');
  });

  it('loads the subscription once and places the chip before the language button', async () => {
    await render('organization', of({ status: 'expiring', expiresAt: '2026-12-18', daysLeft: 12 }));

    expect(getOwn).toHaveBeenCalledTimes(1);
    const language: HTMLElement = fixture.nativeElement.querySelector(
      '[data-testid="language-button"]',
    );
    expect(
      chip()!.compareDocumentPosition(language) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('is not clickable', async () => {
    await render('organization', of({ status: 'expiring', expiresAt: '2026-12-18', daysLeft: 12 }));

    expect(chip()!.closest('button, a')).toBeNull();
    expect(chip()!.querySelector('button, a')).toBeNull();
    expect(chip()!.getAttribute('tabindex')).not.toBe('0');
  });

  it('shows no chip while the subscription is paid', async () => {
    await render('organization', of(PAID));

    expect(chip()).toBeNull();
  });

  it('shows no chip to an organization that has never paid', async () => {
    await render('organization', of({ status: 'unpaid', expiresAt: null, daysLeft: null }));

    expect(chip()).toBeNull();
  });

  it('does not load the subscription for the admin', async () => {
    await render('admin', of({ status: 'unpaid', expiresAt: '2026-11-30', daysLeft: -6 }));

    expect(getOwn).not.toHaveBeenCalled();
    expect(chip()).toBeNull();
  });

  it('shows no chip and no toast when the call fails', async () => {
    await render(
      'organization',
      throwError(() => new Error('boom')),
    );

    expect(chip()).toBeNull();
    expect(notification.error).not.toHaveBeenCalled();
  });
});
