import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { By } from '@angular/platform-browser';
import { ApplicationTrackerComponent } from './application-tracker.component';
import { ReviewDeskComponent } from './review-desk.component';
import { ProfileDefaultsComponent } from './profile-defaults.component';
import { ToastService } from '../../core/services/toast.service';
import { AutoApplyApplication } from '../../core/models/api.models';
import { quickCopyEntries } from '../auto-apply.utils';

const app = {
  id: 3,
  companyName: 'Acme',
  jobTitle: 'Dev',
  atsPlatform: 'LEVER',
  status: 'READY_TO_APPLY',
  scrapeStatus: 'SCRAPED',
  fieldsDetectedCount: 0,
  fieldsFilledCount: 0,
  screeningQa: [],
  updatedAt: '2026-01-01T00:00:00Z',
} as unknown as AutoApplyApplication;

@Component({
  standalone: true,
  imports: [ApplicationTrackerComponent, ReviewDeskComponent],
  template: `
    <app-application-tracker [items]="items" [total]="1" [(search)]="search" [(status)]="status" />
    <app-review-desk [app]="active()" [(newQuestion)]="question" [(notes)]="notes" />
  `,
})
class HostComponent {
  items = [app];
  search = '';
  status = '';
  question = '';
  notes = 'first';
  active = signal<AutoApplyApplication | null>(null);
}

describe('Auto-apply parts', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HostComponent, ProfileDefaultsComponent, NoopAnimationsModule],
      providers: [provideRouter([]), { provide: ToastService, useValue: jasmine.createSpyObj('ToastService', ['success', 'info']) }],
    }).compileComponents();
  });

  it('tracker two-way binds filters and emits row actions', () => {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const tracker = fixture.debugElement.query(By.directive(ApplicationTrackerComponent)).componentInstance as ApplicationTrackerComponent;

    tracker.status.set('APPLIED');
    expect(fixture.componentInstance.status).toBe('APPLIED');

    const applied = jasmine.createSpy('markApplied');
    tracker.markApplied.subscribe(applied);
    const buttons = fixture.debugElement.queryAll(By.css('.tracker-row button'));
    const appliedButton = buttons.find((b) => (b.nativeElement as HTMLElement).textContent?.includes('Applied'))!;
    appliedButton.nativeElement.click();
    expect(applied).toHaveBeenCalledWith(app);
  });

  it('review desk shows onboarding until a packet is active, then binds notes both ways', () => {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.onboarding-box')).not.toBeNull();

    fixture.componentInstance.active.set(app);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.onboarding-box')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Acme — Dev');

    const desk = fixture.debugElement.query(By.directive(ReviewDeskComponent)).componentInstance as ReviewDeskComponent;
    expect(desk.notes()).toBe('first');
    desk.notes.set('changed');
    expect(fixture.componentInstance.notes).toBe('changed');
  });

  it('profile defaults adds Q&A rules to the profile in place', () => {
    const fixture = TestBed.createComponent(ProfileDefaultsComponent);
    const profile = { customQaPairs: [] } as any;
    fixture.componentInstance.profile = profile;
    fixture.detectChanges();
    fixture.componentInstance.addProfileQaPair();
    expect(profile.customQaPairs).toEqual([{ question: '', answer: '' }]);
  });

  it('quickCopyEntries lists candidate fields in display order', () => {
    const entries = quickCopyEntries({ firstName: 'Ada', lastName: 'L', email: 'a@x' } as any);
    expect(entries.slice(0, 3)).toEqual([
      { label: 'First Name', value: 'Ada' },
      { label: 'Last Name', value: 'L' },
      { label: 'Email', value: 'a@x' },
    ]);
    expect(entries.length).toBe(12);
  });
});
