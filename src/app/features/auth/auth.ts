// auth.service.ts
import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  // change this to your API URL
  private base = '/api/auth';

  async login(email: string, password: string) {
    // returns { accessToken, refreshToken, user }
    return firstValueFrom(this.http.post(`${this.base}/login`, { email, password }));
  }

  async signup(payload: { name: string; email: string; password: string }) {
    return firstValueFrom(this.http.post(`${this.base}/signup`, payload));
  }

  setSession(tokens: { accessToken: string; refreshToken?: string }) {
    // recommended: store refresh token in httpOnly cookie from backend
    if (tokens.accessToken) localStorage.setItem('access_token', tokens.accessToken);
    if (tokens.refreshToken) localStorage.setItem('refresh_token', tokens.refreshToken);
  }

  clearSession() {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
  }

  getAccessToken() {
    return localStorage.getItem('access_token');
  }
}
