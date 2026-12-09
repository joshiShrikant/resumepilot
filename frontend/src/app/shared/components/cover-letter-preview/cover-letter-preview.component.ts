import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { PersonalDetails, ResumeTemplate } from '../../../core/models/api.models';

@Component({
  selector: 'app-cover-letter-preview',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div
      class="letter-sheet"
      [class.tpl-classic]="templateKey === 'classic-ats-friendly'"
      [class.tpl-technical]="templateKey === 'technical-engineer'"
      [style.--sheet-accent]="accentColor"
      [style.--sheet-secondary]="secondaryColor">
      <header class="letter-header" [class.centered]="centeredHeader">
        <h1>{{ contact?.fullName || signatureName || 'Candidate Name' }}</h1>
        @if (contactLine.length > 0) {
          <div class="contact-line">{{ contactLine.join('  |  ') }}</div>
        }
      </header>

      @if (letterDate) {
        <div class="letter-date">{{ letterDate }}</div>
      }

      @if (recipientLines.length > 0) {
        <div class="recipient-block">
          @for (line of recipientLines; track $index; let first = $first) {
            <div [class.recipient-primary]="first">{{ line }}</div>
          }
        </div>
      }

      @if (subjectLine) {
        <div class="subject-line">{{ subjectLine }}</div>
      }

      @if (salutation) {
        <p class="salutation">{{ salutation }}</p>
      }

      @if (openingParagraph) {
        <p class="body-para">{{ openingParagraph }}</p>
      }

      @for (para of bodyParagraphs; track $index) {
        @if (para.trim()) {
          <p class="body-para">{{ para }}</p>
        }
      }

      @if (closingParagraph) {
        <p class="body-para">{{ closingParagraph }}</p>
      }

      @if (signOff || signatureName) {
        <div class="signature-block">
          @if (signOff) {
            <div class="sign-off">{{ signOff }}</div>
          }
          @if (signatureName || contact?.fullName) {
            <div class="sig-name">{{ signatureName || contact?.fullName }}</div>
          }
        </div>
      }
    </div>
  `,
  styles: [`
    .letter-sheet {
      --sheet-accent: #1e3a8a;
      --sheet-secondary: #475569;
      background: #ffffff;
      color: #1e293b;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      box-shadow: 0 6px 24px rgba(15, 23, 42, 0.08);
      padding: 42px 46px;
      max-width: 820px;
      margin: 0 auto;
      font-family: 'Inter', Arial, sans-serif;
      font-size: 13.5px;
      line-height: 1.58;
    }
    .letter-sheet.tpl-classic {
      font-family: 'Times New Roman', Georgia, serif;
      --sheet-accent: #111827;
      --sheet-secondary: #374151;
    }
    .letter-sheet.tpl-technical {
      --sheet-accent: #0f766e;
      --sheet-secondary: #334155;
    }
    .letter-header {
      padding-bottom: 12px;
      margin-bottom: 22px;
      border-bottom: 1.5px solid var(--sheet-accent);
      &.centered {
        text-align: center;
      }
      h1 {
        margin: 0 0 4px;
        font-size: 22px;
        font-weight: 700;
        color: var(--sheet-accent);
      }
      .contact-line {
        font-size: 11.5px;
        color: var(--sheet-secondary);
        word-break: break-word;
      }
    }
    .letter-date {
      font-size: 12.5px;
      color: var(--sheet-secondary);
      margin-bottom: 16px;
    }
    .recipient-block {
      margin-bottom: 18px;
      font-size: 13px;
      color: #334155;
      .recipient-primary {
        font-weight: 700;
        color: #0f172a;
      }
    }
    .subject-line {
      font-weight: 700;
      font-size: 14px;
      color: var(--sheet-accent);
      margin-bottom: 14px;
    }
    .salutation {
      margin: 0 0 14px;
      font-weight: 500;
      color: #0f172a;
    }
    .body-para {
      margin: 0 0 14px;
      color: #1e293b;
      white-space: pre-line;
    }
    .signature-block {
      margin-top: 22px;
      .sign-off {
        margin-bottom: 20px;
      }
      .sig-name {
        font-weight: 700;
        color: #0f172a;
      }
    }
  `],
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

