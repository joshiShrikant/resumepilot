import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { ApiResponse, DashboardSummary, RecentActivityItem } from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class DashboardService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api/v1/dashboard';

  getSummary(): Observable<DashboardSummary> {
    return this.http
      .get<ApiResponse<DashboardSummary>>(`${this.baseUrl}/summary`)
      .pipe(map((res) => res.data));
  }

  getRecentActivity(): Observable<RecentActivityItem[]> {
    return this.http
      .get<ApiResponse<RecentActivityItem[]>>(`${this.baseUrl}/recent-activity`)
      .pipe(map((res) => res.data));
  }
}

