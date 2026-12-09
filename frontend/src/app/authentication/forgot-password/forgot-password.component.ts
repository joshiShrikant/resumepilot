import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { AuthService } from '../../core/services/auth.service';
import { ForgotPasswordResponse } from '../../core/models/api.models';

@Component({
  selector: 'app-forgot-password',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
  ],
  template: `
    <div class="auth-page">
      <div class="auth-card rp-card">
        <h1>Reset your password</h1>
        <p class="rp-muted" style="margin-top:0;">Enter your registered email to request a password reset token.</p>

        <form [formGroup]="form" (ngSubmit)="submit()" class="auth-form">
          <mat-form-field appearance="outline" class="full-width">
            <mat-label>Email Address</mat-label>
            <input matInput type="email" formControlName="email">
          </mat-form-field>

          <button mat-flat-button color="primary" type="submit" [disabled]="loading()">
            {{ loading() ? 'Submitting...' : 'Request Reset Token' }}
          </button>
        </form>

        @if (response()) {
          <div class="rp-truth-banner" style="margin-top:16px;flex-direction:column;">
            <div>{{ response()!.message }}</div>
            @if (response()!.devResetToken) {
              <div>
                <strong>Development Token:</strong>
                <code class="rp-mono">{{ response()!.devResetToken }}</code>
              </div>
              <a mat-stroked-button [routerLink]="['/auth/reset-password']" [queryParams]="{ token: response()!.devResetToken }">
                Proceed to Reset Password
              </a>
            }
          </div>
        }

        <div style="margin-top:20px;text-align:center;">
          <a routerLink="/auth/login">Back to Sign In</a>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .auth-page { min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 24px; background: #f8fafc; }
    .auth-card { width: 100%; max-width: 440px; padding: 32px; }
    .auth-form { display: flex; flex-direction: column; gap: 10px; margin-top: 16px; }
    h1 { margin: 0 0 6px; font-size: 1.35rem; }
  `],
})
export class ForgotPasswordComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);

  readonly loading = signal(false);
  readonly response = signal<ForgotPasswordResponse | null>(null);
  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
  });

  submit(): void {
    if (this.form.invalid) return;
    this.loading.set(true);
    this.auth.forgotPassword(this.form.getRawValue().email).subscribe({
      next: (res) => {
        this.loading.set(false);
        this.response.set(res);
      },
      error: () => this.loading.set(false),
    });
  }
}

