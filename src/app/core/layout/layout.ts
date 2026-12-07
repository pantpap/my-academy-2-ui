import {
  AfterViewInit,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { OverlayContainer } from '@angular/cdk/overlay';
import { filter } from 'rxjs';
import { Header } from '../../shared/components/header/header';
import { Sidebar } from '../../shared/components/sidebar/sidebar';
import { SidebarState } from '../services/sidebar/sidebar-state';
import { ContentScroller } from '../services/scroll/content-scroller';

@Component({
  selector: 'app-layout',
  imports: [Header, RouterOutlet, Sidebar],
  templateUrl: './layout.html',
  styleUrl: './layout.scss',
  host: {
    '(document:pointerdown)': 'onDocumentPointerDown($event)',
    '(document:keydown.escape)': 'onEscape($event)',
  },
})
export class Layout implements AfterViewInit {
  protected readonly sidebarState = inject(SidebarState);
  private readonly overlayContainer = inject(OverlayContainer);
  private readonly sidebarWrapper = viewChild.required<ElementRef<HTMLElement>>('sidebarWrapper');
  private readonly contentScroll = viewChild.required<ElementRef<HTMLElement>>('contentScroll');
  private readonly contentScroller = inject(ContentScroller);
  private readonly destroyRef = inject(DestroyRef);

  /** Το sidebar είναι ανοιχτό πάνω από το περιεχόμενο (κάτω από 1131px). */
  protected readonly sidebarOverlay = computed(
    () => this.sidebarState.narrow() && this.sidebarState.overlayOpen(),
  );

  constructor() {
    // Κλικ σε σύνδεσμο του sidebar (ή οποιαδήποτε πλοήγηση) κλείνει το overlay (spec, Q1).
    inject(Router)
      .events.pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.sidebarState.closeOverlay());
  }

  // Ο router κάνει scroll (κορυφή / επαναφορά με Back) σε αυτό το container (T5).
  ngAfterViewInit(): void {
    const container = this.contentScroll().nativeElement;
    this.contentScroller.register(container);
    this.destroyRef.onDestroy(() => this.contentScroller.unregister(container));
  }

  // Κλικ έξω κλείνει το overlay, και το event συνεχίζει κανονικά (plan, Q-P3).
  // Εξαιρούνται το burger (το χειρίζεται το toggle) και τα overlays του Material
  // (π.χ. το μενού χρήστη, που ανοίγει από το sidebar).
  protected onDocumentPointerDown(event: Event): void {
    if (!this.sidebarOverlay()) return;
    const target = event.target;
    if (!(target instanceof Node)) return;
    if (this.sidebarWrapper().nativeElement.contains(target)) return;
    if (this.overlayContainer.getContainerElement().contains(target)) return;
    if (target instanceof Element && target.closest('[data-testid="sidebar-toggle"]')) return;
    this.sidebarState.closeOverlay();
  }

  // Το Escape κλείνει το overlay (spec, Q2), εκτός αν το έχει ήδη χειριστεί ανοιχτό μενού,
  // select ή dialog (κάνουν preventDefault) ή αν ήρθε από μέσα τους.
  protected onEscape(event: Event): void {
    if (!this.sidebarOverlay() || event.defaultPrevented) return;
    const target = event.target;
    if (target instanceof Node && this.overlayContainer.getContainerElement().contains(target)) {
      return;
    }
    this.sidebarState.closeOverlay();
  }
}
