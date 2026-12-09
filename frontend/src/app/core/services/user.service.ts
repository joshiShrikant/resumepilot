import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map, tap } from 'rxjs';
import { ApiResponse, UserAccount, UserProfile, UserSettings } from '../models/api.models';
import { AuthService } from './auth.service';

@Injectable({ providedIn: 'root' })
export class UserService {
  private readonly http = inject(HttpClient);
  private readonly authService = inject(AuthService);
  private readonly baseUrl = '/api/v1/users/me';

  getAccount(): Observable<UserAccount> {
    return this.http.get<ApiResponse<UserAccount>>(this.baseUrl).pipe(map((res) => res.data));
  }

  updateProfile(payload: {
    fullName: string;
    headline?: string | null;
    phone?: string | null;
    location?: string | null;
    linkedinUrl?: string | null;
    githubUrl?: string | null;
    portfolioUrl?: string | null;
    bio?: string | null;
  }): Observable<UserProfile> {
    return this.http
      .put<ApiResponse<UserProfile>>(`${this.baseUrl}/profile`, payload)
      .pipe(
        map((res) => res.data),
        tap((p) => this.authService.updateStoredUserName(p.fullName))
      );
  }

  updateSettings(payload: UserSettings): Observable<UserSettings> {
    return this.http
      .put<ApiResponse<UserSettings>>(`${this.baseUrl}/settings`, payload)
      .pipe(map((res) => res.data));
  }

  changePassword(currentPassword: string, newPassword: string): Observable<void> {
    return this.http
      .put<ApiResponse<void>>(`${this.baseUrl}/password`, { currentPassword, newPassword })
      .pipe(map(() => undefined));
  }

  deleteAccount(): Observable<void> {
    return this.http
      .delete<ApiResponse<void>>(this.baseUrl)
      .pipe(map(() => undefined));
  }
}

