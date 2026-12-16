import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { AUTH_TOKEN } from '../../common/constants/local-storage-constants';
import { AUTH_LOGIN, AUTH_LOGOUT } from '../../common/constants/endpoints';
import { inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { TranslocoService } from '@jsverse/transloco';
import { catchError, throwError } from 'rxjs';
import { LocalStorage } from '../services/localStorage/local-storage';
import { NotificationService } from '../services/notification/notification.service';
import { Session } from '../services/session/session';

export const httpInterceptor: HttpInterceptorFn = (req, next) => {
  const localStorageService = inject(LocalStorage);
  const notification = inject(NotificationService);
  const transloco = inject(TranslocoService);
  const session = inject(Session);
  const dialog = inject(MatDialog);
  const router = inject(Router);
  const token = localStorageService.getItem(AUTH_TOKEN);
  if(token){
    req = req.clone({
      setHeaders: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      }
    })
  }

  // Η σύνδεση δεν ισχύει πια: μετάβαση στο login με μήνυμα (SPEC-token-revocation.md).
  // Το μήνυμα βγαίνει μετά τη μετάβαση, αλλιώς το καλύπτει το γενικό σφάλμα της οθόνης.
  const endSession = (message: string | undefined) => {
    session.clear();
    dialog.closeAll();
    const key = message === 'ORGANIZATION_INACTIVE' ? message : 'SESSION_ENDED';
    void router
      .navigate(['/login'])
      .then(() => notification.error(transloco.translate(`errors.${key}`)));
  };

  // Μόνο αν το token του request είναι ακόμα το τρέχον: μια καθυστερημένη απάντηση δεν
  // αποσυνδέει κάποιον που ξανασυνδέθηκε, και πολλά 401 μαζί μετράνε μία φορά. Χωρίς token
  // (logout σε άλλη καρτέλα) το ίδιο ελέγχεται από τον οργανισμό που θυμάται η καρτέλα.
  const isCurrentSession = () =>
    token === localStorageService.getItem(AUTH_TOKEN) && !!(token || session.organization());

  return next(req).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        if (req.url.endsWith(AUTH_LOGIN)) {
          notification.error(error.error?.message ?? error.message);
        } else if (!req.url.endsWith(AUTH_LOGOUT) && isCurrentSession()) {
          endSession(error.error?.message);
        }
      }
      return throwError(() => error);
    }),
  );
};
