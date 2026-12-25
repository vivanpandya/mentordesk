import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { VideoCallPane } from '@/features/studio/VideoCallPane';

describe('VideoCallPane Component (Integration)', () => {
  it('renders archived closed state when session has ended', () => {
    render(
      <VideoCallPane
        sessionId="sess-1"
        socket={null}
        currentUserId="u1"
        currentUserRole="MENTOR"
        participants={[]}
        isEnded
      />
    );

    expect(screen.getByText('ended')).toBeInTheDocument();
    expect(screen.getByText('Video call closed')).toBeInTheDocument();
  });

  it('renders standby controls and Waiting for participant overlay when active without peer', () => {
    render(
      <VideoCallPane
        sessionId="sess-1"
        socket={null}
        currentUserId="u1"
        currentUserRole="MENTOR"
        participants={[]}
        isEnded={false}
      />
    );

    expect(screen.getByText('standby')).toBeInTheDocument();
    expect(screen.getByText('Waiting for participant')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /microphone/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /camera/i })).toBeInTheDocument();
  });
});
