import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { DashboardApi } from './dashboard';
import { environment } from '../../../core/config/environment';

describe('DashboardApi', () => {
  let service: DashboardApi;
  let controller: HttpTestingController;
  const url = `${environment.apiUrl}/dashboard`;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(DashboardApi);
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => controller.verify());

  it('getSummary() loads the summary of the logged-in organization', () => {
    const summary = {
      totalAthletes: 60,
      activeAthletes: 52,
      inactiveAthletes: 8,
      owingAthletes: 17,
      unpaidMonthsOptions: [1, 2],
    };
    let received: unknown;
    service.getSummary().subscribe((value) => (received = value));

    const req = controller.expectOne(`${url}/summary`);
    expect(req.request.method).toBe('GET');
    req.flush(summary);
    expect(received).toEqual(summary);
  });
});
