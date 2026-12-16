import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { form, required, email, FormField, FormRoot, ValidationError } from '@angular/forms/signals';
import { MatCard, MatCardContent } from '@angular/material/card';
import { MatFormField, MatLabel, MatError, MatPrefix, MatSuffix } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { HttpErrorResponse } from '@angular/common/http';
import { Auth } from '../services/auth';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AUTH_TOKEN } from '../../../common/constants/local-storage-constants';
import { LocalStorage } from '../../../core/services/localStorage/local-storage';
import { Session } from '../../../core/services/session/session';
import { Router } from '@angular/router';
import { NotificationService } from '../../../core/services/notification/notification.service';

interface LoginModel {
  email: string;
  password: string;
}

@Component({
  selector: 'app-login',
  imports: [
    FormField,
    FormRoot,
    MatCard,
    MatCardContent,
    MatFormField,
    MatLabel,
    MatError,
    MatPrefix,
    MatSuffix,
    MatInput,
    MatButton,
    MatIconButton,
    MatIcon,
    TranslocoDirective,
  ],
  templateUrl: './login.html',
  styleUrl: './login.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Login {
  protected readonly model = signal<LoginModel>({ email: '', password: '' });

  private readonly destroyRef = inject(DestroyRef);
  private readonly authService = inject(Auth);
  private readonly localStorageService = inject(LocalStorage);
  private readonly session = inject(Session);
  private readonly router = inject(Router);
  private readonly notification = inject(NotificationService);
  private readonly transloco = inject(TranslocoService);

  protected readonly loginForm = form(
    this.model,
    (login) => {
      required(login.email);
      email(login.email);
      required(login.password);
    },
    {
      submission: {
        action: async (field) => {
          this.signIn(field().value());
          return undefined;
        },
      },
    },
  );

  protected readonly passwordVisible = signal(false);

  protected signIn(credentials: LoginModel): void {
    this.authService
      .login(credentials)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.localStorageService.setItem(AUTH_TOKEN, res.accessToken);
          this.session.setOrganization(res.organization);
          this.router.navigate(['/app']);
        },
        // Ανενεργός οργανισμός (SPEC-organizations-admin.md). Τα λάθος στοιχεία (401)
        // τα δείχνει ο interceptor.
        error: (error: unknown) => {
          if (
            error instanceof HttpErrorResponse &&
            error.status === 403 &&
            error.error?.message === 'ORGANIZATION_INACTIVE'
          ) {
            this.notification.error(this.transloco.translate('errors.ORGANIZATION_INACTIVE'));
          }
          // Όριο προσπαθειών του API, ανά IP.
          if (error instanceof HttpErrorResponse && error.status === 429) {
            this.notification.error(this.transloco.translate('errors.TOO_MANY_LOGIN_ATTEMPTS'));
          }
        },
      });
  }

  protected togglePasswordVisibility(): void {
    this.passwordVisible.update((visible) => !visible);
  }

  protected hasError(errors: readonly ValidationError.WithFieldTree[], kind: string): boolean {
    return errors.some((e) => e.kind === kind);
  }
}

