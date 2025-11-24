// src/app/features/placeholder/placeholder.component.ts
import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { Router } from '@angular/router';

@Component({
  standalone: true,
  selector: 'app-placeholder',
  imports: [CommonModule, CardModule, ButtonModule],
  template: `
    <div class="placeholder-root">
      <p-card>
        <div class="demo">
          <img class="logo" [src]="logoUrl" alt="logo demo" />
          <div class="text">
            <h2>Coming soon</h2>
            <p>
              This page is a placeholder for the feature. We'll add charts, predictions and billing
              pages shortly.
            </p>
            <div class="actions">
              <button pButton type="button" label="Go Home" (click)="goHome()"></button>
            </div>
          </div>
        </div>
      </p-card>
    </div>
  `,
  styles: [
    `
      .placeholder-root {
        padding: 28px;
        display: flex;
        justify-content: center;
      }
      .demo {
        display: flex;
        gap: 18px;
        align-items: center;
      }
      .logo {
        width: 72px;
        height: 72px;
        border-radius: 10px;
        object-fit: cover;
        box-shadow: 0 6px 18px rgba(2, 6, 23, 0.6);
      }
      .text h2 {
        margin: 0 0 6px 0;
      }
      .actions {
        margin-top: 12px;
      }
      @media (max-width: 700px) {
        .demo {
          flex-direction: column;
          text-align: center;
        }
      }
    `,
  ],
})
export class PlaceholderComponent {
  // local file you uploaded (used as demo image)
  logoUrl = '/mnt/data/40ce740c-e809-4432-bc93-bf039a98c44b.png';

  constructor(private router: Router) {}

  goHome() {
    this.router.navigateByUrl('/');
  }
}
