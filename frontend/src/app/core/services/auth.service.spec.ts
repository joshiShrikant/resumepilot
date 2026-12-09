import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { AuthService } from './auth.service';
import { TokenStorageService } from './token-storage.service';

describe('AuthService', () => {
  let service: AuthService;
  let httpMock: HttpTestingController;
  let tokenStorage: TokenStorageService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
    tokenStorage = TestBed.inject(TokenStorageService);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  it('registers user and stores JWT tokens cleanly', () => {
    service.register('Priya Nair', 'priya@example.com', 'Password123!').subscribe((res) => {
      expect(res.user.email).toBe('priya@example.com');
    });

    const req = httpMock.expectOne('/api/v1/auth/register');
    expect(req.request.method).toBe('POST');
    req.flush({
      success: true,
      data: {
        accessToken: 'jwt-access',
        refreshToken: 'jwt-refresh',
        tokenType: 'Bearer',
        expiresInMs: 900000,
        user: { id: 1, email: 'priya@example.com', fullName: 'Priya Nair', role: 'ROLE_USER' },
      },
      timestamp: new Date().toISOString(),
    });

    expect(tokenStorage.getAccessToken()).toBe('jwt-access');
    expect(service.isAuthenticated()).toBeTrue();
  });

  it('clears tokens and navigates to login on clearSession', () => {
    const router = TestBed.inject(Router);
    spyOn(router, 'navigate');
    tokenStorage.saveSession('abc', 'def', {
      id: 1,
      email: 'a@b.com',
      fullName: 'User',
      role: 'ROLE_USER',
    });

    service.clearSession(true);

    expect(tokenStorage.getAccessToken()).toBeNull();
    expect(service.isAuthenticated()).toBeFalse();
    expect(router.navigate).toHaveBeenCalledWith(['/auth/login']);
  });
});

