// src/app/features/analysis/analysis-results.component.ts
import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription } from 'rxjs';

import { CardModule } from 'primeng/card';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { DividerModule } from 'primeng/divider';
import { ProgressBarModule } from 'primeng/progressbar';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';

import { AnalysisService } from '../analysis.service';

type ColStats = {
  name: string;
  type: 'numeric' | 'categorical' | 'datetime' | 'other';
  missing: number;
  distinct?: number;
  mean?: number;
  std?: number;
  min?: number | string;
  max?: number | string;
  sample_values?: any[];
};

export interface AnalysisResult {
  job_id: string;
  meta?: { filename?: string; size?: number; rows?: number; cols?: number };
  summary?: {
    rows?: number;
    cols?: number;
    missing_total?: number;
    numeric_count?: number;
    categorical_count?: number;
  };
  columns?: ColStats[];
  missing_by_column?: { column: string; missing: number }[];
  sample_rows?: Record<string, any>[]; // first few rows
  insights?: string[]; // AI textual insights
  cleaned_csv_url?: string; // backend-provided download link
  full_report_url?: string; // full JSON / HTML report link
}

@Component({
  selector: 'app-analysis-results',
  standalone: true,
  imports: [
    CommonModule,
    CardModule,
    TableModule,
    ButtonModule,
    DividerModule,
    ProgressBarModule,
    ToastModule,
  ],
  providers: [MessageService],
  template: `
    <div class="results-root">
      <div class="header-row">
        <div class="left">
          <h2>Analysis Report</h2>
          <p class="muted">
            Job: <strong>{{ jobId }}</strong>
          </p>
        </div>

        <div class="right">
          <img [src]="previewUrl" alt="preview" class="preview-thumb" />
        </div>
      </div>

      <p-card class="summary-cards">
        <div class="cards-grid">
          <div class="card-item">
            <div class="big">{{ result?.summary?.rows ?? result?.meta?.rows ?? '—' }}</div>
            <div class="label">Rows</div>
          </div>

          <div class="card-item">
            <div class="big">{{ result?.summary?.cols ?? result?.meta?.cols ?? '—' }}</div>
            <div class="label">Columns</div>
          </div>

          <div class="card-item">
            <div class="big">{{ result?.summary?.missing_total ?? calculateMissingTotal() }}</div>
            <div class="label">Missing values</div>
          </div>

          <div class="card-item">
            <div class="big">{{ result?.summary?.numeric_count ?? countByType('numeric') }}</div>
            <div class="label">Numeric columns</div>
          </div>

          <div class="card-item">
            <div class="big">
              {{ result?.summary?.categorical_count ?? countByType('categorical') }}
            </div>
            <div class="label">Categorical columns</div>
          </div>
        </div>
      </p-card>

      <p-divider></p-divider>

      <div class="main-grid">
        <div class="left-col">
          <section class="section">
            <h3>Top insights</h3>
            <div *ngIf="result?.insights?.length; else noInsights">
              <ul class="insights">
                <li *ngFor="let s of result?.insights">{{ s }}</li>
              </ul>
            </div>
            <ng-template #noInsights>
              <p class="muted">No AI insights available for this dataset.</p>
            </ng-template>
          </section>

          <section class="section">
            <h3>Missing values (by column)</h3>
            <p-table
              [value]="result?.missing_by_column ?? []"
              *ngIf="result?.missing_by_column?.length; else noMissing"
              [responsiveLayout]="'scroll'"
            >
              <ng-template pTemplate="header">
                <tr>
                  <th>Column</th>
                  <th>Missing</th>
                </tr>
              </ng-template>
              <ng-template pTemplate="body" let-row>
                <tr>
                  <td>{{ row.column }}</td>
                  <td>{{ row.missing }}</td>
                </tr>
              </ng-template>
            </p-table>
            <ng-template #noMissing><p class="muted">No missing values detected.</p></ng-template>
          </section>

          <section class="section">
            <h3>Column statistics</h3>
            <p-table
              [value]="result?.columns ?? []"
              [paginator]="true"
              [rows]="6"
              *ngIf="result?.columns?.length"
            >
              <ng-template pTemplate="header">
                <tr>
                  <th>Column</th>
                  <th>Type</th>
                  <th>Missing</th>
                  <th>Distinct</th>
                  <th>Mean</th>
                  <th>Std</th>
                  <th>Min</th>
                  <th>Max</th>
                </tr>
              </ng-template>
              <ng-template pTemplate="body" let-col>
                <tr>
                  <td>{{ col.name }}</td>
                  <td>{{ col.type }}</td>
                  <td>{{ col.missing }}</td>
                  <td>{{ col.distinct ?? '—' }}</td>
                  <td>{{ col.mean ?? '—' }}</td>
                  <td>{{ col.std ?? '—' }}</td>
                  <td>{{ col.min ?? '—' }}</td>
                  <td>{{ col.max ?? '—' }}</td>
                </tr>
              </ng-template>
            </p-table>
          </section>
        </div>

        <div class="right-col">
          <section class="section">
            <h3>Sample rows</h3>
            <p-table
              [value]="result?.sample_rows ?? []"
              *ngIf="result?.sample_rows?.length"
              [responsiveLayout]="'scroll'"
            >
              <ng-template pTemplate="header">
                <tr>
                  <th *ngFor="let c of sampleColumns">{{ c }}</th>
                </tr>
              </ng-template>
              <ng-template pTemplate="body" let-row>
                <tr>
                  <td *ngFor="let c of sampleColumns">{{ row[c] }}</td>
                </tr>
              </ng-template>
            </p-table>
            <p *ngIf="!result?.sample_rows?.length" class="muted">No sample rows available.</p>
          </section>

          <section class="section actions">
            <button
              pButton
              label="Generate Charts"
              icon="pi pi-chart-bar"
              class="p-button-outlined"
              (click)="gotoCharts()"
            ></button>
            <button
              pButton
              label="Run Predictions"
              icon="pi pi-rocket"
              class="p-button-secondary"
              (click)="gotoPredictions()"
            ></button>

            <div class="download">
              <button
                pButton
                label="Download cleaned CSV"
                icon="pi pi-download"
                (click)="download(result?.cleaned_csv_url)"
              ></button>
              <button
                pButton
                label="Download full report"
                icon="pi pi-file"
                (click)="download(result?.full_report_url)"
              ></button>
            </div>
          </section>
        </div>
      </div>
    </div>
  `,
  styles: [
    `
      .results-root {
        padding: 24px;
        color: #fff;
      }
      .header-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 12px;
        margin-bottom: 16px;
      }
      .preview-thumb {
        width: 84px;
        height: 84px;
        object-fit: cover;
        border-radius: 8px;
        box-shadow: 0 6px 18px rgba(0, 0, 0, 0.5);
      }
      .summary-cards {
        margin-bottom: 18px;
        background: rgba(255, 255, 255, 0.02);
        border-radius: 10px;
        padding: 12px;
      }
      .cards-grid {
        display: flex;
        gap: 12px;
        flex-wrap: wrap;
      }
      .card-item {
        min-width: 120px;
        text-align: center;
        padding: 12px;
        background: rgba(255, 255, 255, 0.02);
        border-radius: 8px;
      }
      .card-item .big {
        font-size: 1.6rem;
        font-weight: 700;
      }
      .card-item .label {
        opacity: 0.75;
        margin-top: 6px;
      }
      .main-grid {
        display: grid;
        grid-template-columns: 1fr 420px;
        gap: 18px;
        margin-top: 18px;
      }
      .section {
        background: rgba(255, 255, 255, 0.01);
        padding: 12px;
        border-radius: 8px;
      }
      .insights {
        list-style: disc;
        padding-left: 1.2rem;
      }
      .muted {
        opacity: 0.7;
      }
      .actions {
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .download {
        display: flex;
        gap: 8px;
        margin-top: 8px;
        flex-wrap: wrap;
      }
    `,
  ],
})
export class AnalysisResultsComponent implements OnInit, OnDestroy {
  jobId = '';
  subscription: Subscription | null = null;
  result: AnalysisResult | null = null;
  loading = true;
  errorMsg?: string;
  sampleColumns: string[] = [];

