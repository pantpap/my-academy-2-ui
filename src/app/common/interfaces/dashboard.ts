import { BaseResponse } from './base-response';

// GET /dashboard/summary (SPEC-organization-dashboard.md).
export interface DashboardSummary {
  totalAthletes: number;
  activeAthletes: number;
  inactiveAthletes: number;
  owingAthletes: number;
  // Οι διαφορετικοί αριθμοί απλήρωτων μηνών, για το φίλτρο του πίνακα.
  unpaidMonthsOptions: number[];
}

export interface OwedSport {
  id: number;
  name: string;
}

// Μία γραμμή του GET /dashboard/owing-athletes.
export interface OwingAthlete {
  athleteId: number;
  firstName: string;
  lastName: string;
  phone: string | null;
  active: boolean;
  unpaidMonths: number;
  // Μόνο τα αθλήματα που οφείλει.
  owedSports: OwedSport[];
  // Η σεζόν με την οποία ανοίγει το dialog πληρωμής.
  paymentSeasonStartYear: number | null;
}

export type OwingAthletesPage = BaseResponse<OwingAthlete>;

export interface OwingAthletesQuery {
  page: number;
  take: number;
  name?: string;
  sport?: string;
  phone?: string;
  unpaidMonths?: number;
  active?: boolean;
}
