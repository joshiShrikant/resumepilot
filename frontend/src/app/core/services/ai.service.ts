import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { AiProviderStatus, ApiResponse, JobAnalysis } from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class AiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api/v1/ai';

  analyzeJob(jobId: number): Observable<JobAnalysis> {
    return this.http
      .post<ApiResponse<JobAnalysis>>(`${this.baseUrl}/analyze-job/${jobId}`, {})
      .pipe(map((res) => res.data));
  }

  matchResume(jobId: number, masterVersionId?: number): Observable<JobAnalysis> {
    let params = new HttpParams();
    if (masterVersionId != null) {
      params = params.set('masterVersionId', masterVersionId);
    }
    return this.http
      .post<ApiResponse<JobAnalysis>>(`${this.baseUrl}/match-resume/${jobId}`, {}, { params })
      .pipe(map((res) => res.data));
  }

  getLatestAnalysis(jobId: number): Observable<JobAnalysis> {
    return this.http
      .get<ApiResponse<JobAnalysis>>(`${this.baseUrl}/analysis/${jobId}`)
      .pipe(map((res) => res.data));
  }

  getStatus(): Observable<AiProviderStatus> {
    return this.http
      .get<ApiResponse<AiProviderStatus>>(`${this.baseUrl}/status`)
      .pipe(map((res) => res.data));
  }
}

