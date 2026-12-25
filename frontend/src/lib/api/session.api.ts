import { CodeSnapshot, SessionMessage, SessionRecord } from '@/types';
import { apiRequest } from './client';

/**
 * Mentorship room, invitation, chat log, and code snapshot API operations.
 */
export const sessionApi = {
  list(status?: string) {
    const query = status && status !== 'ALL' ? `?status=${encodeURIComponent(status)}` : '';
    return apiRequest<{ sessions: SessionRecord[] }>(`/api/sessions${query}`);
  },

  create(payload: {
    title: string;
    topic?: string;
    language: string;
    durationMinutes: number;
    scheduledAt?: string | null;
    startImmediately?: boolean;
  }) {
    return apiRequest<{ session: SessionRecord }>('/api/sessions', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  get(idOrCode: string) {
    return apiRequest<{
      session: SessionRecord;
      isMember: boolean;
      canJoin: boolean;
    }>(`/api/sessions/${encodeURIComponent(idOrCode)}`);
  },

  join(inviteCode: string) {
    return apiRequest<{ session: SessionRecord; joinedAs: string }>('/api/sessions/join', {
      method: 'POST',
      body: JSON.stringify({ inviteCode }),
    });
  },

  start(sessionId: string) {
    return apiRequest<{ session: SessionRecord }>(`/api/sessions/${sessionId}/start`, {
      method: 'POST',
    });
  },

  extend(sessionId: string, minutes = 15) {
    return apiRequest<{ session: SessionRecord }>(`/api/sessions/${sessionId}/extend`, {
      method: 'POST',
      body: JSON.stringify({ minutes }),
    });
  },

  end(sessionId: string) {
    return apiRequest<{ session: SessionRecord }>(`/api/sessions/${sessionId}/end`, {
      method: 'POST',
    });
  },

  remove(sessionId: string) {
    return apiRequest<{ ok: boolean }>(`/api/sessions/${sessionId}`, {
      method: 'DELETE',
    });
  },

  getMessages(sessionId: string) {
    return apiRequest<{ messages: SessionMessage[] }>(`/api/sessions/${sessionId}/messages`);
  },

  getSnapshots(sessionId: string) {
    return apiRequest<{ snapshots: CodeSnapshot[] }>(`/api/sessions/${sessionId}/snapshots`);
  },

  createSnapshot(sessionId: string, payload: { label: string; language: string; code: string }) {
    return apiRequest<{ snapshot: CodeSnapshot }>(`/api/sessions/${sessionId}/snapshots`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  restoreSnapshot(sessionId: string, snapshotId: string) {
    return apiRequest<{ ok: boolean; code: string; language: string }>(
      `/api/sessions/${sessionId}/snapshots/${snapshotId}/restore`,
      { method: 'POST' }
    );
  },
};
