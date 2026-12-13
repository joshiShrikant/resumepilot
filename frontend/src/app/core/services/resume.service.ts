import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams, HttpResponse } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import {
  ApiResponse,
  DocumentExportRecord,
  GeneratedResume,
  GeneratedResumeSummary,
  GenerateResumeRequest,
  PageResponse,
  RegenerateSectionRequest,
  RegenerateSectionResponse,
  ResumeEvaluationResult,
  TranslateDocumentRequest,
  UpdateResumeRequest,
} from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class ResumeService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api/v1/resumes';

  generate(payload: GenerateResumeRequest): Observable<GeneratedResume> {
    return this.http
      .post<ApiResponse<GeneratedResume>>(`${this.baseUrl}/generate`, payload)
      .pipe(map((res) => res.data));
  }

  list(query = '', status = '', page = 0, size = 10): Observable<PageResponse<GeneratedResumeSummary>> {
    let params = new HttpParams().set('page', page).set('size', size);
    if (query.trim()) params = params.set('query', query.trim());
    if (status.trim()) params = params.set('status', status.trim());
    return this.http
      .get<ApiResponse<PageResponse<GeneratedResumeSummary>>>(this.baseUrl, { params })
      .pipe(map((res) => res.data));
  }

  getById(id: number, versionId?: number): Observable<GeneratedResume> {
    let params = new HttpParams();
    if (versionId != null) params = params.set('versionId', versionId);
    return this.http
      .get<ApiResponse<GeneratedResume>>(`${this.baseUrl}/${id}`, { params })
      .pipe(map((res) => res.data));
  }

  update(id: number, payload: UpdateResumeRequest): Observable<GeneratedResume> {
    return this.http
      .put<ApiResponse<GeneratedResume>>(`${this.baseUrl}/${id}`, payload)
      .pipe(map((res) => res.data));
  }

  regenerateSection(
    id: number,
    payload: RegenerateSectionRequest
  ): Observable<RegenerateSectionResponse> {
    return this.http
      .post<ApiResponse<RegenerateSectionResponse>>(`${this.baseUrl}/${id}/regenerate-section`, payload)
      .pipe(map((res) => res.data));
  }

  evaluate(id: number): Observable<ResumeEvaluationResult> {
    return this.http
      .post<ApiResponse<ResumeEvaluationResult>>(`${this.baseUrl}/${id}/evaluate`, {})
      .pipe(map((res) => res.data));
  }

  translate(id: number, payload: TranslateDocumentRequest): Observable<GeneratedResume> {
    return this.http
      .post<ApiResponse<GeneratedResume>>(`${this.baseUrl}/${id}/translate`, payload)
      .pipe(map((res) => res.data));
  }

  duplicate(id: number): Observable<GeneratedResume> {
    return this.http
      .post<ApiResponse<GeneratedResume>>(`${this.baseUrl}/${id}/duplicate`, {})
      .pipe(map((res) => res.data));
  }

  delete(id: number): Observable<void> {
    return this.http.delete<ApiResponse<void>>(`${this.baseUrl}/${id}`).pipe(map(() => undefined));
  }

  exportFile(
    id: number,
    format: 'docx' | 'pdf',
    versionId?: number
  ): Observable<HttpResponse<Blob>> {
    let params = new HttpParams();
    if (versionId != null) params = params.set('versionId', versionId);
    return this.http.post(`${this.baseUrl}/${id}/export/${format}`, {}, {
      params,
      observe: 'response',
      responseType: 'blob',
    });
  }

  listExports(id: number): Observable<DocumentExportRecord[]> {
    return this.http
      .get<ApiResponse<DocumentExportRecord[]>>(`${this.baseUrl}/${id}/exports`)
      .pipe(map((res) => res.data));
  }
}

