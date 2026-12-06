// GET /dashboard/summary (SPEC-organization-dashboard.md).
export interface DashboardSummary {
  totalAthletes: number;
  activeAthletes: number;
  inactiveAthletes: number;
  owingAthletes: number;
  // Οι διαφορετικοί αριθμοί απλήρωτων μηνών, για το φίλτρο του πίνακα.
  unpaidMonthsOptions: number[];
}
