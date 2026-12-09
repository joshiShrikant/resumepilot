import { Component, Input, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { PersonalDetails, ResumeSection, ResumeTemplate } from '../../../core/models/api.models';
import { LanguageService } from '../../../core/services/language.service';

@Component({
  selector: 'app-resume-preview',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div
      class="resume-sheet"
      [class.tpl-classic]="templateKey === 'classic-ats-friendly'"
      [class.tpl-technical]="templateKey === 'technical-engineer'"
      [style.--sheet-accent]="accentColor"
      [style.--sheet-secondary]="secondaryColor">
      <header class="sheet-header" [class.centered]="centeredHeader">
        <div class="header-main-row" [class.centered]="centeredHeader">
          @if (contact?.includePhoto && contact?.photoUrl) {
            <img [src]="contact!.photoUrl" class="resume-header-photo" alt="Candidate photo">
          }
          <div class="header-text-block">
            <h1>{{ contact?.fullName || fallbackTitle || 'Candidate Name' }}</h1>
            @if (contactLine.length > 0) {
              <div class="contact-line">{{ contactLine.join('  |  ') }}</div>
            }
          </div>
        </div>
      </header>

      @if (professionalSummary) {
        <section class="sheet-section">
          <h2>{{ summaryHeadingText }}</h2>
          <p class="summary-text">{{ professionalSummary }}</p>
        </section>
      }

      @for (sec of visibleSections; track sec.sectionType + '_' + $index) {
        <section class="sheet-section">
          <h2>{{ sec.sectionTitle || sec.sectionType }}</h2>

          @switch (sec.sectionType) {
            @case ('SKILLS') {
              <div class="skills-list">
                @for (grp of asGroups(sec.content); track $index) {
                  @if (asStringArray(grp['skills']).length > 0) {
                    <div class="skill-row">
                      <strong>{{ formatCategory(grp['category']) }}:</strong>
                      <span>{{ asStringArray(grp['skills']).join(', ') }}</span>
                    </div>
                  }
                }
              </div>
            }

            @case ('EXPERIENCE') {
              @for (item of asItems(sec.content); track $index) {
                <div class="entry">
                  <div class="entry-top">
                    <span class="entry-heading">{{ str(item['jobTitle']) }}</span>
                    <span class="entry-dates">{{ formatDates(item['startDate'], item['endDate'], item['current']) }}</span>
                  </div>
                  <div class="entry-sub">
                    {{ str(item['companyName']) }}@if (str(item['location'])) { — {{ str(item['location']) }} }
                  </div>
                  @if (asStringArray(item['bullets']).length > 0) {
                    <ul>
                      @for (b of asStringArray(item['bullets']); track $index) {
                        <li>{{ b }}</li>
                      }
                    </ul>
                  }
                  @if (asStringArray(item['technologies']).length > 0) {
                    <div class="tech-line">{{ technologiesLabelText }}: {{ asStringArray(item['technologies']).join(', ') }}</div>
                  }
                </div>
              }
            }

            @case ('PROJECTS') {
              @for (item of asItems(sec.content); track $index) {
                <div class="entry">
                  <div class="entry-top">
                    <span class="entry-heading">{{ str(item['projectName']) }}</span>
                    @if (str(item['projectUrl'])) {
                      <span class="entry-dates">{{ cleanUrl(str(item['projectUrl'])) }}</span>
                    }
                  </div>
                  @if (str(item['role'])) {
                    <div class="entry-sub">{{ str(item['role']) }}</div>
                  }
                  @if (str(item['description'])) {
                    <p class="entry-desc">{{ str(item['description']) }}</p>
                  }
                  @if (asStringArray(item['bullets']).length > 0) {
                    <ul>
                      @for (b of asStringArray(item['bullets']); track $index) {
                        <li>{{ b }}</li>
                      }
                    </ul>
                  }
                  @if (asStringArray(item['technologies']).length > 0) {
                    <div class="tech-line">{{ techStackLabelText }}: {{ asStringArray(item['technologies']).join(', ') }}</div>
                  }
                </div>
              }
            }

            @case ('EDUCATION') {
              @for (item of asItems(sec.content); track $index) {
                <div class="entry">
                  <div class="entry-top">
                    <span class="entry-heading">
                      {{ str(item['degree']) }}@if (str(item['fieldOfStudy'])) { {{ degreeConnectorText }} {{ str(item['fieldOfStudy']) }} }
                    </span>
                    <span class="entry-dates">{{ formatDates(item['startDate'], item['endDate'], false) }}</span>
                  </div>
                  <div class="entry-sub">
                    {{ str(item['institution']) }}@if (str(item['location'])) {, {{ str(item['location']) }} }
                  </div>
                  @if (str(item['gpa']) || str(item['honors'])) {
                    <div class="entry-desc">
                      @if (str(item['gpa'])) { {{ gpaLabelText }}: {{ str(item['gpa']) }} }
                      @if (str(item['gpa']) && str(item['honors'])) { | }
                      {{ str(item['honors']) }}
                    </div>
                  }
                </div>
              }
            }

            @case ('CERTIFICATIONS') {
              <ul class="flat-list">
                @for (item of asItems(sec.content); track $index) {
                  <li>
                    <strong>{{ str(item['name']) }}</strong>
                    @if (str(item['issuingOrganization'])) { — {{ str(item['issuingOrganization']) }} }
                    @if (str(item['issueDate'])) { ({{ str(item['issueDate']) }}) }
                    @if (str(item['credentialId'])) { [ID: {{ str(item['credentialId']) }}] }
                  </li>
                }
              </ul>
            }

            @default {
              @if (asStringArray(sec.content['items']).length > 0) {
                <ul class="flat-list">
                  @for (line of asStringArray(sec.content['items']); track $index) {
                    <li>{{ line }}</li>
                  }
                </ul>
              }
              @if (str(sec.content['text'])) {
                <p class="entry-desc">{{ str(sec.content['text']) }}</p>
              }
            }
          }
        </section>
      }
    </div>
  `,
  styles: [`
    .resume-sheet {
      --sheet-accent: #1e3a8a;
      --sheet-secondary: #475569;
      background: #ffffff;
      color: #1e293b;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      box-shadow: 0 6px 24px rgba(15, 23, 42, 0.08);
      padding: 36px 40px;
      max-width: 820px;
      margin: 0 auto;
      font-family: 'Inter', Arial, sans-serif;
      font-size: 13px;
      line-height: 1.45;
    }
    .resume-sheet.tpl-classic {
      font-family: 'Times New Roman', Georgia, serif;
      --sheet-accent: #111827;
      --sheet-secondary: #374151;
    }
    .resume-sheet.tpl-technical {
      --sheet-accent: #0f766e;
      --sheet-secondary: #334155;
      padding: 30px 36px;
      font-size: 12.6px;
    }
    .sheet-header {
      margin-bottom: 14px;
      &.centered {
        text-align: center;
      }
      .header-main-row {
        display: flex;
        align-items: center;
        gap: 16px;
        &.centered {
          flex-direction: column;
          justify-content: center;
          text-align: center;
        }
      }
      .header-text-block {
        flex: 1;
      }
      .resume-header-photo {
        width: 60px;
        height: 60px;
        border-radius: 50%;
        object-fit: cover;
        border: 2px solid var(--sheet-accent, #1e3a8a);
        box-shadow: 0 2px 5px rgba(0, 0, 0, 0.12);
        flex-shrink: 0;
      }
      h1 {
        margin: 0 0 4px;
        font-size: 22px;
        font-weight: 700;
        color: var(--sheet-accent);
        letter-spacing: -0.01em;
      }
      .contact-line {
        font-size: 11.5px;
        color: var(--sheet-secondary);
        word-break: break-word;
      }
    }
    .sheet-section {
      margin-top: 14px;
      h2 {
        margin: 0 0 7px;
        font-size: 12px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        color: var(--sheet-accent);
        border-bottom: 1.5px solid var(--sheet-accent);
        padding-bottom: 2px;
      }
    }
    .summary-text, .entry-desc {
      margin: 0 0 6px;
      color: #1e293b;
    }
    .skills-list {
      display: flex;
      flex-direction: column;
      gap: 4px;
      font-size: 12.4px;
    }
    .entry {
      margin-bottom: 10px;
    }
    .entry-top {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 12px;
    }
    .entry-heading {
      font-weight: 700;
      color: #0f172a;
      font-size: 13.2px;
    }
    .entry-dates {
      font-size: 11.5px;
      color: var(--sheet-secondary);
      white-space: nowrap;
    }
    .entry-sub {
      font-style: italic;
      color: var(--sheet-secondary);
      font-size: 12.2px;
      margin-bottom: 4px;
    }
    ul {
      margin: 3px 0 4px;
      padding-left: 18px;
      li {
        margin-bottom: 2px;
      }
    }
    .tech-line {
      font-size: 11.5px;
      font-style: italic;
      color: var(--sheet-secondary);
      margin-top: 2px;
    }
  `],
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
