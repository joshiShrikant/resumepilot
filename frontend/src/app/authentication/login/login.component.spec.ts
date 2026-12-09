import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of, throwError } from 'rxjs';
import { LoginComponent } from './login.component';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';

describe('LoginComponent', () => {
  let authSpy: jasmine.SpyObj<AuthService>;
  let toastSpy: jasmine.SpyObj<ToastService>;

  beforeEach(async () => {
    authSpy = jasmine.createSpyObj('AuthService', ['login']);
    toastSpy = jasmine.createSpyObj('ToastService', ['success', 'error', 'info']);

    await TestBed.configureTestingModule({
      imports: [LoginComponent, NoopAnimationsModule],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: authSpy },
        { provide: ToastService, useValue: toastSpy },
      ],
    }).compileComponents();
  });

  it('requires valid email and password before calling login API', () => {
    const fixture = TestBed.createComponent(LoginComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    comp.submit();
    expect(authSpy.login).not.toHaveBeenCalled();
    expect(comp.form.invalid).toBeTrue();
  });

  it('submits valid credentials and navigates to dashboard', () => {
    const fixture = TestBed.createComponent(LoginComponent);
    const comp = fixture.componentInstance;
    const router = TestBed.inject(Router);
    spyOn(router, 'navigateByUrl');

    authSpy.login.and.returnValue(
      of({
        accessToken: 'tok',
        refreshToken: 'ref',
        tokenType: 'Bearer',
        expiresInMs: 900000,
        user: { id: 1, email: 'user@example.com', fullName: 'Test User', role: 'ROLE_USER' },
      })
    );

    comp.form.setValue({ email: 'user@example.com', password: 'Password123!' });
    comp.submit();

    expect(authSpy.login).toHaveBeenCalledWith('user@example.com', 'Password123!');
    expect(router.navigateByUrl).toHaveBeenCalledWith('/dashboard');
  });

  it('displays server error message when authentication fails', () => {
    const fixture = TestBed.createComponent(LoginComponent);
    const comp = fixture.componentInstance;

    authSpy.login.and.returnValue(
      throwError(() => ({ error: { message: 'Invalid email or password' } }))
    );

    comp.form.setValue({ email: 'user@example.com', password: 'wrong' });
    comp.submit();

    expect(comp.errorMessage()).toBe('Invalid email or password');
  });
});

