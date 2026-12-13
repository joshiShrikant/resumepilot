import { TestBed } from '@angular/core/testing';
import { HttpHeaders, HttpResponse } from '@angular/common/http';
import { of } from 'rxjs';
import { FileDownloadService } from './file-download.service';
import { ToastService } from './toast.service';

describe('FileDownloadService', () => {
  let service: FileDownloadService;
  let toastSpy: jasmine.SpyObj<ToastService>;

  beforeEach(() => {
    toastSpy = jasmine.createSpyObj('ToastService', ['success', 'error', 'info']);
    TestBed.configureTestingModule({ providers: [{ provide: ToastService, useValue: toastSpy }] });
    service = TestBed.inject(FileDownloadService);
    spyOn(window.URL, 'createObjectURL').and.returnValue('blob:test');
    spyOn(window.URL, 'revokeObjectURL');
    spyOn(HTMLAnchorElement.prototype, 'click');
  });

  it('saves using the Content-Disposition filename', () => {
    const res = new HttpResponse({
      body: new Blob(['x']),
      headers: new HttpHeaders({ 'Content-Disposition': 'attachment; filename="Server.pdf"' }),
    });
    expect(service.save(res, 'fallback.pdf')).toBe('Server.pdf');
    expect(HTMLAnchorElement.prototype.click).toHaveBeenCalled();
    expect(window.URL.revokeObjectURL).toHaveBeenCalledWith('blob:test');
  });

  it('download() saves, toasts with the verb, and emits the filename', () => {
    const res = new HttpResponse({ body: new Blob(['x']) });
    let emitted = '';
    service.download(of(res), 'Fallback.docx', 'Exported').subscribe((name) => (emitted = name));
    expect(emitted).toBe('Fallback.docx');
    expect(toastSpy.success).toHaveBeenCalledWith('Exported Fallback.docx');
  });
});
