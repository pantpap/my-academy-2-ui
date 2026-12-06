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

  it('getOwingAthletes() sends the page and the page size', () => {
    const page = {
      data: [],
      meta: { page: 2, take: 20, itemCount: 0, pageCount: 0, hasPreviousPage: true, hasNextPage: false },
    };
    let received: unknown;
    service.getOwingAthletes({ page: 2, take: 20 }).subscribe((value) => (received = value));

    const req = controller.expectOne((r) => r.url === `${url}/owing-athletes`);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.keys().sort()).toEqual(['page', 'take']);
    expect(req.request.params.get('page')).toBe('2');
    expect(req.request.params.get('take')).toBe('20');
    req.flush(page);
    expect(received).toEqual(page);
  });

  it('getOwingAthletes() sends active=false, which a falsy value would otherwise drop', () => {
    service.getOwingAthletes({ page: 1, take: 10, active: false }).subscribe();

    const req = controller.expectOne((r) => r.url === `${url}/owing-athletes`);
    expect(req.request.params.get('active')).toBe('false');
    req.flush({ data: [], meta: {} });
  });
});
