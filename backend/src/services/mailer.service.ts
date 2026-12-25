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

/**
 * Extracts the bare email address from a formatted RFC 5322 `From` header
 * (e.g. `"MentorDesk <care@example.com>" -> "care@example.com"`).
 */
export function extractEmailAddress(headerValue: string): string {
  const match = headerValue.match(/<([^<>@\s]+@[^<>@\s]+)>/);
  return (match ? match[1] : headerValue).trim();
}

/**
 * Normalizes runtime SMTP parameters across standard relays and Gmail App Passwords.
 * Automatically forces implicit TLS on port 465 and strips whitespace from Gmail passwords.
 */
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

/**
 * Reports whether an external outbound mail transport (Resend API or SMTP relay) is configured.
 */
export function isEmailConfigured(): boolean {
  if (env.RESEND_API_KEY) return true;
  return Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS);
}

/**
 * Dispatches a transactional password reset email containing a 15-minute single-use URL.
 */
export async function sendPasswordResetEmail(params: {
  to: string;
  fullName: string;
  resetUrl: string;
}): Promise<void> {
  const { to, fullName, resetUrl } = params;
  const safeName = fullName.replace(/[<>&"]/g, '').trim() || 'there';
  const subject = 'Reset your MentorDesk password';

  const text = [
    `Hi ${safeName},`,
    '',
    'We received a request to reset the password for your MentorDesk account.',
    'Open the secure link below within 15 minutes to choose a new password:',
    resetUrl,
    '',
    'If you did not request this change, you can safely ignore this message.',
    '',
    '— MentorDesk Security',
  ].join('\n');

  const html = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Reset your MentorDesk password</title>
  </head>
  <body style="margin:0;padding:0;background-color:#f8f9fa;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:16px;padding:32px;">
            <tr>
              <td>
                <div style="font-size:13px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#0d9488;margin-bottom:12px;">
                  MentorDesk
                </div>
                <h1 style="margin:0 0 12px;font-size:20px;line-height:1.35;color:#0f172a;">
                  Reset your password
                </h1>
                <p style="margin:0 0 20px;font-size:15px;line-height:1.6;color:#475569;">
                  Hi ${safeName}, we received a request to reset the password for your MentorDesk account.
                </p>
                <p style="margin:0 0 24px;">
                  <a href="${resetUrl}" style="display:inline-block;background-color:#0d9488;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;padding:12px 24px;border-radius:10px;">
                    Reset Password
                  </a>
                </p>
                <p style="margin:0 0 12px;font-size:13px;line-height:1.5;color:#64748b;">
                  This link expires in <strong>15 minutes</strong> and can only be used once. If you did not request a reset, no further action is needed.
                </p>
                <hr style="border:none;border-top:1px solid #e2e8f0;margin:20px 0;" />
                <p style="margin:0;font-size:12px;line-height:1.5;color:#94a3b8;word-break:break-all;">
                  If the button above does not open, copy and paste this link into your browser:<br />
                  <a href="${resetUrl}" style="color:#0d9488;text-decoration:underline;">${resetUrl}</a>
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  if (env.RESEND_API_KEY) {
    const replyTo = extractEmailAddress(env.SMTP_FROM);
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: env.SMTP_FROM,
        reply_to: replyTo,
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
      replyTo: extractEmailAddress(smtp.from),
      to,
      subject,
      text,
      html,
    });
  }
}
