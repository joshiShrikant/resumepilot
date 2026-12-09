import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { BehaviorSubject, catchError, filter, switchMap, take, throwError } from 'rxjs';
import { TokenStorageService } from '../services/token-storage.service';
import { AuthService } from '../services/auth.service';
import { ToastService } from '../services/toast.service';
import { ApiErrorResponse } from '../models/api.models';

let isRefreshing = false;
const refreshTokenSubject = new BehaviorSubject<string | null>(null);

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const tokenStorage = inject(TokenStorageService);
  const authService = inject(AuthService);
  const toast = inject(ToastService);

  const isAuthEndpoint =
    req.url.includes('/api/v1/auth/login') ||
    req.url.includes('/api/v1/auth/register') ||
    req.url.includes('/api/v1/auth/refresh') ||
    req.url.includes('/api/v1/auth/forgot-password') ||
    req.url.includes('/api/v1/auth/reset-password');

  const accessToken = tokenStorage.getAccessToken();
  const authReq =
    accessToken && !isAuthEndpoint
      ? req.clone({ setHeaders: { Authorization: `Bearer ${accessToken}` } })
      : req;

  return next(authReq).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status === 401 && !isAuthEndpoint) {
        const refreshToken = tokenStorage.getRefreshToken();
        if (!refreshToken) {
          authService.clearSession(true);
          return throwError(() => error);
        }

        if (!isRefreshing) {
          isRefreshing = true;
          refreshTokenSubject.next(null);

          return authService.refreshToken().pipe(
            switchMap((auth) => {
              isRefreshing = false;
              refreshTokenSubject.next(auth.accessToken);
              return next(
                req.clone({ setHeaders: { Authorization: `Bearer ${auth.accessToken}` } })
              );
            }),
            catchError((refreshErr) => {
              isRefreshing = false;
              authService.clearSession(true);
              toast.error('Session expired. Please sign in again.');
              return throwError(() => refreshErr);
            })
          );
        }

        return refreshTokenSubject.pipe(
          filter((token): token is string => token !== null),
          take(1),
          switchMap((token) =>
            next(req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }))
          )
        );
      }

      if (error.status !== 404 && error.status !== 401) {
        const errBody = error.error as Partial<ApiErrorResponse> | null;
        const msg = errBody?.message || error.message || 'An unexpected error occurred';
        const fieldDetail = errBody?.fieldErrors
          ? Object.values(errBody.fieldErrors).join('; ')
          : '';
        if (!(req.url.includes('/api/v1/ai/analysis/') && error.status === 404)) {
          toast.error(fieldDetail ? `${msg}: ${fieldDetail}` : msg);
        }
      }

      return throwError(() => error);
    })
  );
};
