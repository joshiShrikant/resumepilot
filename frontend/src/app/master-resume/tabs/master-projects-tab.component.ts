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
  selector: 'app-master-projects-tab',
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
  templateUrl: './master-projects-tab.component.html',
  styleUrl: './master-projects-tab.component.scss',
})
export class MasterProjectsTabComponent {
  private readonly masterForm = inject(MasterResumeFormService);
  private readonly confirmService = inject(ConfirmService);
  private readonly toast = inject(ToastService);

  get projectsArray() {
    return this.masterForm.projectsArray;
  }

  addProject(): void {
    this.masterForm.addProject();
  }

  removeProject(index: number): void {
    this.confirmService
      .confirm(
        {
          title: 'Remove Project?',
          message: `Remove "${this.projectsArray.at(index)?.get('projectName')?.value || 'this project'}"?`,
          confirmLabel: 'Remove',
          destructive: true,
        },
        { width: '380px' }
      )
      .subscribe(() => {
        this.projectsArray.removeAt(index);
        this.toast.success('Project removed');
      });
  }
}
