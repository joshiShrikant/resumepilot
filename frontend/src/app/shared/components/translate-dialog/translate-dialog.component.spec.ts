import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { TranslateDialogComponent, TranslateDialogData } from './translate-dialog.component';

describe('TranslateDialogComponent', () => {
  it('defaults to German (de) when source document is English and returns selected payload', async () => {
    const dialogRefSpy = jasmine.createSpyObj<MatDialogRef<TranslateDialogComponent>>('MatDialogRef', ['close']);
    const data: TranslateDialogData = {
      documentType: 'resume',
      title: 'Siemens - Java Engineer',
      currentLanguage: 'en',
    };

    await TestBed.configureTestingModule({
      imports: [TranslateDialogComponent, NoopAnimationsModule],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: MatDialogRef, useValue: dialogRefSpy },
        { provide: MAT_DIALOG_DATA, useValue: data },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(TranslateDialogComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    expect(comp.targetLanguage).toBe('de');
    expect(comp.selectedEnglishName()).toBe('German');

    comp.mode = 'NEW_COPY';
    comp.confirm();

    expect(dialogRefSpy.close).toHaveBeenCalledWith({
      targetLanguage: 'de',
      mode: 'NEW_COPY',
      preserveTechTermsAndCompanyNames: true,
    });
  });

  it('defaults to English (en) when source document is already German', async () => {
    const dialogRefSpy = jasmine.createSpyObj<MatDialogRef<TranslateDialogComponent>>('MatDialogRef', ['close']);
    const data: TranslateDialogData = {
      documentType: 'cover-letter',
      title: 'Bewerbung [DE]',
      currentLanguage: 'de',
    };

    await TestBed.configureTestingModule({
      imports: [TranslateDialogComponent, NoopAnimationsModule],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: MatDialogRef, useValue: dialogRefSpy },
        { provide: MAT_DIALOG_DATA, useValue: data },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(TranslateDialogComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    expect(comp.targetLanguage).toBe('en');
  });
});

