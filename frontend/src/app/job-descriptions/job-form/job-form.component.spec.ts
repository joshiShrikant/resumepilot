import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { JobFormComponent } from './job-form.component';
import { JobService } from '../../core/services/job.service';
import { ToastService } from '../../core/services/toast.service';

describe('JobFormComponent', () => {
  let jobSpy: jasmine.SpyObj<JobService>;
  let toastSpy: jasmine.SpyObj<ToastService>;

  beforeEach(async () => {
    jobSpy = jasmine.createSpyObj('JobService', ['create', 'update', 'getById', 'uploadFile']);
    toastSpy = jasmine.createSpyObj('ToastService', ['success', 'error', 'info']);

    await TestBed.configureTestingModule({
      imports: [JobFormComponent, NoopAnimationsModule],
      providers: [
        provideRouter([]),
        { provide: JobService, useValue: jobSpy },
        { provide: ToastService, useValue: toastSpy },
      ],
    }).compileComponents();
  });

  it('creates job description and redirects to ATS analysis page', () => {
    const fixture = TestBed.createComponent(JobFormComponent);
    const comp = fixture.componentInstance;
    const router = TestBed.inject(Router);
    spyOn(router, 'navigate');

    jobSpy.create.and.returnValue(
      of({
        id: 42,
        companyName: 'Stripe',
        jobTitle: 'Staff Engineer',
        descriptionText: 'Minimum thirty character description for testing Java and Angular.',
        status: 'SAVED',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      })
    );

    comp.form.patchValue({
      companyName: 'Stripe',
      jobTitle: 'Staff Engineer',
      descriptionText: 'Minimum thirty character description for testing Java and Angular.',
    });

    comp.submit(true);

    expect(jobSpy.create).toHaveBeenCalled();
    expect(router.navigate).toHaveBeenCalledWith(['/ats-analysis', 42]);
  });
});

