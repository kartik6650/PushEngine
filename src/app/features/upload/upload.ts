// src/app/features/upload/upload.service.ts
import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpEvent, HttpEventType } from '@angular/common/http';
import { Observable } from 'rxjs';

export type UploadState = 'PENDING' | 'IN_PROGRESS' | 'DONE' | 'FAILED';

export type UploadProgress = {
  state: UploadState;
  loaded?: number;
  total?: number;
  percent?: number;
  result?: any;
  error?: any;
};

@Injectable({ providedIn: 'root' })
export class UploadService {
  private http = inject(HttpClient);
  // If you use Angular proxy (recommended) keep this as '/api/uploads'
  // If not, change to 'http://127.0.0.1:8000/api/uploads'
  private base = '/api/uploads';

  /**
   * Upload a file returning { progress$, cancel }.
   * progress$ emits UploadProgress objects, cancel() unsubscribes from underlying request.
   */
  uploadFile(file: File, meta: Record<string, any> = {}) {
    const form = new FormData();
    form.append('file', file, file.name);
    Object.keys(meta || {}).forEach((k) => form.append(k, meta[k]));

    const req$ = this.http.post(`${this.base}/upload`, form, {
      reportProgress: true,
      observe: 'events',
    });

    let sub: any = null;

    const progress$ = new Observable<UploadProgress>((subscriber) => {
      sub = req$.subscribe({
        next: (event: HttpEvent<any>) => {
          switch (event.type) {
            case HttpEventType.Sent:
              subscriber.next({ state: 'PENDING', loaded: 0, total: file.size, percent: 0 });
              break;
            case HttpEventType.UploadProgress: {
              const loaded = event.loaded ?? 0;
              const total = event.total ?? file.size;
              const percent = Math.round((loaded / total) * 100);
              subscriber.next({ state: 'IN_PROGRESS', loaded, total, percent });
              break;
            }
            case HttpEventType.Response:
              // HttpResponse does not contain loaded/total; use file.size as final numbers
              subscriber.next({
                state: 'DONE',
                loaded: file.size,
                total: file.size,
                percent: 100,
                result: event.body,
              });
              subscriber.complete();
              break;
          }
        },
        error: (err) => {
          subscriber.next({ state: 'FAILED', error: err, loaded: 0, total: file.size, percent: 0 });
          subscriber.error(err);
        },
      });

      // Teardown
      return () => {
        if (sub) {
          sub.unsubscribe();
          sub = null;
        }
      };
    });

    const cancel = () => {
      if (sub) {
        sub.unsubscribe();
        sub = null;
      }
    };

    return { progress$, cancel };
  }
}
