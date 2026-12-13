import { inject } from '@angular/core';
import { ControlContainer } from '@angular/forms';

/**
 * Lets a tab component's template use formGroupName/formArrayName/
 * formControlName against the page's <form [formGroup]>.
 */
export const PARENT_FORM_VIEW_PROVIDERS = [
  { provide: ControlContainer, useFactory: () => inject(ControlContainer, { skipSelf: true }) },
];
