import { computed, inject, Injectable, linkedSignal, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { BreakpointObserver } from '@angular/cdk/layout';
import { map } from 'rxjs';
import { SIDEBAR_COLLAPSED } from '../../../common/constants/local-storage-constants';
import { LocalStorage } from '../localStorage/local-storage';

/** Κάτω από 1131px το sidebar είναι πάντα κλειστό (SPEC-fixed-sidebar-scroll.md, 12α). */
export const SIDEBAR_NARROW_QUERY = '(max-width: 1130.98px)';

/**
 * Αν το sidebar είναι κλειστό (μόνο εικονίδια). Το αλλάζει το burger του header,
 * το διαβάζει το sidebar. Η επιλογή μένει στο localStorage, και μετά από logout
 * (SPEC-sidebar-collapse.md).
 *
 * Σε στενό παράθυρο (SPEC-fixed-sidebar-scroll.md) το sidebar είναι κλειστό και το burger
 * το ανοίγει προσωρινά πάνω από το περιεχόμενο, χωρίς να αλλάζει την αποθηκευμένη επιλογή.
 */
@Injectable({ providedIn: 'root' })
export class SidebarState {
  private readonly localStorageService = inject(LocalStorage);

  private readonly storedCollapsed = signal(
    this.localStorageService.getItem(SIDEBAR_COLLAPSED) === true,
  );

  readonly narrow = toSignal(
    inject(BreakpointObserver)
      .observe(SIDEBAR_NARROW_QUERY)
      .pipe(map((state) => state.matches)),
    { initialValue: false },
  );

  // Κλείνει κάθε φορά που αλλάζει το narrow, άρα και όταν το παράθυρο ξαναγίνει φαρδύ.
  private readonly overlayOpenSignal = linkedSignal({ source: this.narrow, computation: () => false });
  readonly overlayOpen = this.overlayOpenSignal.asReadonly();

  /** Η ορατή κατάσταση. */
  readonly collapsed = computed(() =>
    this.narrow() ? !this.overlayOpenSignal() : this.storedCollapsed(),
  );

  toggle(): void {
    if (this.narrow()) {
      this.overlayOpenSignal.update((open) => !open);
      return;
    }
    this.storedCollapsed.update((value) => !value);
    this.localStorageService.setItem(SIDEBAR_COLLAPSED, this.storedCollapsed());
  }

  closeOverlay(): void {
    this.overlayOpenSignal.set(false);
  }
}
