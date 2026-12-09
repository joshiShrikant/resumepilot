import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatDialog } from '@angular/material/dialog';
import { UserService } from '../core/services/user.service';
import { AuthService } from '../core/services/auth.service';
import { TemplateService } from '../core/services/template.service';
import { ToastService } from '../core/services/toast.service';
import { ResumeTemplate } from '../core/models/api.models';
import { ConfirmDialogComponent } from '../shared/components/confirm-dialog/confirm-dialog.component';

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatSlideToggleModule,
  ],
  template: `
    <div class="rp-page settings-compact-page">
      <div class="rp-page-header compact-head">
        <div>
          <h1>Account &amp; Platform Settings</h1>
          <p>Manage profile, tailoring defaults, theme, notifications, security, and account controls.</p>
        </div>
      </div>

      <div class="settings-two-col-grid">
        <!-- Left Column: Profile Details & Headshot -->
        <section class="rp-card settings-card">
          <div class="card-title-row">
            <h2>Profile &amp; Contact</h2>
            <button mat-flat-button color="primary" type="button" (click)="saveProfile()" [disabled]="savingProfile()" class="compact-action-btn">
              {{ savingProfile() ? 'Saving...' : 'Save Profile' }}
            </button>
          </div>
          <form [formGroup]="profileForm">
            <!-- Compact Photo Row -->
            <div class="compact-photo-row">
              <div class="avatar-preview-box-small">
                @if (profileForm.get('photoUrl')?.value) {
                  <img [src]="profileForm.get('photoUrl')?.value" class="avatar-img" alt="Avatar">
                } @else {
                  <mat-icon class="avatar-small-icon">account_circle</mat-icon>
                }
              </div>
              <div class="compact-photo-actions">
                <input type="file" #photoInput accept="image/png,image/jpeg,image/webp" style="display:none" (change)="onPhotoFileSelected($event)">
                <button mat-stroked-button type="button" (click)="photoInput.click()" class="compact-btn-sm">
                  <mat-icon>upload</mat-icon> Upload Photo
                </button>
                @if (profileForm.get('photoUrl')?.value) {
                  <button mat-button color="warn" type="button" (click)="removePhoto()" class="compact-btn-sm">
                    <mat-icon>delete</mat-icon> Remove
                  </button>
                }
              </div>
            </div>

            <div class="rp-grid-2 compact-fields">
              <mat-form-field appearance="outline">
                <mat-label>Full Name</mat-label>
                <input matInput formControlName="fullName">
              </mat-form-field>
              <mat-form-field appearance="outline">
                <mat-label>Headline</mat-label>
                <input matInput formControlName="headline" placeholder="Staff Software Engineer">
              </mat-form-field>
              <mat-form-field appearance="outline">
                <mat-label>Phone</mat-label>
                <input matInput formControlName="phone">
              </mat-form-field>
              <mat-form-field appearance="outline">
                <mat-label>Location</mat-label>
                <input matInput formControlName="location">
              </mat-form-field>
              <mat-form-field appearance="outline">
                <mat-label>LinkedIn URL</mat-label>
                <input matInput formControlName="linkedinUrl">
              </mat-form-field>
              <mat-form-field appearance="outline">
                <mat-label>GitHub URL</mat-label>
                <input matInput formControlName="githubUrl">
              </mat-form-field>
            </div>
            <mat-form-field appearance="outline" class="full-width-field">
              <mat-label>Portfolio URL</mat-label>
              <input matInput formControlName="portfolioUrl">
            </mat-form-field>
            <mat-form-field appearance="outline" class="full-width-field">
              <mat-label>Bio / Notes</mat-label>
              <textarea matInput rows="2" formControlName="bio"></textarea>
            </mat-form-field>
          </form>
        </section>

        <!-- Right Column: Preferences, Security & Privacy -->
        <div class="settings-right-stack">
          <!-- Platform & Tailoring Preferences -->
          <section class="rp-card settings-card">
            <div class="card-title-row">
              <h2>Tailoring &amp; Display Preferences</h2>
              <button mat-flat-button color="primary" type="button" (click)="saveSettings()" [disabled]="savingSettings()" class="compact-action-btn">
                {{ savingSettings() ? 'Saving...' : 'Save Preferences' }}
              </button>
            </div>
            <form [formGroup]="settingsForm">
              <div class="rp-grid-2 compact-fields">
                <mat-form-field appearance="outline">
                  <mat-label>Default Resume Template</mat-label>
                  <mat-select formControlName="defaultTemplateId">
                    @for (tpl of templates(); track tpl.id) {
                      <mat-option [value]="tpl.id">{{ tpl.name }}</mat-option>
                    }
                  </mat-select>
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label>Preferred AI Writing Tone</mat-label>
                  <mat-select formControlName="preferredAiTone">
                    <mat-option value="PROFESSIONAL">Professional</mat-option>
                    <mat-option value="CONCISE">Concise &amp; Executive</mat-option>
                    <mat-option value="TECHNICAL">Technical &amp; Detailed</mat-option>
                  </mat-select>
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label>Autosave Interval (Seconds)</mat-label>
                  <input matInput type="number" min="3" max="120" formControlName="autosaveIntervalSec">
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label>UI Theme / Appearance</mat-label>
                  <mat-select formControlName="themeMode">
                    <mat-option value="SYSTEM">System Default</mat-option>
                    <mat-option value="LIGHT">Light Theme</mat-option>
                    <mat-option value="DARK">Dark Theme</mat-option>
                  </mat-select>
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label>Default Export Format</mat-label>
                  <mat-select formControlName="defaultExportFormat">
                    <mat-option value="PDF">PDF (Vector Adobe Standard)</mat-option>
                    <mat-option value="DOCX">Word Document (.docx)</mat-option>
                  </mat-select>
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label>ATS Strictness Indicator</mat-label>
                  <mat-select formControlName="atsStrictness">
                    <mat-option value="STANDARD">Standard Match (75%+)</mat-option>
                    <mat-option value="STRICT">Strict Exact Match (90%+)</mat-option>
                  </mat-select>
                </mat-form-field>
              </div>

              <div class="toggles-compact-row">
                <mat-slide-toggle formControlName="autosaveEnabled">Autosave Editor</mat-slide-toggle>
                <mat-slide-toggle formControlName="includeAtsWarnings">ATS Warnings</mat-slide-toggle>
                <mat-slide-toggle formControlName="emailNotifications">Email Alerts</mat-slide-toggle>
                <mat-slide-toggle formControlName="compactDensity">Compact View</mat-slide-toggle>
              </div>
            </form>
          </section>

          <!-- Security & Danger Zone Combined -->
          <div class="rp-grid-2 bottom-security-grid">
            <!-- Change Password -->
            <section class="rp-card settings-card">
              <h2>Change Password</h2>
              <form [formGroup]="passwordForm" (ngSubmit)="changePassword()" class="compact-pwd-form">
                <mat-form-field appearance="outline">
                  <mat-label>Current Password</mat-label>
                  <input matInput type="password" formControlName="currentPassword">
                </mat-form-field>
                <mat-form-field appearance="outline">
                  <mat-label>New Password (min 8 chars)</mat-label>
                  <input matInput type="password" formControlName="newPassword">
                </mat-form-field>
                <button mat-stroked-button color="primary" type="submit" [disabled]="changingPassword()" class="compact-action-btn">
                  Update Password
                </button>
              </form>
            </section>

            <!-- Danger Zone -->
            <section class="rp-card settings-card danger-card">
              <h2 style="color:#991b1b;">Privacy &amp; Account Deletion</h2>
              <p class="rp-muted" style="font-size:0.78rem;margin:2px 0 8px;">
                Permanently erase your account, all master resume versions, job descriptions, and generated resume history.
              </p>
              <button mat-flat-button color="warn" type="button" (click)="deleteAccount()" class="compact-delete-btn">
                <mat-icon>delete_forever</mat-icon> Delete Account &amp; Data
              </button>
            </section>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .settings-compact-page {
      padding-top: 14px;
      padding-bottom: 14px;
      max-width: 1200px;
      margin: 0 auto;
    }
    .compact-head {
      margin-bottom: 12px;
      padding-bottom: 6px;
      h1 {
        font-size: 1.25rem;
        margin: 0;
      }
      p {
        font-size: 0.82rem;
        margin: 2px 0 0;
        color: #64748b;
      }
    }
    .settings-two-col-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 14px;
      align-items: start;
    }
    .settings-card {
      padding: 12px 16px;
      border-radius: 8px;
    }
    .card-title-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 10px;
      padding-bottom: 4px;
      border-bottom: 1px solid #f1f5f9;
      h2 {
        margin: 0;
        font-size: 0.95rem;
        font-weight: 600;
      }
    }
    .compact-action-btn {
      height: 30px;
      line-height: 30px;
      font-size: 0.8rem;
      padding: 0 12px;
    }
    .compact-photo-row {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 6px 10px;
      margin-bottom: 10px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 6px;
    }
    .avatar-preview-box-small {
      width: 44px;
      height: 44px;
      border-radius: 50%;
      background: #e2e8f0;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
      border: 2px solid #cbd5e1;
      flex-shrink: 0;
    }
    .avatar-img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .avatar-small-icon {
      font-size: 38px;
      width: 38px;
      height: 38px;
      color: #94a3b8;
    }
    .compact-photo-actions {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .compact-btn-sm {
      height: 28px;
      line-height: 28px;
      font-size: 0.78rem;
      padding: 0 8px;
      mat-icon {
        font-size: 15px;
        width: 15px;
        height: 15px;
        margin-right: 4px;
      }
    }
    .compact-fields {
      gap: 8px;
      margin-bottom: 0;
    }
    .full-width-field {
      width: 100%;
      margin-bottom: 0;
    }
    .settings-right-stack {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .toggles-compact-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px 16px;
      padding: 8px 4px 0;
      font-size: 0.82rem;
    }
    .bottom-security-grid {
      gap: 12px;
      align-items: stretch;
    }
    .compact-pwd-form {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .danger-card {
      border-color: #fecaca;
      background: #fef2f2;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }
    .compact-delete-btn {
      height: 32px;
      line-height: 32px;
      font-size: 0.8rem;
      padding: 0 10px;
      mat-icon {
        font-size: 16px;
        width: 16px;
        height: 16px;
        margin-right: 4px;
      }
    }
    @media (max-width: 900px) {
      .settings-two-col-grid {
        grid-template-columns: 1fr;
      }
    }
  `],
})
export class SettingsComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly userService = inject(UserService);
  private readonly authService = inject(AuthService);
  private readonly templateService = inject(TemplateService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly dialog = inject(MatDialog);

  readonly templates = signal<ResumeTemplate[]>([]);
  readonly savingProfile = signal(false);
  readonly savingSettings = signal(false);
  readonly changingPassword = signal(false);

  readonly profileForm = this.fb.nonNullable.group({
    fullName: ['', Validators.required],
    headline: [''],
    phone: [''],
    location: [''],
    linkedinUrl: [''],
    githubUrl: [''],
    portfolioUrl: [''],
    bio: [''],
    photoUrl: [''],
  });

  readonly settingsForm = this.fb.nonNullable.group({
    defaultTemplateId: [1 as number | null],
    autosaveEnabled: [true],
    autosaveIntervalSec: [15, [Validators.min(3), Validators.max(120)]],
    preferredAiTone: ['PROFESSIONAL'],
    includeAtsWarnings: [true],
    themeMode: ['SYSTEM'],
    defaultExportFormat: ['PDF'],
    atsStrictness: ['STANDARD'],
    emailNotifications: [true],
    compactDensity: [false],
  });

  readonly passwordForm = this.fb.nonNullable.group({
    currentPassword: ['', Validators.required],
    newPassword: ['', [Validators.required, Validators.minLength(8)]],
  });

  ngOnInit(): void {
    this.templateService.list().subscribe({ next: (list) => this.templates.set(list) });
    this.userService.getAccount().subscribe({
      next: (acc) => {
        this.profileForm.patchValue({
          fullName: acc.profile?.fullName || acc.fullName,
          headline: acc.profile?.headline || '',
          phone: acc.profile?.phone || '',
          location: acc.profile?.location || '',
          linkedinUrl: acc.profile?.linkedinUrl || '',
          githubUrl: acc.profile?.githubUrl || '',
          portfolioUrl: acc.profile?.portfolioUrl || '',
          bio: acc.profile?.bio || '',
          photoUrl: acc.profile?.photoUrl || '',
        });
        const savedTheme = localStorage.getItem('rp_theme_mode') || 'SYSTEM';
        const savedExport = localStorage.getItem('rp_export_format') || 'PDF';
        const savedStrictness = localStorage.getItem('rp_ats_strictness') || 'STANDARD';
        const savedAlerts = localStorage.getItem('rp_email_alerts') !== 'false';
        const savedDensity = localStorage.getItem('rp_compact_density') === 'true';

        this.settingsForm.patchValue({
          defaultTemplateId: acc.settings?.defaultTemplateId ?? 1,
          autosaveEnabled: acc.settings?.autosaveEnabled ?? true,
          autosaveIntervalSec: acc.settings?.autosaveIntervalSec ?? 15,
          preferredAiTone: acc.settings?.preferredAiTone || 'PROFESSIONAL',
          includeAtsWarnings: acc.settings?.includeAtsWarnings ?? true,
          themeMode: savedTheme,
          defaultExportFormat: savedExport,
          atsStrictness: savedStrictness,
          emailNotifications: savedAlerts,
          compactDensity: savedDensity,
        });
      },
    });
  }

  saveProfile(): void {
    if (this.profileForm.invalid) return;
    this.savingProfile.set(true);
    this.userService.updateProfile(this.profileForm.getRawValue()).subscribe({
      next: () => {
        this.savingProfile.set(false);
        this.toast.success('Profile updated');
      },
      error: () => this.savingProfile.set(false),
    });
  }

  saveSettings(): void {
    if (this.settingsForm.invalid) return;
    this.savingSettings.set(true);
    const val = this.settingsForm.getRawValue();
    this.userService
      .updateSettings({
        defaultTemplateId: val.defaultTemplateId,
        autosaveEnabled: val.autosaveEnabled,
        autosaveIntervalSec: Number(val.autosaveIntervalSec),
        preferredAiTone: val.preferredAiTone,
        includeAtsWarnings: val.includeAtsWarnings,
      })
      .subscribe({
        next: () => {
          localStorage.setItem('rp_theme_mode', val.themeMode);
          localStorage.setItem('rp_export_format', val.defaultExportFormat);
          localStorage.setItem('rp_ats_strictness', val.atsStrictness);
          localStorage.setItem('rp_email_alerts', String(val.emailNotifications));
          localStorage.setItem('rp_compact_density', String(val.compactDensity));
          this.savingSettings.set(false);
          this.toast.success('Preferences saved');
        },
        error: () => this.savingSettings.set(false),
      });
  }

  changePassword(): void {
    if (this.passwordForm.invalid) return;
    this.changingPassword.set(true);
    const { currentPassword, newPassword } = this.passwordForm.getRawValue();
    this.userService.changePassword(currentPassword, newPassword).subscribe({
      next: () => {
        this.changingPassword.set(false);
        this.passwordForm.reset();
        this.toast.success('Password updated');
      },
      error: () => this.changingPassword.set(false),
    });
  }

  onPhotoFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files[0]) {
      const file = input.files[0];
      if (file.size > 2 * 1024 * 1024) {
        this.toast.error('Profile photo must be under 2MB');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = reader.result as string;
        this.profileForm.patchValue({ photoUrl: dataUrl });
        this.toast.success('Photo ready. Click "Save Profile" to apply.');
      };
      reader.readAsDataURL(file);
    }
  }

  removePhoto(): void {
    this.profileForm.patchValue({ photoUrl: '' });
    this.toast.info('Photo cleared. Click "Save Profile" to apply.');
  }

  deleteAccount(): void {
    const ref = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: 'Delete Entire Account Permanently?',
        message: 'This action cannot be undone. All resumes, master versions, job descriptions, and uploaded files will be permanently erased.',
        confirmLabel: 'Delete Permanently',
        destructive: true,
      },
    });
    ref.afterClosed().subscribe((ok) => {
      if (ok) {
        this.userService.deleteAccount().subscribe({
          next: () => {
            this.toast.success('Account is deleted successfully.');
            this.authService.clearSession(false);
            this.router.navigate(['/auth/login'], { queryParams: { deleted: 'true' } });
          },
          error: (err) => {
            this.toast.error(err?.error?.message || 'Failed to delete account');
          },
        });
      }
    });
  }
}

