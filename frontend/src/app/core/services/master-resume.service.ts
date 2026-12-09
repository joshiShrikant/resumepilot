import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import {
  ApiResponse,
  MasterResume,
  MasterResumeVersionSummary,
  UpdateMasterResumeRequest,
} from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class MasterResumeService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api/v1/master-resume';

  getCurrent(): Observable<MasterResume> {
    return this.http.get<ApiResponse<MasterResume>>(this.baseUrl).pipe(map((res) => res.data));
  }

  uploadResume(file: File): Observable<MasterResume> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http
      .post<ApiResponse<MasterResume>>(`${this.baseUrl}/upload`, formData)
      .pipe(map((res) => res.data));
  }

  saveMasterResume(payload: UpdateMasterResumeRequest): Observable<MasterResume> {
    return this.http
      .put<ApiResponse<MasterResume>>(this.baseUrl, payload)
      .pipe(map((res) => res.data));
  }

  addSkills(skills: string[], defaultCategory?: string): Observable<MasterResume> {
    return this.http
      .post<ApiResponse<MasterResume>>(`${this.baseUrl}/skills`, { skills, defaultCategory })
      .pipe(map((res) => res.data));
  }

  addNotes(notes: string[]): Observable<MasterResume> {
    return this.http
      .post<ApiResponse<MasterResume>>(`${this.baseUrl}/notes`, { notes })
      .pipe(map((res) => res.data));
  }

  listVersions(): Observable<MasterResumeVersionSummary[]> {
    return this.http
      .get<ApiResponse<MasterResumeVersionSummary[]>>(`${this.baseUrl}/versions`)
      .pipe(map((res) => res.data));
  }

  getVersion(id: number): Observable<MasterResume> {
    return this.http
      .get<ApiResponse<MasterResume>>(`${this.baseUrl}/versions/${id}`)
      .pipe(map((res) => res.data));
  }

  createSnapshot(versionLabel?: string): Observable<MasterResume> {
    return this.http
      .post<ApiResponse<MasterResume>>(`${this.baseUrl}/versions`, { versionLabel })
      .pipe(map((res) => res.data));
  }

  activateVersion(id: number): Observable<MasterResume> {
    return this.http
      .post<ApiResponse<MasterResume>>(`${this.baseUrl}/versions/${id}/activate`, {})
      .pipe(map((res) => res.data));
  }

  deleteVersion(id: number): Observable<MasterResume> {
    return this.http
      .delete<ApiResponse<MasterResume>>(`${this.baseUrl}/versions/${id}`)
      .pipe(map((res) => res.data));
  }

  deleteUploadedFile(): Observable<void> {
    return this.http
      .delete<ApiResponse<void>>(`${this.baseUrl}/uploaded-file`)
      .pipe(map(() => undefined));
  }
}

