import { DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, Subscription, debounceTime } from 'rxjs';
import { UserService } from '../services/user.service';

const MAX_HISTORY = 35;
const DEFAULT_AUTOSAVE_SEC = 15;
const MIN_AUTOSAVE_SEC = 5;

export interface EditorSessionOptions<T> {
  /** Returns the current draft as a snapshot. */
  capture: () => T;
  /** Applies a snapshot back onto the draft. */
  restore: (snapshot: T) => void;
  /** Called by autosave when there are unsaved changes and no save is running. */
  autosave: () => void;
}

/**
 * Shared editing state for document editors: undo/redo history, dirty/saving
 * flags, and debounced autosave driven by the user's account settings.
 *
 * Create it with {@link createEditorSession} from a field initializer or
 * constructor (it needs an injection context).
 */
export class EditorSession<T> {
  readonly dirty = signal(false);
  readonly saving = signal(false);
  readonly lastSavedAt = signal<Date | null>(null);

  private undoStack: string[] = [];
  private redoStack: string[] = [];
  private baselineJson = '';
  private readonly mutations = new Subject<void>();
  private autosaveSub?: Subscription;

  constructor(
    private readonly options: EditorSessionOptions<T>,
    private readonly userService: UserService,
    private readonly destroyRef: DestroyRef
  ) {
    destroyRef.onDestroy(() => this.autosaveSub?.unsubscribe());
  }

  get undoCount(): number {
    return this.undoStack.length;
  }

  get redoCount(): number {
    return this.redoStack.length;
  }

  /** Starts a fresh history from a freshly loaded document. */
  reset(snapshot: T): void {
    this.baselineJson = JSON.stringify(snapshot);
    this.undoStack = [];
    this.redoStack = [];
    this.dirty.set(false);
  }

  /** Records that the draft changed: pushes undo history, marks dirty, schedules autosave. */
  record(): void {
    if (this.baselineJson) {
      this.undoStack.push(this.baselineJson);
      if (this.undoStack.length > MAX_HISTORY) this.undoStack.shift();
      this.redoStack = [];
    }
    this.baselineJson = JSON.stringify(this.options.capture());
    this.dirty.set(true);
    this.mutations.next();
  }

  undo(): void {
    const prev = this.undoStack.pop();
    if (!prev) return;
    this.redoStack.push(JSON.stringify(this.options.capture()));
    this.options.restore(JSON.parse(prev) as T);
    this.baselineJson = prev;
    this.dirty.set(true);
  }

  redo(): void {
    const next = this.redoStack.pop();
    if (!next) return;
    this.undoStack.push(JSON.stringify(this.options.capture()));
    this.options.restore(JSON.parse(next) as T);
    this.baselineJson = next;
    this.dirty.set(true);
  }

  /** Call after a successful save. */
  markSaved(): void {
    this.saving.set(false);
    this.dirty.set(false);
    this.lastSavedAt.set(new Date());
  }

  /** Loads the user's autosave settings and starts autosaving (defaults apply if loading fails). */
  startAutosave(): void {
    this.userService
      .getAccount()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (acc) =>
          this.configureAutosave(
            acc.settings?.autosaveEnabled ?? true,
            Math.max(MIN_AUTOSAVE_SEC, acc.settings?.autosaveIntervalSec ?? DEFAULT_AUTOSAVE_SEC)
          ),
        error: () => this.configureAutosave(true, DEFAULT_AUTOSAVE_SEC),
      });
  }

  private configureAutosave(enabled: boolean, intervalSec: number): void {
    this.autosaveSub?.unsubscribe();
    if (!enabled) return;
    this.autosaveSub = this.mutations.pipe(debounceTime(intervalSec * 1000)).subscribe(() => {
      if (this.dirty() && !this.saving()) {
        this.options.autosave();
      }
    });
  }
}

export function createEditorSession<T>(options: EditorSessionOptions<T>): EditorSession<T> {
  return new EditorSession(options, inject(UserService), inject(DestroyRef));
}
