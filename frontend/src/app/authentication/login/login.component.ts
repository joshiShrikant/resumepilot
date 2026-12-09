import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
  ],
  template: `
    <div class="auth-page">
      <div class="auth-card rp-card">
        <div class="auth-brand">
          <div class="auth-logo">RP</div>
          <div>
            <h1>Welcome back to ResumePilot AI</h1>
            <p>Sign in to manage your Master Resume and tailor ATS-ready applications.</p>
          </div>
        </div>

        <form [formGroup]="form" (ngSubmit)="submit()" class="auth-form">
          <mat-form-field appearance="outline" class="full-width">
            <mat-label>Email Address</mat-label>
            <input matInput type="email" formControlName="email" autocomplete="email" placeholder="you@example.com">
            @if (form.controls.email.touched && form.controls.email.invalid) {
              <mat-error>Enter a valid email address</mat-error>
            }
          </mat-form-field>

          <mat-form-field appearance="outline" class="full-width">
            <mat-label>Password</mat-label>
            <input matInput [type]="hidePassword() ? 'password' : 'text'" formControlName="password" autocomplete="current-password">
            <button mat-icon-button matSuffix type="button" (click)="hidePassword.set(!hidePassword())">
              <mat-icon>{{ hidePassword() ? 'visibility_off' : 'visibility' }}</mat-icon>
            </button>
            @if (form.controls.password.touched && form.controls.password.invalid) {
              <mat-error>Password is required</mat-error>
            }
          </mat-form-field>

          @if (deletedMessage()) {
            <div class="success-banner">
              <mat-icon style="font-size:18px;width:18px;height:18px;">check_circle</mat-icon>
              <span>{{ deletedMessage() }}</span>
            </div>
          }

          @if (errorMessage()) {
            <div class="error-banner">{{ errorMessage() }}</div>
          }

          <div class="forgot-row">
            <a routerLink="/auth/forgot-password">Forgot password?</a>
          </div>

          <button mat-flat-button color="primary" type="submit" class="full-width submit-btn" [disabled]="loading()">
            @if (loading()) {
              <mat-spinner diameter="20"></mat-spinner>
            } @else {
              <span>Sign In</span>
            }
          </button>
        </form>

        <div class="auth-footer">
          <span>New to ResumePilot AI?</span>
          <a routerLink="/auth/register">Create an account</a>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .auth-page {
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
      background: linear-gradient(160deg, #eff6ff 0%, #f8fafc 50%, #f0fdfa 100%);
    }
    .auth-card {
      width: 100%;
      max-width: 440px;
      padding: 32px;
      box-shadow: 0 12px 32px rgba(15, 23, 42, 0.08);
    }
    .auth-brand {
      display: flex;
      align-items: flex-start;
      gap: 14px;
      margin-bottom: 24px;
      h1 {
        margin: 0 0 4px;
        font-size: 1.35rem;
        font-weight: 700;
      }
      p {
        margin: 0;
        color: #475569;
        font-size: 0.88rem;
      }
    }
    .auth-logo {
      width: 42px;
      height: 42px;
      border-radius: 10px;
      background: linear-gradient(135deg, #1e3a8a, #0d9488);
      color: #ffffff;
      font-weight: 700;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .auth-form {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .forgot-row {
      display: flex;
      justify-content: flex-end;
      margin-bottom: 10px;
      a {
        font-size: 0.85rem;
        color: #1e3a8a;
        text-decoration: none;
        font-weight: 500;
      }
    }
    .submit-btn {
      height: 44px;
      font-weight: 600;
    }
    .error-banner {
      background: #fee2e2;
      color: #991b1b;
      border: 1px solid #fecaca;
      border-radius: 8px;
      padding: 10px 12px;
      font-size: 0.85rem;
    }
    .success-banner {
      display: flex;
      align-items: center;
      gap: 8px;
      background: #ecfdf5;
      color: #065f46;
      border: 1px solid #a7f3d0;
      border-radius: 8px;
      padding: 10px 14px;
      font-size: 0.88rem;
      font-weight: 500;
      margin-bottom: 6px;
    }
    .auth-footer {
      margin-top: 22px;
      text-align: center;
      font-size: 0.9rem;
      color: #475569;
      a {
        margin-left: 6px;
        color: #1e3a8a;
        font-weight: 600;
        text-decoration: none;
      }
    }
  `],
})
export class LoginComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(ToastService);

  readonly hidePassword = signal(true);
  readonly loading = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly deletedMessage = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
  });

  ngOnInit(): void {
    if (this.route.snapshot.queryParamMap.get('deleted') === 'true') {
      this.deletedMessage.set('Account is deleted successfully.');
      this.toast.success('Account is deleted successfully.');
    }
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.errorMessage.set(null);
    const { email, password } = this.form.getRawValue();
    this.auth.login(email, password).subscribe({
      next: () => {
        this.loading.set(false);
        this.toast.success('Welcome back!');
        const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl') || '/dashboard';
        this.router.navigateByUrl(returnUrl);
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMessage.set(err?.error?.message || 'Invalid email or password.');
      },
    });
  }
}

