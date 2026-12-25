import { describe, expect, it } from 'vitest';
import { extractEmailAddress, resolveSmtpOptions } from '../../src/services/mailer.service';

describe('Mailer SMTP Configuration & Address Resolution (Unit)', () => {
  it('normalizes Gmail App Passwords, enables SSL on port 465, and derives Gmail From header', () => {
    const gmailConfig = resolveSmtpOptions({
      host: ' smtp.gmail.com ',
      port: 465,
      secure: false,
      user: ' mentor@gmail.com ',
      pass: 'abcd efgh ijkl mnop',
      from: 'MentorDesk <no-reply@mentordesk.dev>',
    });

    expect(gmailConfig.host).toBe('smtp.gmail.com');
    expect(gmailConfig.port).toBe(465);
    expect(gmailConfig.secure).toBe(true);
    expect(gmailConfig.user).toBe('mentor@gmail.com');
    expect(gmailConfig.pass).toBe('abcdefghijklmnop');
    expect(gmailConfig.from).toBe('MentorDesk <mentor@gmail.com>');
  });

  it('keeps custom SMTP relay host, STARTTLS port 2525, and explicit sender identity', () => {
    const relayConfig = resolveSmtpOptions({
      host: 'mail.smtp2go.com',
      port: 2525,
      secure: false,
      user: 'relay-user',
      pass: ' relay-secret ',
      from: 'MentorDesk <support@example.org>',
    });

    expect(relayConfig.secure).toBe(false);
    expect(relayConfig.pass).toBe('relay-secret');
    expect(relayConfig.from).toBe('MentorDesk <support@example.org>');
  });

  it('extracts pure email address from display-formatted sender strings', () => {
    expect(extractEmailAddress('MentorDesk <care.stackdesk@gmail.com>')).toBe(
      'care.stackdesk@gmail.com'
    );
    expect(extractEmailAddress('no-reply@mentordesk.dev')).toBe('no-reply@mentordesk.dev');
  });
});
