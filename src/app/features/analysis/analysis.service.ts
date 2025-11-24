// src/app/features/analysis/analysis.service.ts
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { timer, Observable } from 'rxjs';
import { switchMap, map, takeWhile, distinctUntilChanged, catchError } from 'rxjs/operators';

export type AnalysisStatus = 'QUEUED' | 'PROCESSING' | 'DONE' | 'FAILED';

export interface AnalysisStatusResponse {
  job_id: string;
  status: AnalysisStatus;
  progress?: number; // 0..100 (optional)
  message?: string;
  result_url?: string; // backend may return report url
  meta?: { filename?: string; size?: number; rows?: number; cols?: number };
}

@Injectable({ providedIn: 'root' })
export class AnalysisService {
  private http = inject(HttpClient);
  private base = '/api/analysis'; // change to real backend path if different

  /** Single-shot fetch status */
  getStatus(jobId: string): Observable<AnalysisStatusResponse> {
    return this.http.get<AnalysisStatusResponse>(`${this.base}/status/${jobId}`);
  }

  /**
   * Poll status every `intervalMs` and emit responses until status is DONE or FAILED.
   * It emits the last DONE/FAILED response and completes.
   */
  pollStatus(jobId: string, intervalMs = 2000): Observable<AnalysisStatusResponse> {
    return timer(0, intervalMs).pipe(
      switchMap(() =>
        this.getStatus(jobId).pipe(
          catchError((err) => {
            // map network errors into a transient status object so UI can react
            const out: AnalysisStatusResponse = {
              job_id: jobId,
              status: 'PROCESSING',
              progress: undefined,
              message: 'Network error while polling. Retrying...',
            };
            // continue emitting the mapped object
            return [out];
          })
        )
      ),
      // avoid duplicate identical emissions
      distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)),
      // stop when we receive DONE or FAILED
      takeWhile((resp) => resp.status !== 'DONE' && resp.status !== 'FAILED', true)
    );
  }
}
