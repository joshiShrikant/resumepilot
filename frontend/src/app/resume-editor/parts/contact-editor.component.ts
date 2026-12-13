import { Component, EventEmitter, Input, Output, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { PersonalDetails } from '../../core/models/api.models';
import { ToastService } from '../../core/services/toast.service';

const MAX_PHOTO_BYTES = 2 * 1024 * 1024;

/** Edits the draft's contact details and photo in place; emits `changed` after each edit. */
@Component({
  selector: 'app-resume-contact-editor',
  standalone: true,
  imports: [FormsModule, MatButtonModule, MatCheckboxModule, MatFormFieldModule, MatIconModule, MatInputModule],
  templateUrl: './contact-editor.component.html',
  styleUrl: './contact-editor.component.scss',
})
export class ResumeContactEditorComponent {
  private readonly toast = inject(ToastService);

  @Input({ required: true }) contact!: PersonalDetails;
  @Output() readonly changed = new EventEmitter<void>();

  recordMutation(): void {
    this.changed.emit();
  }

  onEditorPhotoSelected(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    if (file.size > MAX_PHOTO_BYTES) {
      this.toast.error('Image must be under 2MB');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      this.contact.photoUrl = reader.result as string;
      this.contact.includePhoto = true;
      this.recordMutation();
      this.toast.success('Resume photo updated');
    };
    reader.readAsDataURL(file);
  }

  removeEditorPhoto(): void {
    this.contact.photoUrl = undefined;
    this.contact.includePhoto = false;
    this.recordMutation();
    this.toast.info('Photo removed from this resume');
  }
}