  // preview image (local path you uploaded)
  previewUrl = '/mnt/data/ca621652-a4fb-4a7d-954c-bc4f8e0a9d25.png';

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private svc: AnalysisService,
    private toast: MessageService
  ) {}

  ngOnInit(): void {
    const jid = this.route.snapshot.paramMap.get('jobId');
    this.jobId = jid ?? '';
    if (!this.jobId) {
      this.errorMsg = 'Missing job id';
      this.loading = false;
      return;
    }
    this.fetchResult();
  }

  fetchResult() {
    this.loading = true;
    this.svc.getStatus(this.jobId).subscribe({
      next: (s) => {
        // if backend returns final payload via status endpoint, handle it
        // otherwise call dedicated result endpoint below
        if ((s as any).result_payload) {
          // some backends include the result in status response; adapt if so
          this.result = (s as any).result_payload as AnalysisResult;
          this.afterLoad();
        } else {
          // otherwise call result endpoint
          this.svc['http'].get(`/api/analysis/result/${this.jobId}`).subscribe({
            next: (res: any) => {
              this.result = res as AnalysisResult;
              this.afterLoad();
            },
            error: (err) => {
              this.loading = false;
              this.errorMsg = 'Failed to fetch analysis result';
              this.toast.add({ severity: 'error', summary: 'Fetch failed', detail: String(err) });
            },
          });
        }
      },
      error: (err) => {
        this.loading = false;
        this.errorMsg = 'Failed to fetch job status';
        this.toast.add({ severity: 'error', summary: 'Status failed', detail: String(err) });
      },
    });
  }

  private afterLoad() {
    this.loading = false;
    if (!this.result) {
      this.errorMsg = 'Empty result';
      return;
    }
    this.sampleColumns = this.computeSampleColumns();
  }

  private computeSampleColumns(): string[] {
    if (!this.result?.sample_rows || !this.result.sample_rows.length) return [];
    // take keys from first row
    return Object.keys(this.result.sample_rows[0]);
  }

  calculateMissingTotal(): number {
    if (!this.result) return 0;
    if (this.result.summary?.missing_total !== undefined) return this.result.summary.missing_total;
    if (this.result.missing_by_column) {
      return this.result.missing_by_column.reduce((acc, r) => acc + (r.missing || 0), 0);
    }
    return 0;
  }

  countByType(t: 'numeric' | 'categorical'): number {
    if (!this.result?.columns) return 0;
    return this.result.columns.filter((c) => c.type === t).length;
  }

  gotoCharts() {
    // navigate to charts page, we will implement chart page later
    this.router.navigateByUrl(`/charts?jobId=${this.jobId}`);
  }

  gotoPredictions() {
    this.router.navigateByUrl(`/predictions?jobId=${this.jobId}`);
  }

  download(url?: string | null) {
    if (!url) {
      this.toast.add({
        severity: 'info',
        summary: 'Not available',
        detail: 'No download URL provided.',
      });
      return;
    }
    window.open(url, '_blank');
  }

  ngOnDestroy(): void {
    if (this.subscription) {
      this.subscription.unsubscribe();
      this.subscription = null;
    }
  }
}
