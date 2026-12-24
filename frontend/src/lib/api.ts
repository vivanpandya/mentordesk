import { AuthUser, CodeSnapshot, SessionMessage, SessionRecord, UserRole } from './types';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? '';
const TOKEN_STORAGE_KEY = 'mentordesk_token';

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function getStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token: string | null) {
  if (typeof window === 'undefined') return;
  if (token) {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
    credentials: 'include',
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(
      data?.error || `Request failed with status ${res.status}`,
      res.status,
      data?.code
    );
  }

  return data as T;
}

export const authApi = {
  register(payload: {
    email: string;
    password: string;
    fullName: string;
    role: UserRole;
    headline?: string;
    skills?: string[];
  }) {
    return request<{ token: string; user: AuthUser }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  login(payload: { email: string; password: string }) {
    return request<{ token: string; user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  logout() {
    return request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' });
  },

  me() {
    return request<{ user: AuthUser }>('/api/auth/me');
  },

  updateProfile(payload: {
    fullName: string;
    headline: string;
    bio: string;
    skills: string[];
    timezone: string;
    githubUrl: string;
  }) {
    return request<{ user: AuthUser }>('/api/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  forgotPassword(email: string) {
    return request<{ ok: boolean; message: string; devResetUrl?: string }>(
      '/api/auth/forgot-password',
      {
        method: 'POST',
        body: JSON.stringify({ email }),
      }
    );
  },

  resetPassword(payload: { token: string; password: string }) {
    return request<{ ok: boolean; message: string }>('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  changePassword(payload: { currentPassword: string; newPassword: string }) {
    return request<{ ok: boolean; message: string }>('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};

export const sessionApi = {
  list(status?: string) {
    const query = status && status !== 'ALL' ? `?status=${encodeURIComponent(status)}` : '';
    return request<{ sessions: SessionRecord[] }>(`/api/sessions${query}`);
  },

  create(payload: {
    title: string;
    topic?: string;
    language: string;
    durationMinutes: number;
    scheduledAt?: string | null;
    startImmediately?: boolean;
  }) {
    return request<{ session: SessionRecord }>('/api/sessions', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  get(idOrCode: string) {
    return request<{
      session: SessionRecord;
      isMember: boolean;
      canJoin: boolean;
    }>(`/api/sessions/${encodeURIComponent(idOrCode)}`);
  },

  join(inviteCode: string) {
    return request<{ session: SessionRecord; joinedAs: string }>('/api/sessions/join', {
      method: 'POST',
      body: JSON.stringify({ inviteCode }),
    });
  },

  start(sessionId: string) {
    return request<{ session: SessionRecord }>(`/api/sessions/${sessionId}/start`, {
      method: 'POST',
    });
  },

  extend(sessionId: string, minutes = 15) {
    return request<{ session: SessionRecord }>(`/api/sessions/${sessionId}/extend`, {
      method: 'POST',
      body: JSON.stringify({ minutes }),
    });
  },

  end(sessionId: string) {
    return request<{ session: SessionRecord }>(`/api/sessions/${sessionId}/end`, {
      method: 'POST',
    });
  },

  remove(sessionId: string) {
    return request<{ ok: boolean }>(`/api/sessions/${sessionId}`, {
      method: 'DELETE',
    });
  },

  getMessages(sessionId: string) {
    return request<{ messages: SessionMessage[] }>(`/api/sessions/${sessionId}/messages`);
  },

  getSnapshots(sessionId: string) {
    return request<{ snapshots: CodeSnapshot[] }>(`/api/sessions/${sessionId}/snapshots`);
  },

  createSnapshot(sessionId: string, payload: { label: string; language: string; code: string }) {
    return request<{ snapshot: CodeSnapshot }>(`/api/sessions/${sessionId}/snapshots`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  restoreSnapshot(sessionId: string, snapshotId: string) {
    return request<{ ok: boolean; code: string; language: string }>(
      `/api/sessions/${sessionId}/snapshots/${snapshotId}/restore`,
      { method: 'POST' }
    );
  },
};
