// src/app/features/charts/charts.component.ts
import { Component, OnInit, OnDestroy, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { Subscription } from 'rxjs';

// PrimeNG UI
import { CardModule } from 'primeng/card';

import { ButtonModule } from 'primeng/button';
import { DividerModule } from 'primeng/divider';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';

// ng2-charts and chart.js
import { NgChartsModule } from 'ng2-charts';
import type { ChartOptions, ChartData, ChartType } from 'chart.js';
import { BaseChartDirective } from 'ng2-charts';

// Analysis service (must exist)
import { AnalysisService } from '../analysis/analysis.service';
import { SelectModule } from 'primeng/select';
import { FormsModule } from '@angular/forms';

type Row = Record<string, any>;

@Component({
  selector: 'app-charts',
  standalone: true,
  imports: [
    CommonModule,
    CardModule,
    SelectModule,
    ButtonModule,
    DividerModule,
    ToastModule,
    NgChartsModule,
    FormsModule,
  ],
  providers: [MessageService],
  template: `
    <div class="charts-root">
      <div class="header">
        <h2>Charts</h2>
        <p class="muted">Visualize your data — pick columns & chart type</p>
      </div>

      <p-card class="controls">
        <div class="grid">
          <div class="field">
            <label>Chart type</label>
            <p-select
              [options]="chartTypes"
              optionLabel="label"
              [(ngModel)]="ui.chartTypeObj"
            ></p-select>
          </div>

          <div class="field">
            <label>X column</label>
            <p-select [options]="columns" optionLabel="label" [(ngModel)]="ui.xColumn"></p-select>
          </div>

          <div
            class="field"
            *ngIf="ui.chartTypeObj?.value === 'scatter' || ui.chartTypeObj?.value === 'bubble'"
          >
            <label>Y column</label>
            <p-select
              [options]="columnsNumeric"
              optionLabel="label"
              [(ngModel)]="ui.yColumn"
            ></p-select>
          </div>

          <div class="actions">
            <button pButton label="Render" (click)="renderChart()"></button>
            <button
              pButton
              label="Export PNG"
              class="p-button-outlined"
              (click)="exportChart()"
              [disabled]="!chartReady"
            ></button>
          </div>
        </div>
      </p-card>

      <div class="chart-area">
        <canvas baseChart #chart [data]="chartData" [type]="chartType" [options]="chartOptions">
        </canvas>
      </div>
    </div>
  `,
  styles: [
    `
      .charts-root {
        padding: 20px;
        color: #fff;
        max-width: 1100px;
        margin: 0 auto;
      }
      .header h2 {
        margin: 0 0 6px 0;
      }
      .muted {
        opacity: 0.75;
        margin: 0 0 12px 0;
      }
      .controls {
        margin-bottom: 16px;
      }
      .grid {
        display: flex;
        gap: 12px;
        align-items: end;
        flex-wrap: wrap;
      }
      .field {
        min-width: 180px;
      }
      .actions {
        display: flex;
        gap: 8px;
        margin-left: auto;
      }
      .chart-area {
        background: rgba(255, 255, 255, 0.02);
        padding: 12px;
        border-radius: 8px;
        min-height: 320px;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      canvas {
        max-height: 520px;
        width: 100% !important;
      }
    `,
  ],
})
export class ChartsComponent implements OnInit, OnDestroy {
  @ViewChild(BaseChartDirective) chart?: BaseChartDirective;

  jobId: string | null = null;
  sub: Subscription | null = null;

  // UI / options
  chartTypes = [
    { label: 'Histogram (bar)', value: 'hist' },
    { label: 'Bar (categorical)', value: 'bar' },
    { label: 'Scatter (X vs Y)', value: 'scatter' },
    { label: 'Line (timeseries-ish)', value: 'line' },
  ];
  chartType: ChartType = 'bar';
  chartData: ChartData = { labels: [], datasets: [] };
  chartOptions: ChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { position: 'top' } },
  };

  chartReady = false;

  // columns from analysis result
  columns: { label: string; value: string }[] = [];
  columnsNumeric: { label: string; value: string }[] = [];
  sampleRows: Row[] = [];

  ui = {
    chartTypeObj: this.chartTypes[0],
    xColumn: null as string | null,
    yColumn: null as string | null,
  };

  constructor(
    private route: ActivatedRoute,
    private svc: AnalysisService,
    private toast: MessageService
  ) {}

  ngOnInit(): void {
    // jobId from /charts?jobId= or from route param
    this.jobId =
      this.route.snapshot.paramMap.get('jobId') ??
      this.route.snapshot.queryParamMap.get('jobId') ??
      null;
    // fetch result (use AnalysisService.getStatus or dedicated result endpoint)
    if (this.jobId) {
      this.svc.getStatus(this.jobId).subscribe({
        next: (s) => {
          // if status has meta & maybe sample_rows inside result, do another fetch for full result
          // Try to get final result directly:
          this.svc['http'].get(`/api/analysis/result/${this.jobId}`).subscribe({
            next: (res: any) => this.onResultLoaded(res),
            error: (err) => {
              this.toast.add({
                severity: 'error',
                summary: 'Failed',
                detail: 'Could not fetch result',
              });
            },
          });
        },
        error: (err) => {
          this.toast.add({
            severity: 'error',
            summary: 'Failed',
            detail: 'Could not fetch job status',
          });
        },
      });
    } else {
      this.toast.add({
        severity: 'warn',
        summary: 'No job',
        detail: 'No jobId provided in route or query string',
      });
    }
  }

  private onResultLoaded(res: any) {
    // unify result: sample_rows or result.sample_rows
    this.sampleRows = res?.sample_rows ?? res?.result?.sample_rows ?? [];
    // columns array from analysis result or infer from sample rows
    const colStats = res?.columns ?? [];
    if (colStats && colStats.length) {
      this.columns = colStats.map((c: any) => ({ label: c.name, value: c.name }));
      this.columnsNumeric = colStats
        .filter((c: any) => c.type === 'numeric')
        .map((c: any) => ({ label: c.name, value: c.name }));
    } else if (this.sampleRows.length) {
      const keys = Object.keys(this.sampleRows[0]);
      this.columns = keys.map((k) => ({ label: k, value: k }));
      // infer numerics by checking first N rows
      this.columnsNumeric = keys
        .filter((k) => this.isNumericSample(k))
        .map((k) => ({ label: k, value: k }));
    }
    // default selections
    if (this.columns.length) this.ui.xColumn = this.columns[0].value;
    if (this.columnsNumeric.length) this.ui.yColumn = this.columnsNumeric[0].value;
  }

  // helper: check a column values in sample rows if numeric
  private isNumericSample(col: string): boolean {
    if (!this.sampleRows.length) return false;
    const checkCount = Math.min(20, this.sampleRows.length);
    let numeric = 0;
    for (let i = 0; i < checkCount; i++) {
      const v = this.sampleRows[i][col];
      if (v === null || v === undefined) continue;
      if (typeof v === 'number') numeric++;
      else if (!isNaN(Number(v))) numeric++;
    }
    return numeric >= Math.max(1, Math.floor(checkCount * 0.6));
  }

  // main render
  renderChart() {
    const type = this.ui.chartTypeObj?.value ?? 'hist';
    this.chartReady = false;

    if (!this.ui.xColumn) {
      this.toast.add({ severity: 'warn', summary: 'Pick column', detail: 'Select X column' });
      return;
    }

    if (type === 'hist' || type === 'bar' || type === 'line') {
      // create aggregated buckets or categories from x column
      const values = this.sampleRows
        .map((r) => r[this.ui.xColumn!])
        .filter((v) => v !== undefined && v !== null);
      // histogram for numeric
      if (type === 'hist') {
        const numeric = values.map((v) => Number(v)).filter((v) => !isNaN(v));
        if (!numeric.length) {
          this.toast.add({
            severity: 'warn',
            summary: 'Not numeric',
            detail: 'Choose numeric column for histogram',
          });
          return;
        }
        // simple bucketizing: 10 buckets
        const buckets = 10;
        const min = Math.min(...numeric);
        const max = Math.max(...numeric);
        const span = max - min || 1;
        const counts = new Array(buckets).fill(0);
        const labels: string[] = [];
        for (let i = 0; i < numeric.length; i++) {
          const idx = Math.min(buckets - 1, Math.floor(((numeric[i] - min) / span) * buckets));
          counts[idx]++;
        }
        for (let i = 0; i < buckets; i++) {
          const a = (min + (i * span) / buckets).toFixed(2);
          const b = (min + ((i + 1) * span) / buckets).toFixed(2);
          labels.push(`${a} - ${b}`);
        }
        this.chartType = 'bar';
        this.chartData = {
          labels,
          datasets: [{ data: counts, label: this.ui.xColumn! }],
        };
      } else {
        // categorical bar: count categories
        const countsMap = new Map<string, number>();
        for (const v of values) {
          const k = String(v);
          countsMap.set(k, (countsMap.get(k) || 0) + 1);
        }
        const labels = Array.from(countsMap.keys()).slice(0, 40); // cap categories
        const counts = labels.map((l) => countsMap.get(l) || 0);
        this.chartType = type === 'line' ? 'line' : 'bar';
        this.chartData = { labels, datasets: [{ data: counts, label: this.ui.xColumn! }] };
      }
    } else if (type === 'scatter') {
      if (!this.ui.yColumn) {
        this.toast.add({
          severity: 'warn',
          summary: 'Pick Y',
          detail: 'Choose a numeric Y column',
        });
        return;
      }
      const pts = this.sampleRows
        .map((r) => {
          const x = Number(r[this.ui.xColumn!]);
          const y = Number(r[this.ui.yColumn!]);
          if (isNaN(x) || isNaN(y)) return null;
          return { x, y };
        })
        .filter(Boolean) as Array<{ x: number; y: number }>;
      if (!pts.length) {
        this.toast.add({
          severity: 'warn',
          summary: 'No numeric pairs',
          detail: 'Choose numeric columns',
        });
        return;
      }
      this.chartType = 'scatter';
      // Chart.js scatter dataset uses {x,y} points
      this.chartData = {
        datasets: [{ label: `${this.ui.xColumn} vs ${this.ui.yColumn}`, data: pts }],
      };
    }

    // small delay to let chart refresh
    setTimeout(() => {
      this.chartReady = true;
      this.chart?.update();
    }, 50);
  }

  exportChart() {
    if (!this.chart) {
      this.toast.add({ severity: 'warn', summary: 'No chart', detail: 'Render a chart first' });
      return;
    }
    const base64 = this.chart.chart?.toBase64Image();
    if (!base64) {
      this.toast.add({
        severity: 'error',
        summary: 'Export failed',
        detail: 'Could not export image',
      });
      return;
    }
    const a = document.createElement('a');
    a.href = base64;
    a.download = `chart-${this.ui.chartTypeObj?.value ?? 'chart'}.png`;
    a.click();
  }

  ngOnDestroy(): void {
    if (this.sub) {
      this.sub.unsubscribe();
      this.sub = null;
    }
  }
}
