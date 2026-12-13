import { Injectable, inject } from '@angular/core';
import { HttpResponse } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { ToastService } from './toast.service';
import { filenameFromContentDisposition } from '../utils/filename';

@Injectable({ providedIn: 'root' })
export class FileDownloadService {
  private readonly toast = inject(ToastService);

  /**
   * Runs a blob request, saves the file, and shows a success toast.
   * Emits the saved filename so callers can chain follow-up work.
   */
  download(
    request$: Observable<HttpResponse<Blob>>,
    fallbackFilename: string,
    verb: 'Downloaded' | 'Exported' = 'Downloaded'
  ): Observable<string> {
    return request$.pipe(
      map((res) => {
        const saved = this.save(res, fallbackFilename);
        this.toast.success(`${verb} ${saved}`);
        return saved;
      })
    );
  }

  /** Saves a blob response to disk, preferring the server's Content-Disposition filename. */
  save(response: HttpResponse<Blob>, fallbackFilename: string): string {
    const disposition = response.headers.get('Content-Disposition') || '';
    const filename = filenameFromContentDisposition(disposition, fallbackFilename);

    const blob = response.body;
    if (blob) {
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    }
    return filename;
  }
}
