import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import {
  ApiResponse,
  CreateJobDescriptionRequest,
  JobDescription,
  PageResponse,
  UpdateJobDescriptionRequest,
} from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class JobService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api/v1/jobs';

  list(query = '', status = '', page = 0, size = 10): Observable<PageResponse<JobDescription>> {
    let params = new HttpParams().set('page', page).set('size', size);
    if (query.trim()) params = params.set('query', query.trim());
    if (status.trim()) params = params.set('status', status.trim());
    return this.http
      .get<ApiResponse<PageResponse<JobDescription>>>(this.baseUrl, { params })
      .pipe(map((res) => res.data));
  }

  getById(id: number): Observable<JobDescription> {
    return this.http
      .get<ApiResponse<JobDescription>>(`${this.baseUrl}/${id}`)
      .pipe(map((res) => res.data));
  }

  create(payload: CreateJobDescriptionRequest): Observable<JobDescription> {
    return this.http
      .post<ApiResponse<JobDescription>>(this.baseUrl, payload)
      .pipe(map((res) => res.data));
  }

  uploadFile(
    file: File,
    companyName: string,
    jobTitle: string,
    jobLocation?: string,
    jobUrl?: string,
    employmentType?: string,
    additionalInstructions?: string
  ): Observable<JobDescription> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('companyName', companyName);
    formData.append('jobTitle', jobTitle);
    if (jobLocation) formData.append('jobLocation', jobLocation);
    if (jobUrl) formData.append('jobUrl', jobUrl);
    if (employmentType) formData.append('employmentType', employmentType);
    if (additionalInstructions) formData.append('additionalInstructions', additionalInstructions);
    return this.http
      .post<ApiResponse<JobDescription>>(`${this.baseUrl}/upload`, formData)
      .pipe(map((res) => res.data));
  }

  update(id: number, payload: UpdateJobDescriptionRequest): Observable<JobDescription> {
    return this.http
      .put<ApiResponse<JobDescription>>(`${this.baseUrl}/${id}`, payload)
      .pipe(map((res) => res.data));
  }

  delete(id: number): Observable<void> {
    return this.http.delete<ApiResponse<void>>(`${this.baseUrl}/${id}`).pipe(map(() => undefined));
  }
}

