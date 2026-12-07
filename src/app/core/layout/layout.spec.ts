import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { BreakpointObserver, BreakpointState } from '@angular/cdk/layout';
import { OverlayContainer } from '@angular/cdk/overlay';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { BehaviorSubject } from 'rxjs';

import { Layout } from './layout';
import { SidebarState } from '../services/sidebar/sidebar-state';
import { ContentScroller } from '../services/scroll/content-scroller';

describe('Layout', () => {
  let component: Layout;
  let fixture: ComponentFixture<Layout>;
  let narrow$: BehaviorSubject<BreakpointState>;

  beforeEach(async () => {
    localStorage.clear();
    narrow$ = new BehaviorSubject<BreakpointState>({ matches: false, breakpoints: {} });
    await TestBed.configureTestingModule({
      imports: [
        Layout,
        TranslocoTestingModule.forRoot({
          langs: { en: {} },
          translocoConfig: { availableLangs: ['en', 'el'], defaultLang: 'en' },
        }),
      ],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: BreakpointObserver, useValue: { observe: () => narrow$ } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Layout);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  // SPEC-fixed-sidebar-scroll.md: το sidebar είναι πάντα δίπλα στο περιεχόμενο και η ρίζα
  // δεν κάνει scroll (αντικαθιστά το xl:flex του SPEC-sidebar-collapse.md).
  it('βάζει το sidebar πάντα δίπλα στο περιεχόμενο, χωρίς scroll στη ρίζα', () => {
    const root: HTMLElement = fixture.nativeElement.querySelector('div');
    expect(root.classList).toContain('flex');
    expect(root.classList).toContain('h-screen');
    expect(root.classList).toContain('overflow-hidden');
    expect(root.classList).not.toContain('xl:flex');
  });

  it('κάνει scroll μόνο η περιοχή του router-outlet, όχι το header', () => {
    const scroll: HTMLElement = fixture.nativeElement.querySelector('[data-testid="content-scroll"]');
    expect(scroll.classList).toContain('overflow-auto');
    expect(scroll.querySelector('router-outlet')).not.toBeNull();
    expect(scroll.querySelector('app-header')).toBeNull();
    expect(scroll.querySelector('app-sidebar')).toBeNull();
  });

  // T5: ο router κάνει scroll στο content-scroll μέσω του ContentScroller.
  it('δηλώνει το content-scroll στον ContentScroller και το αφαιρεί στο destroy', () => {
    const scroller = TestBed.inject(ContentScroller);
    const scroll: HTMLElement = fixture.nativeElement.querySelector('[data-testid="content-scroll"]');
    const windowScrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    scroller.scrollToPosition([0, 0]);
    expect(windowScrollTo).not.toHaveBeenCalled();
    windowScrollTo.mockRestore();

    const unregister = vi.spyOn(scroller, 'unregister');
    fixture.destroy();
    expect(unregister).toHaveBeenCalledWith(scroll);
  });

  it('το sidebar δεν συρρικνώνεται όταν το περιεχόμενο είναι φαρδύ', () => {
    const sidebarWrapper = fixture.nativeElement.querySelector('app-sidebar').parentElement;
    expect(sidebarWrapper.classList).toContain('shrink-0');
  });

  // SPEC-fixed-sidebar-scroll.md: κάτω από 1131px το sidebar ανοίγει πάνω από το περιεχόμενο.
  describe('overlay κάτω από 1131px', () => {
    let state: SidebarState;

    function sidebarHost(): HTMLElement {
      return fixture.nativeElement.querySelector('app-sidebar');
    }

    function pointerDown(target: EventTarget): Event {
      const event = new Event('pointerdown', { bubbles: true, cancelable: true });
      target.dispatchEvent(event);
      return event;
    }

    function escape(target: EventTarget = document.body): void {
      target.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
      );
    }

    async function openOverlay(): Promise<void> {
      narrow$.next({ matches: true, breakpoints: {} });
      state.toggle();
      fixture.detectChanges();
      await fixture.whenStable();
      expect(state.overlayOpen()).toBe(true);
    }

    beforeEach(() => {
      state = TestBed.inject(SidebarState);
    });

    it('σε φαρδύ παράθυρο το sidebar είναι στη ροή της σελίδας', () => {
      expect(sidebarHost().parentElement!.classList).not.toContain('w-24');
      expect(sidebarHost().classList).not.toContain('absolute');
    });

    it('σε στενό παράθυρο το wrapper κρατά 96px και το κλειστό sidebar μένει στη ροή', async () => {
      narrow$.next({ matches: true, breakpoints: {} });
      fixture.detectChanges();
      await fixture.whenStable();
      expect(sidebarHost().parentElement!.classList).toContain('w-24');
      expect(sidebarHost().classList).not.toContain('absolute');
    });

    it('το ανοιχτό sidebar περνά πάνω από το περιεχόμενο', async () => {
      await openOverlay();
      expect(sidebarHost().parentElement!.classList).toContain('w-24');
      expect(sidebarHost().classList).toContain('absolute');
      expect(sidebarHost().classList).toContain('z-50');
    });

    it('κλικ έξω το κλείνει και το event συνεχίζει κανονικά', async () => {
      await openOverlay();
      const content = fixture.nativeElement.querySelector('[data-testid="content-scroll"]');
      const event = pointerDown(content);
      expect(state.overlayOpen()).toBe(false);
      expect(event.defaultPrevented).toBe(false);
    });

    it('κλικ μέσα στο sidebar δεν το κλείνει', async () => {
      await openOverlay();
      pointerDown(sidebarHost().querySelector('aside')!);
      expect(state.overlayOpen()).toBe(true);
    });

    it('κλικ στο burger δεν μετράει ως «έξω»', async () => {
      await openOverlay();
      pointerDown(fixture.nativeElement.querySelector('[data-testid="sidebar-toggle"]'));
      expect(state.overlayOpen()).toBe(true);
    });

    it('κλικ σε overlay του Material (π.χ. μενού χρήστη) δεν το κλείνει', async () => {
      await openOverlay();
      const item = document.createElement('button');
      TestBed.inject(OverlayContainer).getContainerElement().appendChild(item);
      pointerDown(item);
      expect(state.overlayOpen()).toBe(true);
      item.remove();
    });

    it('το Escape το κλείνει', async () => {
      await openOverlay();
      escape();
      expect(state.overlayOpen()).toBe(false);
    });

    it('το Escape που χειρίστηκε ήδη ανοιχτό μενού ή select δεν το κλείνει', async () => {
      await openOverlay();
      const handled = (event: Event) => event.preventDefault();
      document.body.addEventListener('keydown', handled);
      escape();
      document.body.removeEventListener('keydown', handled);
      expect(state.overlayOpen()).toBe(true);
    });

    it('η πλοήγηση (κλικ σε σύνδεσμο) το κλείνει', async () => {
      await openOverlay();
      await TestBed.inject(Router).navigateByUrl('/');
      expect(state.overlayOpen()).toBe(false);
    });
  });
});
