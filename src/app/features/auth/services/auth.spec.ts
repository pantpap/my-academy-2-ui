import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  TestRequest,
} from '@angular/common/http/testing';
import { Router } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';

import { Auth } from './auth';
import { Session } from '../../../core/services/session/session';
import { httpInterceptor } from '../../../core/interceptros/http-interceptor';
import { NotificationService } from '../../../core/services/notification/notification.service';

describe('Auth', () => {
  let service: Auth;
  let router: { navigate: ReturnType<typeof vi.fn> };
  let notification: { error: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    router = { navigate: vi.fn().mockResolvedValue(true) };
    notification = { error: vi.fn() };
    TestBed.configureTestingModule({
      imports: [
        TranslocoTestingModule.forRoot({
          langs: { en: { errors: { LOGOUT_FAILED: 'Logout failed' } } },
          preloadLangs: true,
          translocoConfig: { availableLangs: ['en'], defaultLang: 'en' },
        }),
      ],
      providers: [
        // Με τον πραγματικό interceptor, ώστε να φαίνεται ότι αφήνει το 401 του logout εδώ.
        provideHttpClient(withInterceptors([httpInterceptor])),
        provideHttpClientTesting(),
        { provide: Router, useValue: router },
        { provide: NotificationService, useValue: notification },
      ],
    });
    service = TestBed.inject(Auth);
  });

  afterEach(() => {
    localStorage.removeItem('CS_ACADEMY_TOKEN');
    localStorage.removeItem('CS_ACADEMY_ORGANIZATION');
    localStorage.removeItem('CS_ACADEMY_THEME');
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  // SPEC-logout.md, SPEC-token-revocation.md
  describe('logout()', () => {
    let controller: HttpTestingController;

    beforeEach(() => {
      localStorage.setItem('CS_ACADEMY_TOKEN', JSON.stringify('t'));
      localStorage.setItem('CS_ACADEMY_THEME', JSON.stringify('dark'));
      TestBed.inject(Session).setOrganization({ id: 7 } as never);
      controller = TestBed.inject(HttpTestingController);
    });

    afterEach(() => controller.verify());

    const request = () => controller.expectOne((req) => req.url.endsWith('/auth/logout'));

    function expectLoggedIn() {
      expect(localStorage.getItem('CS_ACADEMY_TOKEN')).toBe(JSON.stringify('t'));
      expect(TestBed.inject(Session).organization()).toEqual({ id: 7 });
      expect(router.navigate).not.toHaveBeenCalled();
    }

    function expectLoggedOut() {
      expect(localStorage.getItem('CS_ACADEMY_TOKEN')).toBeNull();
      expect(localStorage.getItem('CS_ACADEMY_ORGANIZATION')).toBeNull();
      expect(TestBed.inject(Session).organization()).toBeNull();
      expect(localStorage.getItem('CS_ACADEMY_THEME')).toBe(JSON.stringify('dark'));
      expect(router.navigate).toHaveBeenCalledExactlyOnceWith(['/login']);
      expect(notification.error).not.toHaveBeenCalled();
    }

    it('revokes the token with the API, and only then logs out', () => {
      service.logout();

      const req = request();
      expect(req.request.method).toBe('POST');
      expect(req.request.headers.get('Authorization')).toBe('Bearer t');
      expectLoggedIn();

      req.flush(null, { status: 204, statusText: 'No Content' });
      expectLoggedOut();
    });

    it('logs out without a message when the token was already invalid', () => {
      service.logout();

      request().flush({ message: 'TOKEN_REVOKED' }, { status: 401, statusText: 'Unauthorized' });

      expectLoggedOut();
    });

    it.each([
      ['a server error', (req: TestRequest) => req.flush(null, { status: 500, statusText: 'Error' })],
      ['no network', (req: TestRequest) => req.error(new ProgressEvent('error'))],
    ])('on %s shows a message, stays logged in and can be tried again', (_, fail) => {
      service.logout();
      fail(request());

      expect(notification.error).toHaveBeenCalledExactlyOnceWith('Logout failed');
      expectLoggedIn();

      notification.error.mockClear();
      service.logout();
      request().flush(null, { status: 204, statusText: 'No Content' });
      expectLoggedOut();
    });
  });
});
