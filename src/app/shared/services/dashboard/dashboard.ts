import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { Http } from '../../../core/services/http/http';
import { DASHBOARD_API } from '../../../common/constants/endpoints';
import { DashboardSummary } from '../../../common/interfaces/dashboard';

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
}
