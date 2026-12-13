import { Component, inject } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { ToastService } from '../../core/services/toast.service';
import { MasterResumeFormService } from '../master-resume-form.service';
import { PARENT_FORM_VIEW_PROVIDERS } from './parent-form';

const MAX_PHOTO_BYTES = 2 * 1024 * 1024;

@Component({
  selector: 'app-master-personal-tab',
  standalone: true,
  imports: [ReactiveFormsModule, MatButtonModule, MatCheckboxModule, MatFormFieldModule, MatIconModule, MatInputModule],
  viewProviders: PARENT_FORM_VIEW_PROVIDERS,
  templateUrl: './master-personal-tab.component.html',
  styleUrl: './master-personal-tab.component.scss',
})
export class MasterPersonalTabComponent {
  private readonly masterForm = inject(MasterResumeFormService);
  private readonly toast = inject(ToastService);
  readonly form = this.masterForm.form;

  onPhotoFileSelected(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    if (file.size > MAX_PHOTO_BYTES) {
      this.toast.error('Image must be under 2MB');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      this.masterForm.setPhoto(reader.result as string);
      this.toast.success('Profile photo updated');
    };
    reader.readAsDataURL(file);
  }

  removePhoto(): void {
    this.masterForm.clearPhoto();
    this.toast.info('Profile photo removed');
  }
}
