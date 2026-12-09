import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams, HttpResponse } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import {
  ApiResponse,
  AutoApplyApplication,
  AutoApplyListResponse,
  AutoApplyProfile,
  PrepareAutoApplyRequest,
  ScrapedJobPreview,
  ScreeningQuestionAnswer,
} from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class AutoApplyService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api/v1/auto-apply';

  getProfile(): Observable<AutoApplyProfile> {
    return this.http
      .get<ApiResponse<AutoApplyProfile>>(`${this.baseUrl}/profile`)
      .pipe(map((res) => res.data));
  }

  updateProfile(payload: AutoApplyProfile): Observable<AutoApplyProfile> {
    return this.http
      .put<ApiResponse<AutoApplyProfile>>(`${this.baseUrl}/profile`, payload)
      .pipe(map((res) => res.data));
  }

  inspectUrl(url: string): Observable<ScrapedJobPreview> {
    return this.http
      .post<ApiResponse<ScrapedJobPreview>>(`${this.baseUrl}/inspect-url`, { url })
      .pipe(map((res) => res.data));
  }

  prepare(payload: PrepareAutoApplyRequest): Observable<AutoApplyApplication> {
    return this.http
      .post<ApiResponse<AutoApplyApplication>>(`${this.baseUrl}/prepare`, payload)
      .pipe(map((res) => res.data));
  }

  list(query = '', status = '', page = 0, size = 10): Observable<AutoApplyListResponse> {
    let params = new HttpParams().set('page', page).set('size', size);
    if (query.trim()) params = params.set('query', query.trim());
    if (status.trim()) params = params.set('status', status.trim());
    return this.http
      .get<ApiResponse<AutoApplyListResponse>>(this.baseUrl, { params })
      .pipe(map((res) => res.data));
  }

  getById(id: number): Observable<AutoApplyApplication> {
    return this.http
      .get<ApiResponse<AutoApplyApplication>>(`${this.baseUrl}/${id}`)
      .pipe(map((res) => res.data));
  }

  answerQuestions(
    id: number,
    questions: string[],
    updatedAnswers?: ScreeningQuestionAnswer[]
  ): Observable<AutoApplyApplication> {
    return this.http
      .post<ApiResponse<AutoApplyApplication>>(`${this.baseUrl}/${id}/answer-questions`, {
        questions,
        updatedAnswers,
      })
      .pipe(map((res) => res.data));
  }

  updateStatus(
    id: number,
    status: string,
    extra?: { fieldsDetectedCount?: number; fieldsFilledCount?: number; notes?: string; applyUrl?: string }
  ): Observable<AutoApplyApplication> {
    return this.http
      .patch<ApiResponse<AutoApplyApplication>>(`${this.baseUrl}/${id}/status`, {
        status,
        ...extra,
      })
      .pipe(map((res) => res.data));
  }

  delete(id: number): Observable<void> {
    return this.http.delete<ApiResponse<void>>(`${this.baseUrl}/${id}`).pipe(map(() => undefined));
  }

  downloadExtensionZip(): Observable<HttpResponse<Blob>> {
    return this.http.get(`${this.baseUrl}/extension/download`, {
      observe: 'response',
      responseType: 'blob',
    });
  }
}
