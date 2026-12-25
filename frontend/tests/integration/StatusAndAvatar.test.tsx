import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  AvatarBadge,
  PasswordStrengthMeter,
  RoleBadge,
  SessionStatusBadge,
} from '@/components/ui';

describe('Core UI Badges & Password Strength Meter (Integration)', () => {
  it('renders Mentor/Student badges, session status badges, and initials avatar', () => {
    render(
      <div>
        <RoleBadge role="MENTOR" />
        <RoleBadge role="STUDENT" />
        <SessionStatusBadge status="ACTIVE" />
        <SessionStatusBadge status="SCHEDULED" />
        <SessionStatusBadge status="ENDED" />
        <SessionStatusBadge status="EXPIRED" dark />
        <AvatarBadge name="Ada Lovelace" role="MENTOR" size="lg" />
      </div>
    );

    expect(screen.getByText('MENTOR')).toBeInTheDocument();
    expect(screen.getByText('STUDENT')).toBeInTheDocument();
    expect(screen.getByText('Live')).toBeInTheDocument();
    expect(screen.getByText('Scheduled')).toBeInTheDocument();
    expect(screen.getByText('Ended')).toBeInTheDocument();
    expect(screen.getByText('Timed Out')).toBeInTheDocument();
    expect(screen.getByLabelText('Ada Lovelace')).toHaveTextContent('AL');
  });

  it('highlights met password rules inside PasswordStrengthMeter', () => {
    render(<PasswordStrengthMeter password="MentorDesk99" />);
    const container = screen.getByLabelText('Password strength requirements');
    expect(container).toHaveTextContent('8+ chars');
    expect(container).toHaveTextContent('1 letter');
    expect(container).toHaveTextContent('1 number');
  });
});
