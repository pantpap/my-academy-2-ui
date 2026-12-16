import { inject, Injectable } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { TranslocoService } from '@jsverse/transloco';
import { Credentials } from '../../../common/interfaces/credencials';
import { AUTH_LOGIN, AUTH_LOGOUT } from '../../../common/constants/endpoints';
import { SignInResponse } from '../../../common/interfaces/signInResponse';
import { Observable } from 'rxjs';
import { Http } from '../../../core/services/http/http';
import { NotificationService } from '../../../core/services/notification/notification.service';
import { Session } from '../../../core/services/session/session';

@Injectable({
  providedIn: 'root',
})
export class Auth {
  private readonly httpService = inject(Http);
  private readonly router = inject(Router);
  private readonly session = inject(Session);
  private readonly notification = inject(NotificationService);
  private readonly transloco = inject(TranslocoService);

  login(data: Credentials): Observable<SignInResponse> {
    return this.httpService.post<Credentials>(AUTH_LOGIN, data);
  }

  // Ακυρώνει το token στον server και μετά αποσυνδέει αυτόν τον browser
  // (SPEC-token-revocation.md). Με 401 το token ήταν ήδη άκυρο. Σε κάθε άλλη αποτυχία το
  // token ισχύει ακόμα, οπότε ο χρήστης μένει συνδεδεμένος και ξαναδοκιμάζει.
  logout(): void {
    this.httpService.post(AUTH_LOGOUT).subscribe({
      next: () => this.leave(),
      error: (error: unknown) => {
        if (error instanceof HttpErrorResponse && error.status === 401) {
          this.leave();
        } else {
          this.notification.error(this.transloco.translate('errors.LOGOUT_FAILED'));
        }
      },
    });
  }

  private leave(): void {
    this.session.clear();
    this.router.navigate(['/login']);
  }
}
