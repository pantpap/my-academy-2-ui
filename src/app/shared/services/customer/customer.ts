import { computed, inject, Injectable } from '@angular/core';
import { Http } from '../../../core/services/http/http';
import { ATHLETES_API } from '../../../common/constants/endpoints';
import {
  Customer as CustomerModel,
  CustomerFilters,
  CustomersPagedResponse,
} from '../../../common/interfaces/customer';
import { Session } from '../../../core/services/session/session';
import { AthleteGender } from '../../../common/utils/athlete-gender';

// Μία γραμμή περιόδου αθλήματος στο payload. Χωρίς `id`: νέα περίοδος. Με
// `id`: ενημέρωση υπάρχουσας. Το `startDate` λείπει μόνο στο create, όπου
// προεπιλέγεται στο BE στην ημερομηνία εγγραφής όταν δεν δίνεται.
export interface CustomerEnrollmentPayload {
  id?: number;
  sportId: number;
  startDate?: string;
  endDate?: string | null;
}

export interface CustomerPayload {
  firstName: string;
  lastName: string;
  birthDate: string;
  gender: AthleteGender;
  phone: string;
  street: string;
  city: string;
  postalCode: string;
  country: string;
  // Μόνο στο create — στο update δεν στέλνεται καθόλου, γιατί το BE δεν το
  // δέχεται (η ημερομηνία εγγραφής δεν αλλάζει μετά τη δημιουργία).
  registrationDate?: string;
  active: boolean;
  enrollments: CustomerEnrollmentPayload[];
}

@Injectable({
  providedIn: 'root',
})
export class Customer {
  private readonly httpService = inject(Http);

  private readonly session = inject(Session);

  // Από το κεντρικό Session: μετά από logout/login χωρίς reload στέλνεται ο νέος
  // οργανισμός (SPEC-logout.md). Χρησιμοποιείται μόνο όσο υπάρχει συνδεδεμένος χρήστης.
  private readonly organizationId = computed(() => this.session.organization()!.id);

  // Στέλνει μόνο τα ενεργά φίλτρα. Το `active` πάει ως 'true'/'false', γιατί το
  // Http.get πετά τις falsy τιμές (και το false).
  getCustomers(page: number, take: number, filters: CustomerFilters = {}) {
    const params: Record<string, string | number> = {
      organizationId: this.organizationId(),
      page,
      take,
    };
    for (const [key, value] of Object.entries(filters) as [string, string | boolean | undefined][]) {
      if (value === undefined || value === '') continue;
      params[key] = typeof value === 'boolean' ? String(value) : value;
    }
    return this.httpService.get<CustomersPagedResponse>(ATHLETES_API, params);
  }

  getCustomer(id: number) {
    return this.httpService.get<CustomerModel>(`${ATHLETES_API}/${id}`);
  }

  createCustomer(payload: CustomerPayload) {
    return this.httpService.post<CustomerPayload & { organizationId: number }>(ATHLETES_API, {
      ...payload,
      organizationId: this.organizationId(),
    });
  }

  updateCustomer(id: number, payload: CustomerPayload) {
    return this.httpService.put<CustomerPayload & { organizationId: number }>(
      `${ATHLETES_API}/${id}`,
      {
        ...payload,
        organizationId: this.organizationId(),
      },
    );
  }
}
