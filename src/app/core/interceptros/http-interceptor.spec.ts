import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { MatDialog } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';

import { httpInterceptor } from './http-interceptor';
import { NotificationService } from '../services/notification/notification.service';
import { Session } from '../services/session/session';

const TOKEN_KEY = 'CS_ACADEMY_TOKEN';
const ORGANIZATION_KEY = 'CS_ACADEMY_ORGANIZATION';

const en = {
  errors: {
    ORGANIZATION_INACTIVE: 'Your organization is inactive',
    SESSION_ENDED: 'Your session is no longer valid',
  },
};

describe('httpInterceptor', () => {
  let http: HttpClient;
  let controller: HttpTestingController;
  let notification: { error: ReturnType<typeof vi.fn>; success: ReturnType<typeof vi.fn> };
  let router: { navigate: ReturnType<typeof vi.fn> };
  let dialog: { closeAll: ReturnType<typeof vi.fn> };
  let finishNavigation: () => void;

  beforeEach(() => {
    localStorage.setItem(TOKEN_KEY, JSON.stringify('the-token'));
    localStorage.setItem(ORGANIZATION_KEY, JSON.stringify({ id: 7 }));
    notification = { error: vi.fn(), success: vi.fn() };
    router = {
      navigate: vi.fn(
        () => new Promise<boolean>((resolve) => (finishNavigation = () => resolve(true))),
      ),
    };
    dialog = { closeAll: vi.fn() };
    TestBed.configureTestingModule({
      imports: [
        TranslocoTestingModule.forRoot({
          langs: { en },
          preloadLangs: true,
          translocoConfig: { availableLangs: ['en'], defaultLang: 'en' },
        }),
      ],
      providers: [
        provideHttpClient(withInterceptors([httpInterceptor])),
        provideHttpClientTesting(),
        { provide: NotificationService, useValue: notification },
        { provide: Router, useValue: router },
        { provide: MatDialog, useValue: dialog },
      ],
    });
    http = TestBed.inject(HttpClient);
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    controller.verify();
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(ORGANIZATION_KEY);
  });

  function reject(url: string, message: string, status = 401) {
    controller.expectOne(url).flush({ message }, { status, statusText: 'Error' });
  }

  async function navigationEnds() {
    finishNavigation();
    await Promise.resolve();
  }

  it('adds the bearer token', () => {
    http.get('/api/x').subscribe();

    const req = controller.expectOne('/api/x');
    expect(req.request.headers.get('Authorization')).toBe('Bearer the-token');
    req.flush({});
  });

  // SPEC-token-revocation.md
  describe('on 401', () => {
    it.each([
      ['a revoked token', 'TOKEN_REVOKED', 'Your session is no longer valid'],
      ['an expired token', 'Unauthorized', 'Your session is no longer valid'],
      ['an inactive organization', 'ORGANIZATION_INACTIVE', 'Your organization is inactive'],
    ])('for %s ends the session and shows the message at the login', async (_, code, message) => {
      const errors: unknown[] = [];
      http.get('/api/x').subscribe({ error: (e) => errors.push(e) });

      reject('/api/x', code);

      expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
      expect(TestBed.inject(Session).organization()).toBeNull();
      expect(dialog.closeAll).toHaveBeenCalledOnce();
      expect(router.navigate).toHaveBeenCalledExactlyOnceWith(['/login']);
      expect(errors).toHaveLength(1);
      // Μετά τη μετάβαση, ώστε να μην το καλύψει το γενικό σφάλμα της οθόνης.
      expect(notification.error).not.toHaveBeenCalled();
      await navigationEnds();
      expect(notification.error).toHaveBeenCalledExactlyOnceWith(message);
    });

    it('ends the session once for many requests', async () => {
      http.get('/api/x').subscribe({ error: () => undefined });
      http.get('/api/y').subscribe({ error: () => undefined });

      reject('/api/x', 'TOKEN_REVOKED');
      reject('/api/y', 'TOKEN_REVOKED');
      await navigationEnds();

      expect(router.navigate).toHaveBeenCalledOnce();
      expect(notification.error).toHaveBeenCalledOnce();
    });

    it('ignores a late answer for an older token', () => {
      http.get('/api/x').subscribe({ error: () => undefined });
      localStorage.setItem(TOKEN_KEY, JSON.stringify('a-newer-token'));

      reject('/api/x', 'TOKEN_REVOKED');

      expect(localStorage.getItem(TOKEN_KEY)).toBe(JSON.stringify('a-newer-token'));
      expect(router.navigate).not.toHaveBeenCalled();
    });

    it('ends the session, once, when another tab has logged out', async () => {
      TestBed.inject(Session);
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(ORGANIZATION_KEY);
      http.get('/api/x').subscribe({ error: () => undefined });
      http.get('/api/y').subscribe({ error: () => undefined });

      reject('/api/x', 'Unauthorized');
      reject('/api/y', 'Unauthorized');
      await navigationEnds();

      expect(router.navigate).toHaveBeenCalledExactlyOnceWith(['/login']);
      expect(notification.error).toHaveBeenCalledExactlyOnceWith('Your session is no longer valid');
    });

    it('from the login only shows the backend message', () => {
      http.post('/api/auth/login', {}).subscribe({ error: () => undefined });

      reject('/api/auth/login', 'Invalid credentials');

      expect(notification.error).toHaveBeenCalledExactlyOnceWith('Invalid credentials');
      expect(router.navigate).not.toHaveBeenCalled();
      expect(localStorage.getItem(TOKEN_KEY)).not.toBeNull();
    });

    it('from the logout does nothing: Auth.logout() handles it', () => {
      const errors: unknown[] = [];
      http.post('/api/auth/logout', null).subscribe({ error: (e) => errors.push(e) });

      reject('/api/auth/logout', 'TOKEN_REVOKED');

      expect(errors).toHaveLength(1);
      expect(notification.error).not.toHaveBeenCalled();
      expect(router.navigate).not.toHaveBeenCalled();
      expect(localStorage.getItem(TOKEN_KEY)).not.toBeNull();
    });
  });

  it('leaves other errors to the caller', () => {
    http.get('/api/x').subscribe({ error: () => undefined });

    reject('/api/x', 'nope', 403);

    expect(notification.error).not.toHaveBeenCalled();
    expect(router.navigate).not.toHaveBeenCalled();
  });
});
