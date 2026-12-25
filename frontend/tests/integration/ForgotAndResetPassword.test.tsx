import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ForgotPasswordView } from '@/features/auth/ForgotPasswordView';
import { ResetPasswordView } from '@/features/auth/ResetPasswordView';
import { authApi } from '@/lib/api';
import { ToastProvider } from '@/store/toast.store';

const mockPush = vi.fn();
let currentToken = '';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
  useSearchParams: () => new URLSearchParams(currentToken ? `token=${currentToken}` : ''),
}));

vi.mock('@/lib/api', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api')>('@/lib/api');
  return {
    ...actual,
    authApi: {
      ...actual.authApi,
      forgotPassword: vi.fn(),
      resetPassword: vi.fn(),
    },
  };
});

describe('Password Recovery & Reset Flows (Integration)', () => {
  beforeEach(() => {
    currentToken = '';
    mockPush.mockReset();
    vi.clearAllMocks();
  });

  it('shows Spam/Junk guidance and preview reset link inside ForgotPasswordView', async () => {
    vi.mocked(authApi.forgotPassword).mockResolvedValueOnce({
      ok: true,
      message: 'If an account exists for that email address, a password reset link has been sent.',
      devResetUrl: 'http://localhost:3000/reset-password?token=abc123token456789012345678901234',
    });

    render(<ForgotPasswordView />);

    fireEvent.change(screen.getByLabelText(/account email address/i), {
      target: { value: 'student@mentordesk.dev' },
    });
    fireEvent.click(screen.getByRole('button', { name: /send reset link/i }));

    await waitFor(() => {
      expect(screen.getByText(/check your spam or junk folder/i)).toBeInTheDocument();
    });

    expect(screen.getByRole('link', { name: /open reset password page/i })).toHaveAttribute(
      'href',
      '/reset-password?token=abc123token456789012345678901234'
    );
  });

  it('handles missing reset token, mismatched confirmation, and valid token reset', async () => {
    render(
      <ToastProvider>
        <ResetPasswordView />
      </ToastProvider>
    );
    expect(screen.getByText(/invalid reset link/i)).toBeInTheDocument();

    currentToken = 'valid-token-32-chars-minimum-0001';
    vi.mocked(authApi.resetPassword).mockResolvedValueOnce({
      ok: true,
      message: 'Password updated successfully.',
    });

    render(
      <ToastProvider>
        <ResetPasswordView />
      </ToastProvider>
    );

    fireEvent.change(screen.getByLabelText(/^new password$/i), {
      target: { value: 'StrongPass99!' },
    });
    fireEvent.change(screen.getByLabelText(/confirm new password/i), {
      target: { value: 'Mismatch99!' },
    });
    fireEvent.click(screen.getByRole('button', { name: /update password/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Passwords do not match.');

    fireEvent.change(screen.getByLabelText(/confirm new password/i), {
      target: { value: 'StrongPass99!' },
    });
    fireEvent.click(screen.getByRole('button', { name: /update password/i }));

    await waitFor(() => {
      expect(authApi.resetPassword).toHaveBeenCalledWith({
        token: currentToken,
        password: 'StrongPass99!',
      });
    });
    expect(await screen.findByText(/password updated successfully/i)).toBeInTheDocument();
  });
});
