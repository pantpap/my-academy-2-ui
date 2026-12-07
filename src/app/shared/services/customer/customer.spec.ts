import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { Customer } from './customer';
import { Session } from '../../../core/services/session/session';

describe('Customer', () => {
  let service: Customer;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    localStorage.setItem('CS_ACADEMY_ORGANIZATION', JSON.stringify({ id: 7 }));

    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(Customer);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.removeItem('CS_ACADEMY_ORGANIZATION');
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  // SPEC-logout.md: μετά από logout/login χωρίς reload στέλνεται ο νέος οργανισμός.
  it('uses the current organization from Session, not the one at creation', () => {
    TestBed.inject(Session).setOrganization({ id: 9 } as never);

    service.getCustomers(1, 10).subscribe();

    const req = httpMock.expectOne((r) => r.url.endsWith('/athletes'));
    expect(req.request.params.get('organizationId')).toBe('9');
    req.flush({});
  });

  // SPEC-customer-list-filters.md: μόνο τα ενεργά φίλτρα, active ως 'true'/'false'.
  it('sends only the active filters, with active as a string', () => {
    service
      .getCustomers(2, 25, { name: 'Μαρία', gender: 'Θήλυ', active: false, phone: '', paymentStatus: 'unpaid' })
      .subscribe();

    const req = httpMock.expectOne((r) => r.url.endsWith('/athletes'));
    const params = req.request.params;
    expect(params.keys().sort()).toEqual(['active', 'gender', 'name', 'organizationId', 'page', 'paymentStatus', 'take']);
    expect(params.get('active')).toBe('false');
    expect(params.get('gender')).toBe('Θήλυ');
    expect(params.get('page')).toBe('2');
    req.flush({});
  });

  it('sends no filter params when there are none', () => {
    service.getCustomers(1, 10).subscribe();

    const req = httpMock.expectOne((r) => r.url.endsWith('/athletes'));
    expect(req.request.params.keys().sort()).toEqual(['organizationId', 'page', 'take']);
    req.flush({});
  });
});
