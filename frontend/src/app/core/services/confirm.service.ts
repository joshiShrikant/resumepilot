import { Injectable, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { Observable, filter, map } from 'rxjs';
import {
  ConfirmDialogComponent,
  ConfirmDialogData,
} from '../../shared/components/confirm-dialog/confirm-dialog.component';

@Injectable({ providedIn: 'root' })
export class ConfirmService {
  private readonly dialog = inject(MatDialog);

  /**
   * Opens the confirm dialog. Emits once if the user confirms; completes
   * without emitting if they cancel. Chain follow-up work with switchMap.
   */
  confirm(data: ConfirmDialogData, options: { width?: string } = {}): Observable<void> {
    return this.dialog
      .open<ConfirmDialogComponent, ConfirmDialogData, boolean>(ConfirmDialogComponent, { data, ...options })
      .afterClosed()
      .pipe(
        filter((ok): ok is true => !!ok),
        map(() => undefined)
      );
  }
}
