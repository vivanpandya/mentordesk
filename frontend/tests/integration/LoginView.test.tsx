import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LoginView } from '@/features/auth/LoginView';
import { ToastProvider } from '@/store/toast.store';

const mockPush = vi.fn();
const mockLogin = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
  useSearchParams: () => new URLSearchParams('redirect=/join/md-123456'),
}));

vi.mock('@/store/auth.store', () => ({
  useAuth: () => ({
    login: mockLogin,
  }),
}));

describe('LoginView Component (Integration)', () => {
  beforeEach(() => {
    mockPush.mockReset();
    mockLogin.mockReset();
  });

  it('submits credentials, displays success toast, and redirects safely', async () => {
    mockLogin.mockResolvedValueOnce({
      id: 'u1',
      email: 'mentor@mentordesk.dev',
      role: 'MENTOR',
      profile: { fullName: 'Ada Mentor' },
    });

    render(
      <ToastProvider>
        <LoginView />
      </ToastProvider>
    );

    expect(screen.getByRole('link', { name: /forgot password/i })).toHaveAttribute(
      'href',
      '/forgot-password'
    );

    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: 'mentor@mentordesk.dev' },
    });
    fireEvent.change(screen.getByLabelText(/^password$/i), {
      target: { value: 'Password123!' },
    });
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(mockLogin).toHaveBeenCalledWith('mentor@mentordesk.dev', 'Password123!');
      expect(mockPush).toHaveBeenCalledWith('/join/md-123456');
    });
    expect(screen.getByText(/Welcome back, Ada Mentor/i)).toBeInTheDocument();
  });

  it('renders alert banner when authentication fails', async () => {
    mockLogin.mockRejectedValueOnce(new Error('Invalid email or password'));

    render(
      <ToastProvider>
        <LoginView />
      </ToastProvider>
    );

    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: 'bad@mentordesk.dev' },
    });
    fireEvent.change(screen.getByLabelText(/^password$/i), {
      target: { value: 'wrongpass' },
    });
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Invalid email or password');
    });
  });
});
