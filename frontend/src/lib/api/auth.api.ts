import { AuthUser, LoginPayload, ProfileUpdatePayload, RegisterPayload } from '@/types';
import { apiRequest } from './client';

/**
 * Authentication, recovery, and user profile API operations.
 */
export const authApi = {
  register(payload: RegisterPayload) {
    return apiRequest<{ token: string; user: AuthUser }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  login(payload: LoginPayload) {
    return apiRequest<{ token: string; user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  logout() {
    return apiRequest<{ ok: boolean }>('/api/auth/logout', { method: 'POST' });
  },

  me() {
    return apiRequest<{ user: AuthUser }>('/api/auth/me');
  },

  updateProfile(payload: ProfileUpdatePayload) {
    return apiRequest<{ user: AuthUser }>('/api/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  forgotPassword(email: string) {
    return apiRequest<{ ok: boolean; message: string; devResetUrl?: string }>(
      '/api/auth/forgot-password',
      {
        method: 'POST',
        body: JSON.stringify({ email }),
      }
    );
  },

  resetPassword(payload: { token: string; password: string }) {
    return apiRequest<{ ok: boolean; message: string }>('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  changePassword(payload: { currentPassword: string; newPassword: string }) {
    return apiRequest<{ ok: boolean; message: string }>('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};
