import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams, HttpResponse } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import {
  ApiResponse,
  CoverLetter,
  CoverLetterExportRecord,
  CoverLetterRefinementResult,
  CoverLetterSummary,
  GenerateCoverLetterRequest,
  ImproveCoverLetterRequest,
  PageResponse,
  TranslateDocumentRequest,
  UpdateCoverLetterRequest,
} from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class CoverLetterService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api/v1/cover-letters';

  generate(payload: GenerateCoverLetterRequest): Observable<CoverLetter> {
    return this.http
      .post<ApiResponse<CoverLetter>>(`${this.baseUrl}/generate`, payload)
      .pipe(map((res) => res.data));
  }

  list(
    query = '',
    status = '',
    languageCode = '',
    page = 0,
    size = 10
  ): Observable<PageResponse<CoverLetterSummary>> {
    let params = new HttpParams().set('page', page).set('size', size);
    if (query.trim()) params = params.set('query', query.trim());
    if (status.trim()) params = params.set('status', status.trim());
    if (languageCode.trim()) params = params.set('languageCode', languageCode.trim().toLowerCase());
    return this.http
      .get<ApiResponse<PageResponse<CoverLetterSummary>>>(this.baseUrl, { params })
      .pipe(map((res) => res.data));
  }

  getById(id: number, versionId?: number): Observable<CoverLetter> {
    let params = new HttpParams();
    if (versionId != null) params = params.set('versionId', versionId);
    return this.http
      .get<ApiResponse<CoverLetter>>(`${this.baseUrl}/${id}`, { params })
      .pipe(map((res) => res.data));
  }

  update(id: number, payload: UpdateCoverLetterRequest): Observable<CoverLetter> {
    return this.http
      .put<ApiResponse<CoverLetter>>(`${this.baseUrl}/${id}`, payload)
      .pipe(map((res) => res.data));
  }

  improve(id: number, payload: ImproveCoverLetterRequest): Observable<CoverLetterRefinementResult> {
    return this.http
      .post<ApiResponse<CoverLetterRefinementResult>>(`${this.baseUrl}/${id}/improve`, payload)
      .pipe(map((res) => res.data));
  }

  translate(id: number, payload: TranslateDocumentRequest): Observable<CoverLetter> {
    return this.http
      .post<ApiResponse<CoverLetter>>(`${this.baseUrl}/${id}/translate`, payload)
      .pipe(map((res) => res.data));
  }

  duplicate(id: number): Observable<CoverLetter> {
    return this.http
      .post<ApiResponse<CoverLetter>>(`${this.baseUrl}/${id}/duplicate`, {})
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

  listExports(id: number): Observable<CoverLetterExportRecord[]> {
    return this.http
      .get<ApiResponse<CoverLetterExportRecord[]>>(`${this.baseUrl}/${id}/exports`)
      .pipe(map((res) => res.data));
  }
}

