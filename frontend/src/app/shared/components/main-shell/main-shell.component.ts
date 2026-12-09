import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, RouterOutlet } from '@angular/router';
import { BreakpointObserver, Breakpoints } from '@angular/cdk/layout';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatListModule } from '@angular/material/list';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatMenuModule } from '@angular/material/menu';
import { MatDividerModule } from '@angular/material/divider';
import { MatTooltipModule } from '@angular/material/tooltip';
import { AuthService } from '../../../core/services/auth.service';
import { AiService } from '../../../core/services/ai.service';
import { AiProviderStatus } from '../../../core/models/api.models';

interface NavLink {
  label: string;
  route: string;
  icon: string;
  exact?: boolean;
}

@Component({
  selector: 'app-main-shell',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    RouterOutlet,
    MatSidenavModule,
    MatToolbarModule,
    MatListModule,
    MatIconModule,
    MatButtonModule,
    MatMenuModule,
    MatDividerModule,
    MatTooltipModule,
  ],
  template: `
    <mat-sidenav-container class="shell-container">
      <mat-sidenav
        [mode]="isMobile() ? 'over' : 'side'"
        [opened]="!isMobile() || mobileMenuOpen()"
        (closedStart)="mobileMenuOpen.set(false)"
        class="shell-sidenav">
        <div class="brand-header">
          <div class="brand-logo">RP</div>
          <div>
            <div class="brand-name">ResumePilot AI</div>
            <div class="brand-sub">Intelligent ATS Studio</div>
          </div>
        </div>

        <mat-nav-list class="nav-list">
          @for (link of navLinks; track link.route) {
            <a
              mat-list-item
              [routerLink]="link.route"
              routerLinkActive="active-link"
              [routerLinkActiveOptions]="{ exact: !!link.exact }"
              (click)="isMobile() && mobileMenuOpen.set(false)">
              <mat-icon matListItemIcon>{{ link.icon }}</mat-icon>
              <span matListItemTitle>{{ link.label }}</span>
            </a>
          }
        </mat-nav-list>

        <div class="sidenav-footer">
          @if (aiStatus()) {
            <div class="ai-status-box" matTooltip="Configured backend AI provider">
              <div class="ai-dot" [class.live]="!aiStatus()!.mockMode"></div>
              <div>
                <div class="ai-label">AI: {{ aiStatus()!.activeProvider | uppercase }}</div>
                <div class="ai-model">{{ aiStatus()!.configuredModel }}</div>
              </div>
            </div>
          }
        </div>
      </mat-sidenav>

      <mat-sidenav-content class="shell-content">
        <mat-toolbar class="shell-toolbar">
          @if (isMobile()) {
            <button mat-icon-button (click)="mobileMenuOpen.set(!mobileMenuOpen())" aria-label="Toggle navigation">
              <mat-icon>menu</mat-icon>
            </button>
          }

          <span class="toolbar-spacer"></span>

          <a mat-flat-button color="primary" routerLink="/generate" class="quick-cta">
            <mat-icon>auto_awesome</mat-icon>
            <span>Create Tailored Resume</span>
          </a>

          <button mat-button [matMenuTriggerFor]="userMenu" class="user-menu-btn">
            <mat-icon>account_circle</mat-icon>
            <span class="user-name">{{ authService.currentUser()?.fullName || 'Account' }}</span>
            <mat-icon>expand_more</mat-icon>
          </button>

          <mat-menu #userMenu="matMenu">
            <div class="menu-user-info" disabled>
              <strong>{{ authService.currentUser()?.fullName }}</strong>
              <small>{{ authService.currentUser()?.email }}</small>
            </div>
            <mat-divider></mat-divider>
            <a mat-menu-item routerLink="/master-resume">
              <mat-icon>badge</mat-icon>
              <span>My Master Resume</span>
            </a>
            <a mat-menu-item routerLink="/settings">
              <mat-icon>settings</mat-icon>
              <span>Settings</span>
            </a>
            <mat-divider></mat-divider>
            <button mat-menu-item (click)="authService.logout()">
              <mat-icon color="warn">logout</mat-icon>
              <span>Logout</span>
            </button>
          </mat-menu>
        </mat-toolbar>

        <main class="shell-main">
          <router-outlet></router-outlet>
        </main>
      </mat-sidenav-content>
    </mat-sidenav-container>
  `,
  styles: [`
    .shell-container {
      height: 100vh;
    }
    .shell-sidenav {
      width: 260px;
      background: #ffffff;
      border-right: 1px solid #e2e8f0;
      display: flex;
      flex-direction: column;
    }
    .brand-header {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 18px 20px;
      border-bottom: 1px solid #f1f5f9;
    }
    .brand-logo {
      width: 36px;
      height: 36px;
      border-radius: 10px;
      background: linear-gradient(135deg, #1e3a8a, #0d9488);
      color: #ffffff;
      font-weight: 700;
      font-size: 0.95rem;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .brand-name {
      font-weight: 700;
      font-size: 1rem;
      color: #0f172a;
      line-height: 1.2;
    }
    .brand-sub {
      font-size: 0.72rem;
      color: #64748b;
    }
    .nav-list {
      padding: 10px 10px;
      flex: 1;
      a {
        border-radius: 8px;
        margin-bottom: 4px;
        color: #334155;
      }
      .active-link {
        background: #eff6ff;
        color: #1e3a8a;
        font-weight: 600;
        mat-icon {
          color: #1e3a8a;
        }
      }
    }
    .sidenav-footer {
      padding: 14px 16px;
      border-top: 1px solid #f1f5f9;
    }
    .ai-status-box {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 8px 10px;
      border-radius: 8px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
    }
    .ai-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #d97706;
      flex-shrink: 0;
      &.live {
        background: #16a34a;
      }
    }
    .ai-label {
      font-size: 0.75rem;
      font-weight: 600;
      color: #0f172a;
    }
    .ai-model {
      font-size: 0.7rem;
      color: #64748b;
    }
    .shell-content {
      display: flex;
      flex-direction: column;
      background: #f8fafc;
    }
    .shell-toolbar {
      background: #ffffff;
      border-bottom: 1px solid #e2e8f0;
      position: sticky;
      top: 0;
      z-index: 20;
      gap: 10px;
    }
    .toolbar-spacer {
      flex: 1;
    }
    .quick-cta {
      border-radius: 8px;
    }
    .user-menu-btn {
      color: #0f172a;
    }
    .menu-user-info {
      padding: 10px 16px;
      display: flex;
      flex-direction: column;
      small {
        color: #64748b;
      }
    }
    .shell-main {
      min-height: calc(100vh - 64px);
    }
    @media (max-width: 600px) {
      .user-name {
        display: none;
      }
      .quick-cta span {
        display: none;
      }
    }
  `],
})
export class MainShellComponent implements OnInit {
  readonly authService = inject(AuthService);
  private readonly aiService = inject(AiService);
  private readonly breakpointObserver = inject(BreakpointObserver);

