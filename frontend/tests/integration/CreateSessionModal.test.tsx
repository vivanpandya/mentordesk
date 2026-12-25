import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CreateSessionModal } from '@/features/sessions/CreateSessionModal';
import { sessionApi } from '@/lib/api';
import { ToastProvider } from '@/store/toast.store';
import { SessionRecord } from '@/types';

vi.mock('@/lib/api', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api')>('@/lib/api');
  return {
    ...actual,
    sessionApi: {
      ...actual.sessionApi,
      create: vi.fn(),
    },
  };
});

describe('CreateSessionModal Component (Integration)', () => {
  it('submits session settings and triggers onCreated and onClose callbacks', async () => {
    const fakeSession: SessionRecord = {
      id: 'sess-1',
      inviteCode: 'md-998877',
      title: 'Concurrency Deep Dive',
      topic: 'Promises and queues',
      mentorId: 'mentor-1',
      studentId: null,
      status: 'ACTIVE',
      language: 'typescript',
      currentCode: '',
      durationMinutes: 90,
      scheduledAt: null,
      startedAt: new Date().toISOString(),
      expiresAt: null,
      endedAt: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      mentor: { id: 'mentor-1', email: 'm@mentordesk.dev', role: 'MENTOR', profile: null },
      student: null,
    };

    vi.mocked(sessionApi.create).mockResolvedValueOnce({ session: fakeSession });

    const onCreated = vi.fn();
    const onClose = vi.fn();

    render(
      <ToastProvider>
        <CreateSessionModal open onClose={onClose} onCreated={onCreated} />
      </ToastProvider>
    );

    fireEvent.change(screen.getByLabelText(/session title/i), {
      target: { value: 'Concurrency Deep Dive' },
    });
    fireEvent.change(screen.getByLabelText(/focus topic/i), {
      target: { value: 'Promises and queues' },
    });
    fireEvent.change(screen.getByLabelText(/time bound/i), {
      target: { value: '90' },
    });
    fireEvent.click(screen.getByRole('button', { name: /create session/i }));

    await waitFor(() => {
      expect(sessionApi.create).toHaveBeenCalledWith({
        title: 'Concurrency Deep Dive',
        topic: 'Promises and queues',
        language: 'typescript',
        durationMinutes: 90,
        startImmediately: true,
      });
      expect(onCreated).toHaveBeenCalledWith(fakeSession);
      expect(onClose).toHaveBeenCalled();
    });
  });
});
