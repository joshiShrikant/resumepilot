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
  templateUrl: './main-shell.component.html',
  styleUrl: './main-shell.component.scss',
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

