// src/main.ts
import 'zone.js'; // if you need zone.js
import { bootstrapApplication } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { provideAnimations } from '@angular/platform-browser/animations';
import { provideHttpClient } from '@angular/common/http'; // <-- add this
import { AppShellComponent } from './app/layout/app-shell/app-shell';
import { routes } from './app/app.routes';
import { MessageService } from 'primeng/api';

bootstrapApplication(AppShellComponent, {
  providers: [
    provideRouter(routes),
    provideAnimations(), // if you're using animations (PrimeNG)
    provideHttpClient(), // <-- provides HttpClient + HttpHandler etc.
    MessageService, // primeNG message service (global)
  ],
}).catch((err) => console.error(err));
