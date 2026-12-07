import { TestBed } from '@angular/core/testing';
import { ContentScroller, RESTORE_TIMEOUT_MS } from './content-scroller';

// SPEC-fixed-sidebar-scroll.md (T5): ο router κάνει scroll στο container του layout.
describe('ContentScroller', () => {
  let scroller: ContentScroller;
  let container: HTMLElement;
  let maxTop: number;
  let resizeCallbacks: (() => void)[];
  let observers: { disconnected: boolean }[];
  const OriginalResizeObserver = globalThis.ResizeObserver;

  /** Container με scroll που «κόβει» στο maxTop, όπως ο browser όταν το περιεχόμενο είναι κοντό. */
  function createContainer(): HTMLElement {
    const el = document.createElement('div');
    el.appendChild(document.createElement('div'));
    let top = 0;
    let left = 0;
    Object.defineProperty(el, 'scrollTop', {
      get: () => top,
      set: (value: number) => (top = Math.max(0, Math.min(value, maxTop))),
    });
    Object.defineProperty(el, 'scrollLeft', {
      get: () => left,
      set: (value: number) => (left = Math.max(0, value)),
    });
    document.body.appendChild(el);
    return el;
  }

  function growContent(newMaxTop: number): void {
    maxTop = newMaxTop;
    resizeCallbacks.forEach((callback) => callback());
  }

  beforeEach(() => {
    maxTop = 10_000;
    resizeCallbacks = [];
    observers = [];
    globalThis.ResizeObserver = class {
      private readonly state = { disconnected: false };
      constructor(private readonly callback: () => void) {
        observers.push(this.state);
        resizeCallbacks.push(() => {
          if (!this.state.disconnected) this.callback();
        });
      }
      observe(): void {
        // Η αλλαγή μεγέθους προσομοιώνεται με το growContent().
      }
      unobserve(): void {
        // Δεν χρειάζεται στα tests.
      }
      disconnect(): void {
        this.state.disconnected = true;
      }
    } as unknown as typeof ResizeObserver;

    TestBed.configureTestingModule({});
    scroller = TestBed.inject(ContentScroller);
    container = createContainer();
  });

  afterEach(() => {
    globalThis.ResizeObserver = OriginalResizeObserver;
    container.remove();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('χωρίς container δουλεύει στο window', () => {
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    scroller.scrollToPosition([0, 120], { behavior: 'instant' });
    expect(scrollTo).toHaveBeenCalledWith({ behavior: 'instant', left: 0, top: 120 });
    expect(scroller.getScrollPosition()).toEqual([window.scrollX, window.scrollY]);
  });

  it('με δηλωμένο container διαβάζει και γράφει τη θέση του container', () => {
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    scroller.register(container);

    scroller.scrollToPosition([5, 300]);

    expect(container.scrollTop).toBe(300);
    expect(container.scrollLeft).toBe(5);
    expect(scroller.getScrollPosition()).toEqual([5, 300]);
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('το [0, 0] πηγαίνει το container στην κορυφή', () => {
    scroller.register(container);
    container.scrollTop = 400;
    scroller.scrollToPosition([0, 0]);
    expect(container.scrollTop).toBe(0);
  });

  it('μετά το unregister γυρνά στο window', () => {
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    scroller.register(container);
    scroller.unregister(container);
    scroller.scrollToPosition([0, 50]);
    expect(scrollTo).toHaveBeenCalled();
    expect(container.scrollTop).toBe(0);
  });

  describe('επαναφορά όταν το περιεχόμενο είναι ακόμα κοντό', () => {
    beforeEach(() => {
      scroller.register(container);
      maxTop = 100;
    });

    it('εφαρμόζει τη θέση μόλις μεγαλώσει το περιεχόμενο', () => {
      scroller.scrollToPosition([0, 500]);
      expect(container.scrollTop).toBe(100);

      growContent(300);
      expect(container.scrollTop).toBe(300);

      growContent(800);
      expect(container.scrollTop).toBe(500);
      expect(observers.every((o) => o.disconnected)).toBe(true);
    });

    it('σταματά όταν ο χρήστης κάνει ο ίδιος scroll', () => {
      scroller.scrollToPosition([0, 500]);
      container.dispatchEvent(new Event('wheel'));

      growContent(800);
      expect(container.scrollTop).toBe(100);
    });

    it(`σταματά μετά από ${RESTORE_TIMEOUT_MS}ms`, () => {
      vi.useFakeTimers();
      scroller.scrollToPosition([0, 500]);
      vi.advanceTimersByTime(RESTORE_TIMEOUT_MS);

      growContent(800);
      expect(container.scrollTop).toBe(100);
    });

    it('νέα πλοήγηση ακυρώνει την προηγούμενη επαναφορά', () => {
      scroller.scrollToPosition([0, 500]);
      scroller.scrollToPosition([0, 0]);

      growContent(800);
      expect(container.scrollTop).toBe(0);
    });
  });
});
