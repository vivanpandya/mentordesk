import nodemailer from 'nodemailer';
import { env } from '../config/env';

const DEFAULT_FROM = 'MentorDesk <no-reply@mentordesk.dev>';

export interface SmtpRuntimeConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
}

export function resolveSmtpOptions(input: {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
}): SmtpRuntimeConfig {
  const host = input.host.trim();
  const user = input.user.trim();
  const isGmail = host.toLowerCase().includes('gmail.com');
  const pass = isGmail ? input.pass.replace(/\s+/g, '') : input.pass.trim();
  const secure = input.port === 465 ? true : input.secure;
  const trimmedFrom = input.from.trim();
  const from =
    isGmail && (!trimmedFrom || trimmedFrom === DEFAULT_FROM)
      ? `MentorDesk <${user}>`
      : trimmedFrom || DEFAULT_FROM;

  return {
    host,
    port: input.port,
    secure,
    user,
    pass,
    from,
  };
}

export function isEmailConfigured(): boolean {
  if (env.RESEND_API_KEY) return true;
  return Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS);
}

export async function sendPasswordResetEmail(params: {
  to: string;
  fullName: string;
  resetUrl: string;
}): Promise<void> {
  const { to, fullName, resetUrl } = params;
  const subject = 'Reset your MentorDesk password';

  const text = [
    `Hi ${fullName},`,
    '',
    'We received a request to reset your MentorDesk password.',
    'Open the link below within 15 minutes to choose a new password:',
    resetUrl,
    '',
    'If you did not request this change, you can safely ignore this email.',
  ].join('\n');

  const html = `
    <div style="font-family: system-ui, -apple-system, sans-serif; max-width: 520px; margin: 0 auto; color: #0f172a; padding: 24px;">
      <h2 style="margin: 0 0 12px; font-size: 20px;">Reset your MentorDesk password</h2>
      <p style="margin: 0 0 16px; color: #475569; line-height: 1.6;">
        Hi ${fullName.replace(/[<>&"]/g, '')}, we received a request to reset the password for your MentorDesk account.
      </p>
      <p style="margin: 24px 0;">
        <a href="${resetUrl}" style="display: inline-block; background: #0d9488; color: #ffffff; text-decoration: none; font-weight: 600; padding: 12px 20px; border-radius: 10px;">
          Reset Password
        </a>
      </p>
      <p style="margin: 0 0 8px; font-size: 13px; color: #64748b;">
        This link expires in <strong>15 minutes</strong> and can only be used once.
      </p>
      <p style="margin: 0; font-size: 12px; color: #94a3b8; word-break: break-all;">
        If the button does not work, copy and paste this URL: ${resetUrl}
      </p>
    </div>
  `;

  if (env.RESEND_API_KEY) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: env.SMTP_FROM,
        to: [to],
        subject,
        html,
        text,
      }),
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      throw new Error(`Resend email failed (${res.status}): ${detail}`);
    }
    return;
  }

  if (env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS) {
    const smtp = resolveSmtpOptions({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      user: env.SMTP_USER,
      pass: env.SMTP_PASS,
      from: env.SMTP_FROM,
    });

    const transporter = nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.secure,
      auth: {
        user: smtp.user,
        pass: smtp.pass,
      },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    });

    await transporter.sendMail({
      from: smtp.from,
      to,
      subject,
      text,
      html,
    });
  }
}
