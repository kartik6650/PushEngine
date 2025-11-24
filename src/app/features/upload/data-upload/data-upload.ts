// src/app/features/upload/data-upload/data-upload.component.ts
import { Component, HostListener, NgModule, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subscription } from 'rxjs';
import { Router } from '@angular/router';

// PrimeNG Modules
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { TableModule } from 'primeng/table';
import { ProgressBarModule } from 'primeng/progressbar';
import { MessageService } from 'primeng/api';

// Parsers
import * as Papa from 'papaparse';
import * as XLSX from 'xlsx';

// Upload Service
import { UploadService, UploadProgress } from '../upload';
import { ToastModule } from 'primeng/toast';

type Row = Record<string, any>;

@Component({
  selector: 'app-data-upload',
  standalone: true,
  imports: [CommonModule, ButtonModule, CardModule, TableModule, ProgressBarModule, ToastModule],
  providers: [MessageService],
  templateUrl: './data-upload.html',
  styleUrls: ['./data-upload.scss'],
})
export class DataUploadComponent implements OnDestroy {
  // UI state
  dragging = false;
  fileName: string | null = null;
  fileSize = 0;
  lastFile: File | null = null;

  columns: string[] = [];
  previewRows: Row[] = [];

  parsing = false;
  progress = 0;

  uploading = false;
  uploadPercent = 0;

  // subscriptions / cancellations
  private uploadSub: Subscription | null = null;
  private currentCancel: (() => void) | null = null;

  // config
  readonly MAX_FILE_MB = 50;
  readonly ALLOWED_EXT = ['csv', 'tsv', 'txt', 'xls', 'xlsx'];

  // demo image path (local path from your workspace — tooling will map it)
  demoImagePath = 'assets/hd1080.png';

  // helper
  currentYear = new Date().getFullYear();

  constructor(
    private uploadService: UploadService,
    private toast: MessageService,
    private router: Router
  ) {}

  // -------------------------
  // Drag & Drop + input
  // -------------------------
  @HostListener('window:dragover', ['$event'])
  onWindowDragOver(ev: DragEvent) {
    ev.preventDefault();
  }

  @HostListener('window:drop', ['$event'])
  onWindowDrop(ev: DragEvent) {
    ev.preventDefault();
  }

  onDragEnter() {
    this.dragging = true;
  }
  onDragLeave() {
    this.dragging = false;
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragging = false;
    const dt = event.dataTransfer;
    if (dt?.files && dt.files.length > 0) {
      this.handleFile(dt.files[0]);
    }
  }

  // called from <input type="file" (change)="onFileSelect($event)">
  onFileSelect(event: Event): void {
    const input = event.target as HTMLInputElement | null;
    if (input?.files?.length) {
      this.handleFile(input.files[0]);
      return;
    }
    const anyEvent = event as any;
    if (anyEvent?.dataTransfer?.files?.length) {
      this.handleFile(anyEvent.dataTransfer.files[0]);
      return;
    }
    console.warn('onFileSelect triggered but no file found in event');
  }

  // -------------------------
  // File handling + parsing
  // -------------------------
  private handleFile(file: File) {
    this.resetPreview();

    this.fileName = file.name;
    this.fileSize = file.size;
    this.lastFile = file;

    const ext = this.getExt(file.name);

    if (!this.ALLOWED_EXT.includes(ext)) {
      this.toast.add({
        severity: 'error',
        summary: 'Invalid file',
        detail: `.${ext} is not supported`,
      });
      return;
    }

    if (file.size > this.MAX_FILE_MB * 1024 * 1024) {
      this.toast.add({
        severity: 'error',
        summary: 'Too large',
        detail: `Max size: ${this.MAX_FILE_MB} MB`,
      });
      return;
    }

    if (ext === 'xls' || ext === 'xlsx') this.parseExcel(file);
    else this.parseCSV(file);
  }

  private getExt(name: string): string {
    return name.split('.').pop()?.toLowerCase() ?? '';
  }

  private parseCSV(file: File) {
    this.parsing = true;
    this.progress = 10;

    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      this.progress = 30;

      Papa.parse<Row>(text, {
        header: true,
        skipEmptyLines: true,
        worker: true,
        complete: (result) => {
          const rows = result.data ?? [];
          this.progress = 80;

          this.setPreview(rows);
          this.progress = 100;
          setTimeout(() => (this.parsing = false), 200);

          this.toast.add({ severity: 'success', summary: 'CSV parsed', detail: 'Preview ready' });
        },
        error: (err: unknown) => {
          this.parsing = false;
          const msg = this.errorMessage(err);
          this.toast.add({ severity: 'error', summary: 'Parsing error', detail: msg });
        },
      });
    };

    reader.onerror = (err) => {
      this.parsing = false;
      this.toast.add({ severity: 'error', summary: 'File read error', detail: String(err) });
    };

