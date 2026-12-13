import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { of } from 'rxjs';
import { ConfirmService } from './confirm.service';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog/confirm-dialog.component';

describe('ConfirmService', () => {
  let dialogSpy: jasmine.SpyObj<MatDialog>;
  let service: ConfirmService;

  beforeEach(() => {
    dialogSpy = jasmine.createSpyObj('MatDialog', ['open']);
    TestBed.configureTestingModule({ providers: [{ provide: MatDialog, useValue: dialogSpy }] });
    service = TestBed.inject(ConfirmService);
  });

  function closeWith(result: unknown) {
    dialogSpy.open.and.returnValue({ afterClosed: () => of(result) } as any);
  }

  it('emits when confirmed and passes data and options through', () => {
    closeWith(true);
    const next = jasmine.createSpy('next');
    service.confirm({ title: 'T', message: 'M' }, { width: '400px' }).subscribe(next);
    expect(next).toHaveBeenCalledTimes(1);
    expect(dialogSpy.open).toHaveBeenCalledWith(ConfirmDialogComponent, {
      data: { title: 'T', message: 'M' },
      width: '400px',
    });
  });

  it('completes without emitting when cancelled or dismissed', () => {
    for (const result of [false, undefined]) {
      closeWith(result);
      const next = jasmine.createSpy('next');
      const complete = jasmine.createSpy('complete');
      service.confirm({ title: 'T', message: 'M' }).subscribe({ next, complete });
      expect(next).not.toHaveBeenCalled();
      expect(complete).toHaveBeenCalled();
    }
  });
});
