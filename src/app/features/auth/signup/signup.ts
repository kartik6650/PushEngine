import { Component, signal, inject } from '@angular/core';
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
import { CheckboxModule } from 'primeng/checkbox';
import { PasswordModule } from 'primeng/password';

import { AuthService } from '../auth';

@Component({
  standalone: true,
  selector: 'app-signup',
  imports: [
    CommonModule,
    ReactiveFormsModule,
    InputTextModule,
    ButtonModule,
    CardModule,
    ToastModule,
    ProgressSpinnerModule,
    CheckboxModule,
    PasswordModule,
  ],
  providers: [MessageService],
  templateUrl: './signup.html',
  styleUrls: ['./signup.scss'],
})
export class SignupComponent {
  private fb = inject(UntypedFormBuilder);
  form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
    acceptTos: [false, [Validators.requiredTrue]],
  });

  loading = signal(false);
  showPassword = signal(false);

  // local workspace image (use this exact path in your environment)
  logoUrl = '/mnt/data/8278d2d4-8e52-4d9b-a2bc-1648d7e6d9cf.png';

  constructor(private auth: AuthService, private router: Router, private toast: MessageService) {}

  // Helper accessors for template
  get name() {
    return this.form.get('name')!;
  }
  get email() {
    return this.form.get('email')!;
  }
  get password() {
    return this.form.get('password')!;
  }
  get acceptTos() {
    return this.form.get('acceptTos')!;
  }

  async submit() {
    if (this.form.invalid) {
      this.toast.add({
        severity: 'warn',
        summary: 'Invalid',
        detail: 'Please complete the form correctly.',
      });
      this.form.markAllAsTouched();
      return;
    }

    // Important fix: use getRawValue() so payload type matches expected full object
    const payload = this.form.getRawValue(); // { name, email, password, acceptTos }

    this.loading.set(true);
    try {
      const res: any = await this.auth.signup({
        name: payload.name,
        email: payload.email,
        password: payload.password,
      });

      if (res?.accessToken) {
        this.auth.setSession({ accessToken: res.accessToken, refreshToken: res.refreshToken });
        this.toast.add({ severity: 'success', summary: 'Welcome', detail: 'Account created' });
        this.router.navigateByUrl('/');
      } else {
        // e.g., verification required flow
        this.toast.add({
          severity: 'info',
          summary: 'Sign up',
          detail: 'Check your email to verify account',
        });
        this.router.navigateByUrl('/login');
      }
    } catch (err: any) {
      const msg = err?.message ?? 'Signup failed. Try again later.';
      this.toast.add({ severity: 'error', summary: 'Error', detail: msg });
    } finally {
      this.loading.set(false);
    }
  }
}
