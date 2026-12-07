import { BaseResponse } from './base-response';
import { AthleteGender } from '../utils/athlete-gender';

export interface EnrollmentPeriod {
  id: number;
  sportId: number;
  sportName: string;
  startDate: string;
  endDate: string | null;
}

export interface Customer {
  id: number;
  firstName: string;
  lastName: string;
  birthDate: string;
  gender: AthleteGender;
  phone: string;
  street?: string | null;
  city?: string | null;
  postalCode?: string | null;
  country?: string | null;
  sportNames: string[];
  sports: { id: number; name: string }[];
  paidUntil: string | null;
  registrationDate: string;
  active: boolean;
  inactiveSince: string | null;
  enrollments: EnrollmentPeriod[];
  // Χρωστάει τουλάχιστον έναν μήνα (ίδιος κανόνας με το dashboard). Μόνο στη λίστα
  // (GET /athletes)· το GET /athletes/:id δεν το δίνει.
  owes?: boolean;
}

export type CustomersPagedResponse = BaseResponse<Customer>;

export type CustomerPaymentStatus = 'paid' | 'unpaid';

// Τα φίλτρα της λίστας πελατών, με τις τιμές του API (SPEC-customer-list-filters.md).
// Ένα πεδίο που λείπει σημαίνει «χωρίς φίλτρο».
export interface CustomerFilters {
  name?: string;
  birthDate?: string; // YYYY-MM-DD
  gender?: AthleteGender;
  phone?: string;
  sport?: string;
  active?: boolean;
  paymentStatus?: CustomerPaymentStatus;
}
