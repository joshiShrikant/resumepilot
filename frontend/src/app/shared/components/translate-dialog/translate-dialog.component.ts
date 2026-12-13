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
  templateUrl: './translate-dialog.component.html',
  styleUrl: './translate-dialog.component.scss',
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