    reader.readAsText(file);
  }

  private parseExcel(file: File) {
    this.parsing = true;
    this.progress = 10;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        this.progress = 40;
        const data = new Uint8Array(reader.result as ArrayBuffer);
        const wb = XLSX.read(data, { type: 'array' });

        const ws = wb.Sheets[wb.SheetNames[0]];
        const json: Row[] = XLSX.utils.sheet_to_json(ws, { defval: null });

        this.progress = 90;
        this.setPreview(json);
        this.progress = 100;

        setTimeout(() => (this.parsing = false), 200);

        this.toast.add({ severity: 'success', summary: 'Excel parsed', detail: 'Preview ready' });
      } catch (err: unknown) {
        this.parsing = false;
        const msg = this.errorMessage(err);
        this.toast.add({ severity: 'error', summary: 'XLSX parse error', detail: msg });
      }
    };

    reader.onerror = (err) => {
      this.parsing = false;
      this.toast.add({ severity: 'error', summary: 'File read error', detail: String(err) });
    };

    reader.readAsArrayBuffer(file);
  }

  private setPreview(rows: Row[]) {
    if (!rows.length) {
      this.columns = [];
      this.previewRows = [];
      return;
    }

    this.columns = Object.keys(rows[0]).map((k) => String(k).trim());
    this.previewRows = rows.slice(0, 20).map((r) => {
      const out: Row = {};
      this.columns.forEach((c) => (out[c] = r[c]));
      return out;
    });
  }

  exportPreviewAsCSV() {
    if (!this.previewRows.length) {
      this.toast.add({ severity: 'warn', summary: 'No preview', detail: 'Upload file first' });
      return;
    }

    const csv = Papa.unparse(this.previewRows);
    const blob = new Blob([csv], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = (this.fileName ?? 'preview') + '_preview.csv';
    a.click();
    URL.revokeObjectURL(a.href);
  }

  // -------------------------
  // Upload to server
  // -------------------------
  uploadToServer() {
    if (!this.lastFile) {
      this.toast.add({ severity: 'warn', summary: 'No file', detail: 'Please select a file' });
      return;
    }

    this.uploading = true;
    this.uploadPercent = 0;

    // Using the UploadService API that returns { progress$, cancel }
    const { progress$, cancel } = this.uploadService.uploadFile(this.lastFile!, {});

    this.currentCancel = cancel;
    this.uploadSub = progress$.subscribe({
      next: (p: UploadProgress) => {
        this.uploadPercent = p.percent ?? 0;

        if (p.state === 'DONE') {
          this.uploading = false;
          this.currentCancel = null;
          this.toast.add({
            severity: 'success',
            summary: 'Uploaded',
            detail: 'File uploaded successfully',
          });

          const jobId = p.result?.job_id ?? p.result?.jobId ?? null;
          if (jobId) {
            this.router.navigateByUrl(`/analysis/${jobId}`);
          }
        }
      },
      error: (err) => {
        this.uploading = false;
        this.currentCancel = null;
        const msg = this.errorMessage(err);
        this.toast.add({ severity: 'error', summary: 'Upload failed', detail: msg });
      },
    });
  }

  cancelUpload() {
    if (this.currentCancel) {
      try {
        this.currentCancel();
      } catch {
        /* ignore */
      }
      this.currentCancel = null;
    }
    if (this.uploadSub) {
      this.uploadSub.unsubscribe();
      this.uploadSub = null;
    }
    this.uploading = false;
    this.uploadPercent = 0;
    this.toast.add({ severity: 'info', summary: 'Cancelled', detail: 'Upload cancelled' });
  }

  // -------------------------
  // Demo image helpers (called from template)
  // -------------------------
  openDemo() {
    if (!this.demoImagePath) {
      this.toast.add({
        severity: 'warn',
        summary: 'No demo',
        detail: 'Demo preview not available',
      });
      return;
    }
    window.open(this.demoImagePath, '_blank');
  }

  onDemoImageError() {
    this.toast.add({
      severity: 'warn',
      summary: 'Preview unavailable',
      detail: 'Preview image not found',
    });
    // hide the demo path to avoid repeated errors (optional)
    // this.demoImagePath = '';
  }

  // -------------------------
  // Utilities / lifecycle
  // -------------------------
  private resetPreview() {
    this.columns = [];
    this.previewRows = [];
    this.parsing = false;
    this.progress = 0;
    this.uploading = false;
    this.uploadPercent = 0;

    if (this.uploadSub) {
      this.uploadSub.unsubscribe();
      this.uploadSub = null;
    }
    this.currentCancel = null;
  }

  ngOnDestroy(): void {
    if (this.uploadSub) {
      this.uploadSub.unsubscribe();
    }
    this.currentCancel = null;
  }

  private errorMessage(err: unknown): string {
    if (!err) return 'Unknown error';
    if (err instanceof Error) return err.message;
    try {
      return String(err);
    } catch {
      return 'Unknown error';
    }
  }
}
