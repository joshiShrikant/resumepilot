import { Component, inject } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MasterResumeFormService } from '../master-resume-form.service';
import { PARENT_FORM_VIEW_PROVIDERS } from './parent-form';

@Component({
  selector: 'app-master-education-tab',
  standalone: true,
  imports: [ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule],
  viewProviders: PARENT_FORM_VIEW_PROVIDERS,
  templateUrl: './master-education-tab.component.html',
  styleUrl: './master-education-tab.component.scss',
})
export class MasterEducationTabComponent {
  private readonly masterForm = inject(MasterResumeFormService);

  get educationArray() {
    return this.masterForm.educationArray;
  }

  get certificationsArray() {
    return this.masterForm.certificationsArray;
  }

  addEducation(): void {
    this.masterForm.addEducation();
  }

  addCertification(): void {
    this.masterForm.addCertification();
  }
}
