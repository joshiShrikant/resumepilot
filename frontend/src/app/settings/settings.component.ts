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
  templateUrl: './settings.component.html',
  styleUrl: './settings.component.scss',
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

