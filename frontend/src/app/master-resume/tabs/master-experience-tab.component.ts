import { Component, inject } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { ConfirmService } from '../../core/services/confirm.service';
import { ToastService } from '../../core/services/toast.service';
import { MasterResumeFormService } from '../master-resume-form.service';
import { MonthYearFieldComponent } from '../month-year-field/month-year-field.component';
import { PARENT_FORM_VIEW_PROVIDERS } from './parent-form';

@Component({
  selector: 'app-master-experience-tab',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MonthYearFieldComponent,
  ],
  viewProviders: PARENT_FORM_VIEW_PROVIDERS,
  templateUrl: './master-experience-tab.component.html',
  styleUrl: './master-experience-tab.component.scss',
})
export class MasterExperienceTabComponent {
  private readonly masterForm = inject(MasterResumeFormService);
  private readonly confirmService = inject(ConfirmService);
  private readonly toast = inject(ToastService);

  get experiencesArray() {
    return this.masterForm.experiencesArray;
  }

  addExperience(): void {
    this.masterForm.addExperience();
  }

  removeExperience(index: number): void {
    const row = this.experiencesArray.at(index);
    this.confirmService
      .confirm(
        {
          title: 'Remove Work Experience?',
          message: `Remove "${row?.get('jobTitle')?.value || 'this role'}" from ${row?.get('companyName')?.value || 'your resume'}?`,
          confirmLabel: 'Remove',
          destructive: true,
        },
        { width: '380px' }
      )
      .subscribe(() => {
        this.experiencesArray.removeAt(index);
        this.toast.success('Work experience removed');
      });
  }
}
