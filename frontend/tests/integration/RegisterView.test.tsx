import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RegisterView } from '@/features/auth/RegisterView';
import { ToastProvider } from '@/store/toast.store';

const mockPush = vi.fn();
const mockRegister = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
  useSearchParams: () => new URLSearchParams(''),
}));

vi.mock('@/store/auth.store', () => ({
  useAuth: () => ({
    register: mockRegister,
  }),
}));

describe('RegisterView Component (Integration)', () => {
  beforeEach(() => {
    mockPush.mockReset();
    mockRegister.mockReset();
  });

  it('rejects weak passwords client-side without invoking API', () => {
    render(
      <ToastProvider>
        <RegisterView />
      </ToastProvider>
    );

    fireEvent.change(screen.getByLabelText(/full name/i), {
      target: { value: 'Grace Hopper' },
    });
    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: 'grace@mentordesk.dev' },
    });
    fireEvent.change(screen.getByLabelText(/^password$/i), {
      target: { value: 'OnlyLettersPass' },
    });
    fireEvent.click(screen.getByRole('button', { name: /create account/i }));

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Password must be at least 8 characters and include a letter and a number.'
    );
    expect(mockRegister).not.toHaveBeenCalled();
  });

  it('allows selecting Mentor role, parsing comma-separated skills, and signing up', async () => {
    mockRegister.mockResolvedValueOnce({
      id: 'm1',
      email: 'grace@mentordesk.dev',
      role: 'MENTOR',
      profile: { fullName: 'Grace Hopper' },
    });

    render(
      <ToastProvider>
        <RegisterView />
      </ToastProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: /create & lead 1-on-1 rooms/i }));
    fireEvent.change(screen.getByLabelText(/full name/i), {
      target: { value: 'Grace Hopper' },
    });
    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: 'grace@mentordesk.dev' },
    });
    fireEvent.change(screen.getByLabelText(/^password$/i), {
      target: { value: 'Compiler1952!' },
    });
    fireEvent.change(screen.getByLabelText(/headline/i), {
      target: { value: 'Principal Compiler Architect' },
    });
    fireEvent.change(screen.getByLabelText(/focus skills/i), {
      target: { value: 'TypeScript, Compilers, PostgreSQL' },
    });

    fireEvent.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(mockRegister).toHaveBeenCalledWith({
        email: 'grace@mentordesk.dev',
        password: 'Compiler1952!',
        fullName: 'Grace Hopper',
        role: 'MENTOR',
        headline: 'Principal Compiler Architect',
        skills: ['TypeScript', 'Compilers', 'PostgreSQL'],
      });
      expect(mockPush).toHaveBeenCalledWith('/dashboard');
    });
  });
});
