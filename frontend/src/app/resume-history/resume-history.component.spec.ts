import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { HttpResponse, provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { MatDialog } from '@angular/material/dialog';
import { of } from 'rxjs';
import { ResumeHistoryComponent } from './resume-history.component';
import { ResumeService } from '../core/services/resume.service';
import { ToastService } from '../core/services/toast.service';
import { FileDownloadService } from '../core/services/file-download.service';

describe('ResumeHistoryComponent', () => {
  let resumeSpy: jasmine.SpyObj<ResumeService>;
  let toastSpy: jasmine.SpyObj<ToastService>;

  beforeEach(async () => {
    resumeSpy = jasmine.createSpyObj('ResumeService', [
      'list',
      'exportFile',
      'duplicate',
      'delete',
    ]);
    resumeSpy.list.and.returnValue(
      of({
        items: [
          {
            id: 9,
            jobDescriptionId: 3,
            templateId: 1,
            templateName: 'Modern Professional',
            title: 'Stripe - Java Engineer',
            companyName: 'Stripe',
            jobTitle: 'Java Engineer',
            status: 'FINALIZED',
            estimatedAtsScore: 84,
            currentVersionNumber: 2,
            createdAt: new Date().toISOString(),
          },
        ],
        page: 0,
        size: 10,
        totalElements: 1,
        totalPages: 1,
        first: true,
        last: true,
      })
    );
    toastSpy = jasmine.createSpyObj('ToastService', ['success', 'error', 'info']);

    await TestBed.configureTestingModule({
      imports: [ResumeHistoryComponent, NoopAnimationsModule],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ResumeService, useValue: resumeSpy },
        { provide: ToastService, useValue: toastSpy },
        { provide: MatDialog, useValue: jasmine.createSpyObj('MatDialog', ['open']) },
      ],
    }).compileComponents();
  });

  it('lists resume history items and exports PDF on click', () => {
    const fixture = TestBed.createComponent(ResumeHistoryComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    expect(comp.resumes().length).toBe(1);
    const item = comp.resumes()[0];

    resumeSpy.exportFile.and.returnValue(of(new HttpResponse({ body: new Blob(['%PDF']) })));
    const saveSpy = spyOn(TestBed.inject(FileDownloadService), 'save').and.returnValue('Stripe_Java_Engineer_Resume.pdf');

    comp.download(item, 'pdf');

    expect(resumeSpy.exportFile).toHaveBeenCalledWith(9, 'pdf');
    expect(saveSpy).toHaveBeenCalled();
    expect(toastSpy.success).toHaveBeenCalledWith('Downloaded Stripe_Java_Engineer_Resume.pdf');
  });
});

