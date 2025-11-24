// src/app/features/analysis/analysis-status.component.ts
import { Component, OnDestroy } from '@angular/core';
import { CommonModule, NgIf } from '@angular/common';
import { Router, ActivatedRoute } from '@angular/router';
import { Subscription } from 'rxjs';

// PrimeNG modules (standalone imports)
import { CardModule } from 'primeng/card';
import { ProgressBarModule } from 'primeng/progressbar';
import { ButtonModule } from 'primeng/button';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { AnalysisService, AnalysisStatusResponse } from '../analysis.service';

@Component({
  selector: 'app-analysis-status',
  standalone: true,
  imports: [CommonModule, CardModule, ProgressBarModule, ButtonModule, ToastModule, NgIf],
  providers: [MessageService],
  template: `
    <div class="analysis-root">
      <div class="status-card p-card">
        <div class="header">
          <h2>Processing Dataset</h2>
          <p class="muted">
            Job id: <strong>{{ jobId }}</strong>
          </p>
        </div>

        <div class="preview-row">
          <img [src]="previewUrl" class="preview-thumb" alt="file preview" />
          <div class="meta">
            <p class="file-name">{{ filename || 'Untitled dataset' }}</p>
            <p class="file-meta" *ngIf="meta">
              {{ meta.rows ?? '—' }} rows • {{ meta.cols ?? '—' }} columns
            </p>
          </div>
        </div>

        <div class="progress-wrap">
          <p-progressBar [value]="progressValue"></p-progressBar>
          <div class="status-row">
            <div class="status-text">{{ statusMessage }}</div>
            <div class="status-percent">{{ progressValue }}%</div>
          </div>
        </div>

        <div class="actions">
          <button
            pButton
            type="button"
            label="View Report (if ready)"
            (click)="openReport()"
            [disabled]="!reportUrl"
          ></button>
          <button
            pButton
            type="button"
            label="Back to Upload"
            class="p-button-secondary"
            (click)="goBack()"
          ></button>
        </div>
      </div>
    </div>
  `,
  styles: [
    `
      .analysis-root {
        padding: 24px;
        display: flex;
        justify-content: center;
      }
      .status-card {
        width: 900px;
        padding: 24px;
        background: rgba(255, 255, 255, 0.02);
        border-radius: 12px;
        color: #fff;
      }
      .header h2 {
        margin: 0 0 6px 0;
      }
      .muted {
        opacity: 0.75;
        margin: 0;
      }
      .preview-row {
        display: flex;
        gap: 16px;
        align-items: center;
        margin-top: 18px;
      }
      .preview-thumb {
        width: 80px;
        height: 80px;
        border-radius: 8px;
        object-fit: cover;
        box-shadow: 0 6px 18px rgba(2, 6, 23, 0.6);
      }
      .meta .file-name {
        font-weight: 600;
        margin: 0;
      }
      .file-meta {
        opacity: 0.8;
        margin: 6px 0 0 0;
      }
      .progress-wrap {
        margin-top: 18px;
      }
      .status-row {
        display: flex;
        justify-content: space-between;
        margin-top: 8px;
        color: #cfd8e3;
      }
      .actions {
        margin-top: 18px;
        display: flex;
        gap: 12px;
      }
    `,
  ],
})
export class AnalysisStatusComponent implements OnDestroy {
  jobId = '';
  subscription: Subscription | null = null;

  statusMessage = 'Initializing...';
  progressValue = 0;
  reportUrl: string | undefined;
  filename?: string;
  meta?: { rows?: number; cols?: number };

  // local demo preview path (your uploaded file). Tooling will convert to URL.
  previewUrl = '/mnt/data/ca621652-a4fb-4a7d-954c-bc4f8e0a9d25.png';

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private svc: AnalysisService,
    private toast: MessageService
  ) {
    const jid = this.route.snapshot.paramMap.get('jobId');
    this.jobId = jid ?? 'unknown';
    // start polling
    this.startPolling();
  }

  startPolling() {
    if (!this.jobId) {
      this.statusMessage = 'Invalid job id';
      return;
    }

    // unsubscribe previous if any
    if (this.subscription) {
      this.subscription.unsubscribe();
      this.subscription = null;
    }

    this.subscription = this.svc.pollStatus(this.jobId, 2000).subscribe({
      next: (resp: AnalysisStatusResponse) => {
        // update UI
        this.statusMessage = resp.message ?? this.humanizeStatus(resp.status);
        this.progressValue = Math.max(
          0,
          Math.min(100, resp.progress ?? (resp.status === 'DONE' ? 100 : 5))
        );
        this.filename = resp.meta?.filename ?? this.filename;
        this.meta = resp.meta;

        if (resp.result_url) this.reportUrl = resp.result_url;

        if (resp.status === 'DONE') {
          this.toast.add({
            severity: 'success',
            summary: 'Analysis complete',
            detail: 'Report ready',
          });
          // navigate to results page (safe)
          this.router.navigateByUrl(`/analysis/${this.jobId}/results`);
        } else if (resp.status === 'FAILED') {
          this.toast.add({
            severity: 'error',
            summary: 'Processing failed',
            detail: resp.message ?? 'See logs',
          });
        }
      },
      error: (err) => {
        // AnalysisService maps some errors to transient objects, but handle unexpected failures
        this.toast.add({ severity: 'error', summary: 'Polling stopped', detail: String(err) });
      },
    });
  }

  humanizeStatus(s: string) {
    switch (s) {
      case 'QUEUED':
        return 'Queued for processing';
      case 'PROCESSING':
        return 'Processing dataset';
      case 'DONE':
        return 'Completed';
      case 'FAILED':
        return 'Failed';
      default:
        return s;
    }
  }

  openReport() {
    if (this.reportUrl) {
      window.open(this.reportUrl, '_blank');
    } else {
      this.toast.add({
        severity: 'info',
        summary: 'Report not ready',
        detail: 'Please wait for processing to finish.',
      });
    }
  }

  goBack() {
    this.router.navigateByUrl('/');
  }

  ngOnDestroy(): void {
    if (this.subscription) {
      this.subscription.unsubscribe();
      this.subscription = null;
    }
  }
}