  readonly isMobile = signal(false);
  readonly mobileMenuOpen = signal(false);
  readonly aiStatus = signal<AiProviderStatus | null>(null);

  readonly navLinks: NavLink[] = [
    { label: 'Dashboard', route: '/dashboard', icon: 'dashboard', exact: true },
    { label: 'My Master Resume', route: '/master-resume', icon: 'assignment_ind' },
    { label: 'Create New Resume', route: '/generate', icon: 'auto_awesome' },
    { label: 'Cover Letters', route: '/cover-letters', icon: 'mail_outline' },
    { label: 'Job Applications', route: '/jobs', icon: 'work_outline' },
    { label: 'Auto Apply', route: '/auto-apply', icon: 'rocket_launch' },
    { label: 'Mock Test', route: '/mock-test', icon: 'quiz' },
    { label: 'Resume History', route: '/history', icon: 'history' },
    { label: 'Templates', route: '/templates', icon: 'style' },
    { label: 'Settings', route: '/settings', icon: 'settings' },
  ];

  ngOnInit(): void {
    this.breakpointObserver.observe([Breakpoints.Handset, Breakpoints.Small]).subscribe((res) => {
      this.isMobile.set(res.matches);
    });
    this.aiService.getStatus().subscribe({
      next: (status) => this.aiStatus.set(status),
      error: () => {
        /* ignore if offline */
      },
    });
  }
}

