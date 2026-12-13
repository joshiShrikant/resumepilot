import { Component, input } from '@angular/core';
import { AbstractControl, FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatDatepicker, MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { formatMonthYear, parseMonthYear } from '../month-year';

/**
 * Read-only text field that stores "Mon YYYY" and opens a month picker.
 * Needs a DateAdapter from an ancestor (MasterResumeComponent provides one).
 */
@Component({
  selector: 'app-month-year-field',
  standalone: true,
  imports: [ReactiveFormsModule, MatDatepickerModule, MatFormFieldModule, MatInputModule],
  templateUrl: './month-year-field.component.html',
  styleUrl: './month-year-field.component.scss',
  host: { style: 'display: contents' },
})
export class MonthYearFieldComponent {
  readonly control = input.required<FormControl, AbstractControl | null>({
    transform: (c) => c as FormControl,
  });
  readonly label = input.required<string>();
  readonly requiredMessage = input('This field is required');
  /** Disables picking, e.g. for an end date while "current" is ticked. */
  readonly disabled = input(false);

  readonly parseMonthYear = parseMonthYear;

  onMonthSelected(date: Date, picker: MatDatepicker<Date>): void {
    if (date instanceof Date && !Number.isNaN(date.getTime())) {
      const ctrl = this.control();
      ctrl.setValue(formatMonthYear(date));
      ctrl.markAsTouched();
      ctrl.updateValueAndValidity();
    }
    picker.close();
  }
}
