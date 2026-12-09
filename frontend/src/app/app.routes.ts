import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { guestGuard } from './core/guards/guest.guard';
import { MainShellComponent } from './shared/components/main-shell/main-shell.component';

export const routes: Routes = [
  {
    path: 'auth',
    canActivate: [guestGuard],
    children: [
      {
        path: 'login',
        loadComponent: () =>
          import('./authentication/login/login.component').then((m) => m.LoginComponent),
      },
      {
        path: 'register',
        loadComponent: () =>
          import('./authentication/register/register.component').then((m) => m.RegisterComponent),
      },
      {
        path: 'forgot-password',
        loadComponent: () =>
          import('./authentication/forgot-password/forgot-password.component').then(
            (m) => m.ForgotPasswordComponent
          ),
      },
      {
        path: 'reset-password',
        loadComponent: () =>
          import('./authentication/reset-password/reset-password.component').then(
            (m) => m.ResetPasswordComponent
          ),
      },
      { path: '', redirectTo: 'login', pathMatch: 'full' },
    ],
  },
  {
    path: '',
    component: MainShellComponent,
    canActivate: [authGuard],
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./dashboard/dashboard.component').then((m) => m.DashboardComponent),
      },
      {
        path: 'master-resume',
        loadComponent: () =>
          import('./master-resume/master-resume.component').then((m) => m.MasterResumeComponent),
      },
      {
        path: 'jobs',
        loadComponent: () =>
          import('./job-descriptions/job-list/job-list.component').then((m) => m.JobListComponent),
      },
      {
        path: 'jobs/new',
        loadComponent: () =>
          import('./job-descriptions/job-form/job-form.component').then((m) => m.JobFormComponent),
      },
      {
        path: 'jobs/edit/:id',
        loadComponent: () =>
          import('./job-descriptions/job-form/job-form.component').then((m) => m.JobFormComponent),
      },
      {
        path: 'auto-apply',
        loadComponent: () =>
          import('./auto-apply/auto-apply.component').then((m) => m.AutoApplyComponent),
      },
      {
        path: 'mock-test',
        loadComponent: () =>
          import('./mock-test/mock-test.component').then((m) => m.MockTestComponent),
      },
      {
        path: 'ats-analysis/:jobId',
        loadComponent: () =>
          import('./ats-analysis/ats-analysis-page/ats-analysis-page.component').then(
            (m) => m.AtsAnalysisPageComponent
          ),
      },
      {
        path: 'generate',
        loadComponent: () =>
          import('./resume-generation/resume-wizard.component').then(
            (m) => m.ResumeWizardComponent
          ),
      },
      {
        path: 'editor/:id',
        loadComponent: () =>
          import('./resume-editor/resume-editor.component').then((m) => m.ResumeEditorComponent),
      },
      {
        path: 'history',
        loadComponent: () =>
          import('./resume-history/resume-history.component').then((m) => m.ResumeHistoryComponent),
      },
      {
        path: 'cover-letters',
        loadComponent: () =>
          import('./cover-letters/cover-letter-list.component').then(
            (m) => m.CoverLetterListComponent
          ),
      },
      {
        path: 'cover-letters/:id',
        loadComponent: () =>
          import('./cover-letters/cover-letter-editor.component').then(
            (m) => m.CoverLetterEditorComponent
          ),
      },
      {
        path: 'templates',
        loadComponent: () =>
          import('./templates/templates.component').then((m) => m.TemplatesComponent),
      },
      {
        path: 'settings',
        loadComponent: () =>
          import('./settings/settings.component').then((m) => m.SettingsComponent),
      },
    ],
  },
  { path: '**', redirectTo: 'dashboard' },
];
