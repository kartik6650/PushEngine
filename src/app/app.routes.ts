// src/app/app.routes.ts
import { Routes } from '@angular/router';

export const routes: Routes = [
  // MAIN HOME ROUTE → Upload screen
  {
    path: '',
    loadComponent: () =>
      import('./features/upload/data-upload/data-upload').then((m) => m.DataUploadComponent),
  },

  // CHARTS route → using placeholder
  {
    path: 'charts',
    loadComponent: () =>
      import('./features/placeholder/placeholder/placeholder').then((m) => m.PlaceholderComponent),
  },

  // PREDICTIONS → placeholder
  {
    path: 'predictions',
    loadComponent: () =>
      import('./features/placeholder/placeholder/placeholder').then((m) => m.PlaceholderComponent),
  },

  // BILLING → placeholder
  {
    path: 'billing',
    loadComponent: () =>
      import('./features/placeholder/placeholder/placeholder').then((m) => m.PlaceholderComponent),
  },

  // LOGIN
  {
    path: 'login',
    loadComponent: () => import('./features/auth/login/login').then((m) => m.LoginComponent),
  },

  // SIGNUP
  {
    path: 'signup',
    loadComponent: () => import('./features/auth/signup/signup').then((m) => m.SignupComponent),
  },

  // FALLBACK
  { path: '**', redirectTo: '' },

  {
    path: 'analysis/:jobId',
    loadComponent: () =>
      import('./features/analysis/analysis-status/analysis-status').then(
        (m) => m.AnalysisStatusComponent
      ),
  },
  {
    path: 'analysis/:jobId/results',
    loadComponent: () =>
      import('./features/analysis/analysis-results/analysis-results').then(
        (m) => m.AnalysisResultsComponent
      ), // we'll implement later
  },
  {
    path: 'charts',
    loadComponent: () => import('./features/charts/charts').then((m) => m.ChartsComponent),
  },
];
