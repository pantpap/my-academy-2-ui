import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, of } from 'rxjs';
import { MatToolbar } from '@angular/material/toolbar';
import { MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatTooltip } from '@angular/material/tooltip';
import { MatMenu, MatMenuItem, MatMenuTrigger } from '@angular/material/menu';
import { MatChip, MatChipSet } from '@angular/material/chips';
import { TranslocoDirective } from '@jsverse/transloco';
import { ThemeService } from '../../../core/services/theme/theme.service';
import { LanguageService, Language } from '../../../core/services/language/language.service';
import { SidebarState } from '../../../core/services/sidebar/sidebar-state';
import { currentRole } from '../../../core/guards/current-role';
import { Subscriptions } from '../../services/subscription/subscription';

interface SubscriptionChip {
  kind: 'expiring' | 'expired';
  key: string;
  days?: number;
}

@Component({
  selector: 'app-header',
  imports: [
    MatToolbar,
    MatIconButton,
    MatIcon,
    MatTooltip,
    MatMenu,
    MatMenuItem,
    MatMenuTrigger,
    MatChipSet,
    MatChip,
    TranslocoDirective,
  ],
  templateUrl: './header.html',
  styleUrl: './header.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Header {
  private readonly themeService = inject(ThemeService);
  private readonly languageService = inject(LanguageService);
  private readonly sidebarState = inject(SidebarState);
  private readonly subscriptions = inject(Subscriptions);

  protected readonly isDark = this.themeService.isDark;
  protected readonly language = this.languageService.language;
  protected readonly sidebarCollapsed = this.sidebarState.collapsed;

  // Συνδρομή του οργανισμού, μία φορά όταν ανοίγει το layout (SPEC-organization-dashboard.md,
  // επιλογή 7). Ο admin δεν τη φορτώνει. Αποτυχία: κανένα chip και κανένα toast (επιλογή 5).
  private readonly ownSubscription = toSignal(
    currentRole() === 'organization'
      ? this.subscriptions.getOwn().pipe(catchError(() => of(null)))
      : of(null),
    { initialValue: null },
  );

  protected readonly subscriptionChip = computed<SubscriptionChip | null>(() => {
    const own = this.ownSubscription();
    if (own?.status === 'expiring' && own.daysLeft !== null) {
      if (own.daysLeft > 1) {
        return { kind: 'expiring', key: 'header.subscription.expiresInDays', days: own.daysLeft };
      }
      return {
        kind: 'expiring',
        key:
          own.daysLeft === 1
            ? 'header.subscription.expiresInOneDay'
            : 'header.subscription.expiresToday',
      };
    }
    // Ληγμένη μόνο για όποιον πλήρωσε κάποτε· ποτέ για οργανισμό χωρίς πληρωμή.
    if (own?.status === 'unpaid' && own.expiresAt !== null) {
      return { kind: 'expired', key: 'header.subscription.expired' };
    }
    return null;
  });

  // Burger: ανοίγει/κλείνει το sidebar (SPEC-sidebar-collapse.md).
  protected toggleSidebar(): void {
    this.sidebarState.toggle();
  }

  protected toggleTheme(): void {
    this.themeService.toggle();
  }

  protected setLanguage(lang: Language): void {
    this.languageService.set(lang);
  }
}
