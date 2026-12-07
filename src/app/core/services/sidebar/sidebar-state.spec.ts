import { TestBed } from '@angular/core/testing';
import { BreakpointObserver, BreakpointState } from '@angular/cdk/layout';
import { BehaviorSubject } from 'rxjs';
import { SIDEBAR_COLLAPSED } from '../../../common/constants/local-storage-constants';
import { LocalStorage } from '../localStorage/local-storage';
import { SIDEBAR_NARROW_QUERY, SidebarState } from './sidebar-state';

// SPEC-sidebar-collapse.md: κατάσταση ανοιχτό/κλειστό, αποθηκευμένη στο localStorage.
describe('SidebarState', () => {
  let narrow$: BehaviorSubject<BreakpointState>;
  let observedQuery: string | string[] | undefined;

  beforeEach(() => {
    localStorage.clear();
    narrow$ = new BehaviorSubject<BreakpointState>({ matches: false, breakpoints: {} });
    observedQuery = undefined;
    TestBed.configureTestingModule({
      providers: [
        {
          provide: BreakpointObserver,
          useValue: {
            observe: (query: string | string[]) => {
              observedQuery = query;
              return narrow$;
            },
          },
        },
      ],
    });
  });

  function create(): SidebarState {
    return TestBed.inject(SidebarState);
  }

  function setNarrow(matches: boolean): void {
    narrow$.next({ matches, breakpoints: {} });
  }

  it('ξεκινά ανοιχτό όταν δεν υπάρχει αποθηκευμένη τιμή', () => {
    expect(create().collapsed()).toBe(false);
  });

  it('ξεκινά κλειστό όταν είναι αποθηκευμένο true', () => {
    TestBed.inject(LocalStorage).setItem(SIDEBAR_COLLAPSED, true);
    expect(create().collapsed()).toBe(true);
  });

  it('ξεκινά ανοιχτό όταν η αποθηκευμένη τιμή δεν είναι true', () => {
    TestBed.inject(LocalStorage).setItem(SIDEBAR_COLLAPSED, 'yes');
    expect(create().collapsed()).toBe(false);
  });

  it('το toggle() κλείνει και ανοίγει το sidebar', () => {
    const state = create();
    state.toggle();
    expect(state.collapsed()).toBe(true);
    state.toggle();
    expect(state.collapsed()).toBe(false);
  });

  it('το toggle() γράφει τη νέα τιμή στο localStorage', () => {
    const state = create();
    const storage = TestBed.inject(LocalStorage);
    state.toggle();
    expect(storage.getItem(SIDEBAR_COLLAPSED)).toBe(true);
    state.toggle();
    expect(storage.getItem(SIDEBAR_COLLAPSED)).toBe(false);
  });

  // SPEC-fixed-sidebar-scroll.md: κάτω από 1131px κλειστό, το burger ανοίγει overlay.
  describe('στενό παράθυρο', () => {
    it('παρακολουθεί το όριο των 1131px', () => {
      create();
      expect(observedQuery).toBe(SIDEBAR_NARROW_QUERY);
    });

    it('είναι κλειστό ακόμα κι αν η αποθηκευμένη επιλογή είναι ανοιχτό', () => {
      const state = create();
      setNarrow(true);
      expect(state.narrow()).toBe(true);
      expect(state.collapsed()).toBe(true);
    });

    it('το toggle() ανοίγει και κλείνει το overlay χωρίς να γράφει στο localStorage', () => {
      const state = create();
      const storage = TestBed.inject(LocalStorage);
      setNarrow(true);

      state.toggle();
      expect(state.overlayOpen()).toBe(true);
      expect(state.collapsed()).toBe(false);
      expect(storage.getItem(SIDEBAR_COLLAPSED)).toBeNull();

      state.toggle();
      expect(state.overlayOpen()).toBe(false);
      expect(state.collapsed()).toBe(true);
      expect(storage.getItem(SIDEBAR_COLLAPSED)).toBeNull();
    });

    it('το closeOverlay() κλείνει το overlay', () => {
      const state = create();
      setNarrow(true);
      state.toggle();
      state.closeOverlay();
      expect(state.overlayOpen()).toBe(false);
      expect(state.collapsed()).toBe(true);
    });

    it('όταν το παράθυρο ξαναγίνει φαρδύ, κλείνει το overlay και γυρνά η αποθηκευμένη επιλογή', () => {
      TestBed.inject(LocalStorage).setItem(SIDEBAR_COLLAPSED, true);
      const state = create();
      setNarrow(true);
      state.toggle();
      expect(state.collapsed()).toBe(false);

      setNarrow(false);
      expect(state.overlayOpen()).toBe(false);
      expect(state.collapsed()).toBe(true);

      // Και ξανά στενό: ξεκινά κλειστό, όχι με το overlay που ήταν ανοιχτό πριν.
      setNarrow(true);
      expect(state.overlayOpen()).toBe(false);
      expect(state.collapsed()).toBe(true);
    });
  });
});
