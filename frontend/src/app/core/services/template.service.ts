import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { ApiResponse, CreateTemplateRequest, ResumeTemplate } from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class TemplateService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api/v1/templates';

  list(): Observable<ResumeTemplate[]> {
    return this.http.get<ApiResponse<ResumeTemplate[]>>(this.baseUrl).pipe(map((res) => res.data));
  }

  getById(id: number): Observable<ResumeTemplate> {
    return this.http
      .get<ApiResponse<ResumeTemplate>>(`${this.baseUrl}/${id}`)
      .pipe(map((res) => res.data));
  }

  create(payload: CreateTemplateRequest): Observable<ResumeTemplate> {
    return this.http
      .post<ApiResponse<ResumeTemplate>>(this.baseUrl, payload)
      .pipe(map((res) => res.data));
  }
}

