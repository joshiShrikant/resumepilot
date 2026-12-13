import { Component, Input, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { PersonalDetails, ResumeSection, ResumeTemplate } from '../../../core/models/api.models';
import { LanguageService } from '../../../core/services/language.service';

@Component({
  selector: 'app-resume-preview',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './resume-preview.component.html',
  styleUrl: './resume-preview.component.scss',
})
export class ResumePreviewComponent {
  private readonly langService = inject(LanguageService);

  @Input() contact?: PersonalDetails | null;
  @Input() fallbackTitle = '';
  @Input() professionalSummary = '';
  @Input() sections: ResumeSection[] = [];
  @Input() template?: ResumeTemplate | null;
  @Input() languageCode = 'en';

  get templateKey(): string {
    return this.template?.templateKey || 'modern-professional';
  }

  get accentColor(): string {
    return (this.template?.layoutConfig?.['accentColor'] as string) || '#1e3a8a';
  }

  get secondaryColor(): string {
    return (this.template?.layoutConfig?.['secondaryColor'] as string) || '#475569';
  }

  get centeredHeader(): boolean {
    return (
      String(this.template?.layoutConfig?.['headerAlignment'] || '').toUpperCase() === 'CENTER' ||
      this.templateKey === 'classic-ats-friendly'
    );
  }

  get summaryHeadingText(): string {
    return this.langService.summaryHeading(this.languageCode);
  }

  get technologiesLabelText(): string {
    return this.langService.technologiesLabel(this.languageCode);
  }

  get techStackLabelText(): string {
    return this.langService.techStackLabel(this.languageCode);
  }

  get gpaLabelText(): string {
    return this.langService.gpaLabel(this.languageCode);
  }

  get degreeConnectorText(): string {
    return this.langService.degreeConnector(this.languageCode);
  }

  get contactLine(): string[] {
    if (!this.contact) return [];
    const items: string[] = [];
    if (this.contact.email) items.push(this.contact.email);
    if (this.contact.phone) items.push(this.contact.phone);
    if (this.contact.location) items.push(this.contact.location);
    if (this.contact.linkedinUrl) items.push(this.cleanUrl(this.contact.linkedinUrl));
    if (this.contact.githubUrl) items.push(this.cleanUrl(this.contact.githubUrl));
    if (this.contact.portfolioUrl) items.push(this.cleanUrl(this.contact.portfolioUrl));
    return items;
  }

  get visibleSections(): ResumeSection[] {
    return [...(this.sections || [])]
      .filter((s) => s.visible !== false)
      .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
  }

  asGroups(content: Record<string, unknown> | undefined): Record<string, unknown>[] {
    const groups = content?.['groups'];
    return Array.isArray(groups) ? (groups as Record<string, unknown>[]) : [];
  }

  asItems(content: Record<string, unknown> | undefined): Record<string, unknown>[] {
    const items = content?.['items'];
    return Array.isArray(items) ? (items as Record<string, unknown>[]) : [];
  }

  asStringArray(value: unknown): string[] {
    return Array.isArray(value) ? value.map((v) => String(v ?? '').trim()).filter(Boolean) : [];
  }

  str(value: unknown): string {
    return value == null ? '' : String(value).trim();
  }

  formatCategory(raw: unknown): string {
    return this.langService.formatCategory(raw, this.languageCode);
  }

  formatDates(start: unknown, end: unknown, current: unknown): string {
    const s = this.str(start);
    const e = current ? this.langService.presentLabel(this.languageCode) : this.str(end);
    if (s && e) return `${s} - ${e}`;
    return s || e;
  }

  cleanUrl(url: string): string {
    return url.trim().replace(/^https?:\/\/(www\.)?/i, '');
  }
}
