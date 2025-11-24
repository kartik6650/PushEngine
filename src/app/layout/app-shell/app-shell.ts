import { Component, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router, NavigationEnd } from '@angular/router';
import { FormsModule } from '@angular/forms';

// PrimeNG standalone imports
import { ButtonModule } from 'primeng/button';
import { AvatarModule } from 'primeng/avatar';
import { BadgeModule } from 'primeng/badge';
import { InputTextModule } from 'primeng/inputtext';
import { TooltipModule } from 'primeng/tooltip';
import { CardModule } from 'primeng/card';
import { ToastModule } from 'primeng/toast';
import { RippleModule } from 'primeng/ripple';
import { DrawerModule } from 'primeng/drawer';

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    FormsModule,
    // PrimeNG
    ButtonModule,
    DrawerModule,
    AvatarModule,
    BadgeModule,
    InputTextModule,
    TooltipModule,
    CardModule,
    ToastModule,
    RippleModule,
  ],
  templateUrl: './app-shell.html',
  styleUrls: ['./app-shell.scss'],
})
export class AppShellComponent {
  sidebarVisible = true;
  mobile = false;
  currentRoute = '';
  // <-- added property for footer year
  currentYear = new Date().getFullYear();

  menu = [
    { label: 'Overview', icon: 'pi pi-home', route: '/' },
    { label: 'Upload', icon: 'pi pi-upload', route: '/' },
    { label: 'Charts', icon: 'pi pi-chart-line', route: '/charts' },
    { label: 'Predictions', icon: 'pi pi-bolt', route: '/predictions' },
    { label: 'Billing', icon: 'pi pi-wallet', route: '/billing' },
    { label: 'Settings', icon: 'pi pi-cog', route: '/settings' },
  ];

  constructor(private router: Router) {
    this.onResize();
    this.router.events.subscribe((ev) => {
      if (ev instanceof NavigationEnd) {
        this.currentRoute = ev.urlAfterRedirects;
        if (this.mobile) this.sidebarVisible = false;
      }
    });
  }

  toggleSidebar() {
    this.sidebarVisible = !this.sidebarVisible;
  }

  navigate(route: string) {
    if (!route) return;
    this.router.navigateByUrl(route);
  }

  @HostListener('window:resize')
  onResize() {
    this.mobile = window.innerWidth < 992;
    this.sidebarVisible = !this.mobile;
  }
}
