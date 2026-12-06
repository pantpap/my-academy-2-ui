import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { Http } from '../../../core/services/http/http';
import { DASHBOARD_API } from '../../../common/constants/endpoints';
import {
  DashboardSummary,
  OwingAthletesPage,
  OwingAthletesQuery,
} from '../../../common/interfaces/dashboard';

// Το dashboard του οργανισμού (SPEC-organization-dashboard.md). Ο οργανισμός
// προκύπτει από το token, οπότε δεν στέλνεται organizationId.
@Injectable({
  providedIn: 'root',
})
export class DashboardApi {
  private readonly httpService = inject(Http);

  getSummary(): Observable<DashboardSummary> {
    return this.httpService.get<DashboardSummary>(`${DASHBOARD_API}/summary`);
  }

  getOwingAthletes(query: OwingAthletesQuery): Observable<OwingAthletesPage> {
    const { active, ...rest } = query;
    const params = Object.fromEntries(
      Object.entries(rest).filter(([, value]) => value !== undefined),
    ) as Record<string, string | number>;
    // Το Http.get πετάει τις falsy τιμές, οπότε το false στέλνεται ως string.
    if (active !== undefined) {
      params['active'] = String(active);
    }
    return this.httpService.get<OwingAthletesPage>(`${DASHBOARD_API}/owing-athletes`, params);
  }
}
