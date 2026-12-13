import { Component, EventEmitter, Input, Output, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { AutoApplyProfile } from '../../core/models/api.models';

/** Reusable applicant defaults. Edits `profile` in place; the page saves it. */
@Component({
  selector: 'app-profile-defaults',
  standalone: true,
  imports: [FormsModule, MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule, MatSlideToggleModule],
  templateUrl: './profile-defaults.component.html',
  styleUrl: './profile-defaults.component.scss',
})
export class ProfileDefaultsComponent {
  @Input({ required: true }) profile!: AutoApplyProfile;
  readonly saving = input(false);
  @Output() readonly save = new EventEmitter<void>();

  addProfileQaPair(): void {
    this.profile.customQaPairs.push({ question: '', answer: '' });
  }
}
