import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { PersonalDetails, ResumeTemplate } from '../../../core/models/api.models';

@Component({
  selector: 'app-cover-letter-preview',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './cover-letter-preview.component.html',
  styleUrl: './cover-letter-preview.component.scss',
})
export class CoverLetterPreviewComponent {
  @Input() contact?: PersonalDetails | null;
  @Input() companyName = '';
  @Input() recipientName = '';
  @Input() recipientTitle = '';
  @Input() companyAddress = '';
  @Input() letterDate = '';
  @Input() subjectLine = '';
  @Input() salutation = '';
  @Input() openingParagraph = '';
  @Input() bodyParagraphs: string[] = [];
  @Input() closingParagraph = '';
  @Input() signOff = '';
  @Input() signatureName = '';
  @Input() template?: ResumeTemplate | null;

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

  get recipientLines(): string[] {
    const lines: string[] = [];
    if (this.recipientName?.trim()) lines.push(this.recipientName.trim());
    if (this.recipientTitle?.trim()) lines.push(this.recipientTitle.trim());
    if (this.companyName?.trim()) lines.push(this.companyName.trim());
    if (this.companyAddress?.trim()) {
      for (const l of this.companyAddress.split(/\r?\n/)) {
        if (l.trim()) lines.push(l.trim());
      }
    }
    return lines;
  }

  private cleanUrl(url: string): string {
    return url.trim().replace(/^https?:\/\/(www\.)?/i, '');
  }
}

