import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, map, tap } from 'rxjs';
import {
  ApiResponse,
  AuthResponse,
  ForgotPasswordResponse,
  UserSummary,
} from '../models/api.models';
import { TokenStorageService } from './token-storage.service';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly tokenStorage = inject(TokenStorageService);
  private readonly router = inject(Router);

  private readonly userSignal = signal<UserSummary | null>(this.tokenStorage.getUser());
  readonly currentUser = this.userSignal.asReadonly();
  readonly isAuthenticated = computed(() => !!this.userSignal() && !!this.tokenStorage.getAccessToken());

  register(fullName: string, email: string, password: string): Observable<AuthResponse> {
    return this.http
      .post<ApiResponse<AuthResponse>>('/api/v1/auth/register', { fullName, email, password })
      .pipe(
        map((res) => res.data),
        tap((auth) => this.handleAuthSuccess(auth))
      );
  }

  login(email: string, password: string): Observable<AuthResponse> {
    return this.http
      .post<ApiResponse<AuthResponse>>('/api/v1/auth/login', { email, password })
      .pipe(
        map((res) => res.data),
        tap((auth) => this.handleAuthSuccess(auth))
      );
  }

  refreshToken(): Observable<AuthResponse> {
    const refreshToken = this.tokenStorage.getRefreshToken();
    return this.http
      .post<ApiResponse<AuthResponse>>('/api/v1/auth/refresh', { refreshToken })
      .pipe(
        map((res) => res.data),
        tap((auth) => this.handleAuthSuccess(auth))
      );
  }

  logout(redirectToLogin = true): void {
    const refreshToken = this.tokenStorage.getRefreshToken();
    if (this.tokenStorage.getAccessToken()) {
      this.http.post('/api/v1/auth/logout', { refreshToken }).subscribe({
        error: () => {
          /* ignore network failure during local logout */
        },
      });
    }
    this.clearSession(redirectToLogin);
  }

  clearSession(redirectToLogin = true): void {
    this.tokenStorage.clear();
    this.userSignal.set(null);
    if (redirectToLogin) {
      this.router.navigate(['/auth/login']);
    }
  }

  forgotPassword(email: string): Observable<ForgotPasswordResponse> {
    return this.http
      .post<ApiResponse<ForgotPasswordResponse>>('/api/v1/auth/forgot-password', { email })
      .pipe(map((res) => res.data));
  }

  resetPassword(token: string, newPassword: string): Observable<void> {
    return this.http
      .post<ApiResponse<void>>('/api/v1/auth/reset-password', { token, newPassword })
      .pipe(map(() => undefined));
  }

  updateStoredUserName(fullName: string): void {
    const existing = this.userSignal();
    if (existing) {
      const updated = { ...existing, fullName };
      this.tokenStorage.updateUser(updated);
      this.userSignal.set(updated);
    }
  }

  private handleAuthSuccess(auth: AuthResponse): void {
    this.tokenStorage.saveSession(auth.accessToken, auth.refreshToken, auth.user);
    this.userSignal.set(auth.user);
  }
}

