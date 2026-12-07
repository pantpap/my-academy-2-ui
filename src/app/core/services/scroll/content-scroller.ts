import { DOCUMENT, inject, Injectable } from '@angular/core';
import { ViewportScroller } from '@angular/common';

/** Πόσο περιμένουμε να φορτώσει το περιεχόμενο πριν σταματήσουμε την επαναφορά θέσης. */
export const RESTORE_TIMEOUT_MS = 3000;

/**
 * Ο `ViewportScroller` που χρησιμοποιεί ο router (`withInMemoryScrolling`). Κάνει scroll
 * στο container του layout αντί για το window, γιατί εκεί είναι το scroll της εφαρμογής
 * (SPEC-fixed-sidebar-scroll.md). Χωρίς δηλωμένο container (π.χ. στο login) δουλεύει
 * στο window, όπως ο προεπιλεγμένος.
 *
 * Με το Back, η σελίδα συχνά ξαναφορτώνει δεδομένα από το API και είναι ακόμα κοντή όταν ο
 * router επαναφέρει τη θέση. Τότε περιμένουμε το περιεχόμενο να μεγαλώσει και ξαναδοκιμάζουμε,
 * μέχρι να φτάσουμε στη θέση, να περάσει το RESTORE_TIMEOUT_MS ή να κάνει ο χρήστης scroll.
 */
@Injectable({ providedIn: 'root' })
export class ContentScroller implements ViewportScroller {
  private readonly document = inject(DOCUMENT);
  private readonly window = this.document.defaultView!;
  private container: HTMLElement | null = null;
  private offset: () => [number, number] = () => [0, 0];
  private cancelPendingRestore: (() => void) | null = null;

  register(container: HTMLElement): void {
    this.cancelRestore();
    this.container = container;
  }

  unregister(container: HTMLElement): void {
    if (this.container !== container) return;
    this.cancelRestore();
    this.container = null;
  }

  setOffset(offset: [number, number] | (() => [number, number])): void {
    this.offset = Array.isArray(offset) ? () => offset : offset;
  }

  getScrollPosition(): [number, number] {
    const container = this.container;
    return container
      ? [container.scrollLeft, container.scrollTop]
      : [this.window.scrollX, this.window.scrollY];
  }

  scrollToPosition(position: [number, number], options?: ScrollOptions): void {
    this.cancelRestore();
    const container = this.container;
    if (!container) {
      this.window.scrollTo({ ...options, left: position[0], top: position[1] });
      return;
    }
    if (!this.applyPosition(container, position)) {
      this.waitForContent(container, position);
    }
  }

  scrollToAnchor(anchor: string, options?: ScrollOptions): void {
    const element =
      this.document.getElementById(anchor) ?? this.document.getElementsByName(anchor)[0];
    if (!element) return;
    const [offsetX, offsetY] = this.offset();
    const rect = element.getBoundingClientRect();
    const container = this.container;
    if (container) {
      const box = container.getBoundingClientRect();
      this.scrollToPosition(
        [
          container.scrollLeft + rect.left - box.left - offsetX,
          container.scrollTop + rect.top - box.top - offsetY,
        ],
        options,
      );
    } else {
      this.window.scrollTo({
        ...options,
        left: rect.left + this.window.scrollX - offsetX,
        top: rect.top + this.window.scrollY - offsetY,
      });
    }
    element.focus();
  }

  setHistoryScrollRestoration(scrollRestoration: 'auto' | 'manual'): void {
    try {
      this.window.history.scrollRestoration = scrollRestoration;
    } catch {
      // Π.χ. σε sandboxed iframe· ο router συνεχίζει χωρίς αυτό.
    }
  }

  /** Βάζει τη θέση και λέει αν έφτασε εκεί (αλλιώς το περιεχόμενο είναι ακόμα κοντό). */
  private applyPosition(container: HTMLElement, [left, top]: [number, number]): boolean {
    container.scrollLeft = left;
    container.scrollTop = top;
    return Math.abs(container.scrollTop - top) <= 1 && Math.abs(container.scrollLeft - left) <= 1;
  }

  private waitForContent(container: HTMLElement, position: [number, number]): void {
    if (typeof ResizeObserver === 'undefined') return;

    const listeners = new AbortController();
    const observer = new ResizeObserver(() => {
      if (this.applyPosition(container, position)) this.cancelRestore();
    });
    const timeout = this.window.setTimeout(() => this.cancelRestore(), RESTORE_TIMEOUT_MS);

    this.cancelPendingRestore = () => {
      observer.disconnect();
      listeners.abort();
      this.window.clearTimeout(timeout);
    };

    // Το περιεχόμενο μεγαλώνει μέσα στο container, όχι το ίδιο το container.
    for (const child of Array.from(container.children)) observer.observe(child);
    // Ο χρήστης έκανε ο ίδιος scroll: σταματάμε για να μην τον «τραβήξουμε» πίσω.
    for (const type of ['wheel', 'touchstart', 'keydown', 'pointerdown']) {
      container.addEventListener(type, () => this.cancelRestore(), {
        signal: listeners.signal,
        passive: true,
      });
    }
  }

  private cancelRestore(): void {
    this.cancelPendingRestore?.();
    this.cancelPendingRestore = null;
  }
}
