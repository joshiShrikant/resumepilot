import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatRadioModule } from '@angular/material/radio';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { LanguageService } from '../../../core/services/language.service';
import { SupportedLanguage, TranslateDocumentRequest } from '../../../core/models/api.models';

export interface TranslateDialogData {
  documentType: 'resume' | 'cover-letter';
  title: string;
  currentLanguage: string;
}

@Component({
  selector: 'app-translate-dialog',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatDialogModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatSelectModule,
    MatRadioModule,
    MatCheckboxModule,
  ],
  template: `
    <h2 mat-dialog-title class="dlg-title">
      <mat-icon color="primary">translate</mat-icon>
      <span>Convert to German or EU Language</span>
    </h2>

    <mat-dialog-content class="dlg-content">
      <p class="dlg-sub">
        Translate <strong>{{ data.title }}</strong> from
        <span class="lang-pill">{{ langService.labelFor(data.currentLanguage) }}</span>
        while preserving factual accuracy.
      </p>

      <div class="quick-label">Quick Select Popular EU Targets</div>
      <div class="quick-chips">
        @for (lang of euQuickPicks(); track lang.code) {
          <button
            type="button"
            class="eu-chip"
            [class.selected]="targetLanguage === lang.code"
            [class.german]="lang.code === 'de'"
            (click)="targetLanguage = lang.code">
            <span class="code-tag">{{ lang.code.toUpperCase() }}</span>
            <span>{{ lang.englishName }}</span>
            <small>({{ lang.nativeName }})</small>
          </button>
        }
      </div>

      <mat-form-field appearance="outline" class="full-width" style="margin-top:14px;">
        <mat-label>All 24 EU Languages &amp; English</mat-label>
        <mat-select [(ngModel)]="targetLanguage">
          @for (lang of languages(); track lang.code) {
            <mat-option [value]="lang.code">
              [{{ lang.code.toUpperCase() }}] {{ lang.englishName }} &mdash; {{ lang.nativeName }}
            </mat-option>
          }
        </mat-select>
      </mat-form-field>

      <div class="mode-box">
        <div class="quick-label">Save Mode</div>
        <mat-radio-group [(ngModel)]="mode" class="mode-group">
          <mat-radio-button value="NEW_COPY">
            Create a separate localized {{ data.documentType === 'resume' ? 'resume' : 'cover letter' }} copy (Recommended &mdash; keeps English original intact)
          </mat-radio-button>
          <mat-radio-button value="NEW_VERSION">
            Save localized draft as a new version inside this document
          </mat-radio-button>
        </mat-radio-group>
      </div>

      <mat-checkbox [(ngModel)]="preserveTechTermsAndCompanyNames" style="margin-top:10px;">
        Preserve company names, universities, dates, URLs, and verified technical tool names verbatim
      </mat-checkbox>

      <div class="truth-note">
        <mat-icon>shield</mat-icon>
        <span>
          Factual numbers, dates, institutions, and verified skills remain untouched. Only section headers and narrative wording adapt to {{ selectedLabel() }}.
        </span>
      </div>
    </mat-dialog-content>

    <mat-dialog-actions align="end">
      <button mat-button type="button" (click)="dialogRef.close()">Cancel</button>
      <button mat-flat-button color="primary" type="button" (click)="confirm()" [disabled]="!targetLanguage">
        <mat-icon>translate</mat-icon>
        <span>Convert to {{ selectedEnglishName() }}</span>
      </button>
    </mat-dialog-actions>
  `,
  styles: [`
    .dlg-title {
      display: flex;
      align-items: center;
      gap: 10px;
      margin: 0;
    }
    .dlg-content {
      min-width: min(520px, 84vw);
      padding-top: 6px;
    }
    .dlg-sub {
      margin: 0 0 14px;
      color: #334155;
      line-height: 1.45;
    }
    .lang-pill {
      display: inline-block;
      padding: 2px 8px;
      border-radius: 999px;
      background: #e2e8f0;
      font-size: 0.82rem;
      font-weight: 600;
    }
    .quick-label {
      font-size: 0.78rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: #64748b;
      margin-bottom: 8px;
    }
    .quick-chips {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .eu-chip {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 7px 11px;
      border-radius: 8px;
      border: 1.5px solid #cbd5e1;
      background: #ffffff;
      cursor: pointer;
      font-size: 0.85rem;
      color: #0f172a;
      &.german {
        border-color: #93c5fd;
        background: #f8fafc;
      }
      &.selected {
        border-color: #1e3a8a;
        background: #eff6ff;
        font-weight: 600;
      }
      .code-tag {
        font-size: 0.72rem;
        font-weight: 700;
        padding: 1px 5px;
        border-radius: 4px;
        background: #e2e8f0;
      }
      small {
        color: #64748b;
      }
    }
    .mode-box {
      padding: 12px;
      border-radius: 8px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
    }
    .mode-group {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .truth-note {
      margin-top: 12px;
      display: flex;
      gap: 8px;
      align-items: flex-start;
      padding: 10px 12px;
      border-radius: 8px;
      background: #f0fdf4;
      border: 1px solid #bbf7d0;
      color: #14532d;
      font-size: 0.82rem;
    }
  `],
})
export class TranslateDialogComponent implements OnInit {
  readonly dialogRef = inject(MatDialogRef<TranslateDialogComponent, TranslateDocumentRequest>);
  readonly data = inject<TranslateDialogData>(MAT_DIALOG_DATA);
  readonly langService = inject(LanguageService);

  readonly languages = signal<SupportedLanguage[]>(this.langService.languages());

  targetLanguage = 'de';
  mode: 'NEW_COPY' | 'NEW_VERSION' = 'NEW_COPY';
  preserveTechTermsAndCompanyNames = true;

  ngOnInit(): void {
    const curr = this.langService.normalize(this.data.currentLanguage);
    this.targetLanguage = curr === 'de' ? 'en' : 'de';

    this.langService.loadLanguages().subscribe((list) => {
      this.languages.set(list);
    });
  }

  euQuickPicks(): SupportedLanguage[] {
    const picks = this.languages().filter((l) => l.euPriority && l.code !== this.langService.normalize(this.data.currentLanguage));
    return picks.length > 0 ? picks.slice(0, 7) : this.languages().slice(0, 7);
  }

  selectedEnglishName(): string {
    return this.langService.resolve(this.targetLanguage).englishName;
  }

  selectedLabel(): string {
    return this.langService.labelFor(this.targetLanguage);
  }

  confirm(): void {
    this.dialogRef.close({
      targetLanguage: this.targetLanguage,
      mode: this.mode,
      preserveTechTermsAndCompanyNames: this.preserveTechTermsAndCompanyNames,
    });
  }
}

