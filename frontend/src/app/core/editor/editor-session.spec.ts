import { DestroyRef } from '@angular/core';
import { fakeAsync, tick } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { EditorSession } from './editor-session';
import { UserService } from '../services/user.service';

interface Draft {
  text: string;
}

describe('EditorSession', () => {
  let draft: Draft;
  let autosave: jasmine.Spy;
  let userSpy: jasmine.SpyObj<UserService>;
  let destroyCallbacks: (() => void)[];
  let session: EditorSession<Draft>;

  const destroyRef = {
    onDestroy: (cb: () => void) => {
      destroyCallbacks.push(cb);
      return () => undefined;
    },
  } as unknown as DestroyRef;

  function account(autosaveEnabled: boolean, autosaveIntervalSec: number) {
    return of({ settings: { autosaveEnabled, autosaveIntervalSec } } as any);
  }

  beforeEach(() => {
    draft = { text: 'v0' };
    autosave = jasmine.createSpy('autosave');
    userSpy = jasmine.createSpyObj('UserService', ['getAccount']);
    destroyCallbacks = [];
    session = new EditorSession<Draft>(
      {
        capture: () => ({ ...draft }),
        restore: (s) => (draft = s),
        autosave,
      },
      userSpy,
      destroyRef
    );
    session.reset({ ...draft });
  });

  it('undoes and redoes recorded changes', () => {
    draft.text = 'v1';
    session.record();
    draft.text = 'v2';
    session.record();
    expect(session.undoCount).toBe(2);
    expect(session.dirty()).toBeTrue();

    session.undo();
    expect(draft.text).toBe('v1');
    session.undo();
    expect(draft.text).toBe('v0');
    expect(session.redoCount).toBe(2);

    session.redo();
    expect(draft.text).toBe('v1');
  });

  it('clears redo history on a new change and caps undo history', () => {
    draft.text = 'a';
    session.record();
    session.undo();
    draft.text = 'b';
    session.record();
    expect(session.redoCount).toBe(0);

    for (let i = 0; i < 50; i++) {
      draft.text = `n${i}`;
      session.record();
    }
    expect(session.undoCount).toBe(35);
  });

  it('reset() clears history and dirty flag', () => {
    draft.text = 'x';
    session.record();
    session.reset({ text: 'fresh' });
    expect(session.undoCount).toBe(0);
    expect(session.dirty()).toBeFalse();
  });

  it('markSaved() clears dirty/saving and stamps lastSavedAt', () => {
    session.saving.set(true);
    session.dirty.set(true);
    session.markSaved();
    expect(session.saving()).toBeFalse();
    expect(session.dirty()).toBeFalse();
    expect(session.lastSavedAt()).not.toBeNull();
  });

  it('autosaves after the configured debounce when dirty', fakeAsync(() => {
    userSpy.getAccount.and.returnValue(account(true, 10));
    session.startAutosave();

    draft.text = 'changed';
    session.record();
    tick(9000);
    expect(autosave).not.toHaveBeenCalled();
    tick(1000);
    expect(autosave).toHaveBeenCalledTimes(1);
  }));

  it('enforces a 5 second minimum interval and skips while saving', fakeAsync(() => {
    userSpy.getAccount.and.returnValue(account(true, 1));
    session.startAutosave();

    session.record();
    session.saving.set(true);
    tick(5000);
    expect(autosave).not.toHaveBeenCalled();

    session.saving.set(false);
    session.record();
    tick(4999);
    expect(autosave).not.toHaveBeenCalled();
    tick(1);
    expect(autosave).toHaveBeenCalledTimes(1);
  }));

  it('does not autosave when disabled in settings', fakeAsync(() => {
    userSpy.getAccount.and.returnValue(account(false, 5));
    session.startAutosave();
    session.record();
    tick(60000);
    expect(autosave).not.toHaveBeenCalled();
  }));

  it('falls back to 15s autosave when settings fail to load, and stops on destroy', fakeAsync(() => {
    userSpy.getAccount.and.returnValue(throwError(() => new Error('offline')));
    session.startAutosave();
    session.record();
    tick(15000);
    expect(autosave).toHaveBeenCalledTimes(1);

    destroyCallbacks.forEach((cb) => cb());
    session.record();
    tick(15000);
    expect(autosave).toHaveBeenCalledTimes(1);
  }));
});
