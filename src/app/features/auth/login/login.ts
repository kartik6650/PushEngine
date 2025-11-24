import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, UntypedFormBuilder, Validators } from '@angular/forms';
import { Router } from '@angular/router';

// PrimeNG
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { ProgressSpinnerModule } from 'primeng/progressspinner';

// Service
import { AuthService } from '../auth';

@Component({
  standalone: true,
  selector: 'app-login',
  imports: [
    CommonModule,
    ReactiveFormsModule,
    InputTextModule,
    ButtonModule,
    CardModule,
    ToastModule,
    ProgressSpinnerModule,
  ],
  providers: [MessageService],
  templateUrl: './login.html',
  styleUrls: ['./login.scss'],
})
export class LoginComponent {
  form = inject(UntypedFormBuilder).nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
    remember: [false],
  });

  loading = signal(false);
  logoUrl = '/mnt/data/8278d2d4-8e52-4d9b-a2bc-1648d7e6d9cf.png'; // local file from your workspace

  constructor(private auth: AuthService, private router: Router, private toast: MessageService) {}

  async submit() {
    if (this.form.invalid) {
      this.toast.add({
        severity: 'warn',
        summary: 'Invalid',
        detail: 'Please fill the form correctly.',
      });
      return;
    }
    const { email, password } = this.form.value;
    this.loading.set(true);
    try {
      // call auth
      // backend should return tokens and user info
      const res: any = await this.auth.login(email!, password!);
      if (res?.accessToken) {
        this.auth.setSession({ accessToken: res.accessToken, refreshToken: res.refreshToken });
        this.toast.add({ severity: 'success', summary: 'Welcome', detail: 'Login successful' });
        // navigate to dashboard or root
        this.router.navigateByUrl('/');
      } else {
        this.toast.add({
          severity: 'error',
          summary: 'Login failed',
          detail: 'Invalid credentials',
        });
      }
    } catch (err: any) {
      this.toast.add({
        severity: 'error',
        summary: 'Error',
        detail: err?.message ?? 'Server error',
      });
    } finally {
      this.loading.set(false);
    }
  }
}
