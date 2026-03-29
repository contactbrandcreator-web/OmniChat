import nodemailer from 'nodemailer';

const GMAIL_USER = process.env.GMAIL_USER;
const GMAIL_PASS = process.env.GMAIL_PASS;

/**
 * Send an Email
 * @param {string} to - Recipient email address
 * @param {string} subject - Email subject
 * @param {string} text - Email plain text content
 */
export async function sendEmail(to, subject, text) {
  if (!GMAIL_USER || !GMAIL_PASS) {
    console.warn('[Email] Gmail credentials missing. Falling back to console log.');
    console.log(`[SIMULATED EMAIL] To: ${to}, Subject: ${subject}, Content: ${text}`);
    return { success: false, error: 'Gmail credentials missing' };
  }

  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: GMAIL_USER,
      pass: GMAIL_PASS, // 16-character App Password
    },
  });

  try {
    const info = await transporter.sendMail({
      from: `"OmniChat AI" <${GMAIL_USER}>`,
      to: to,
      subject: subject,
      text: text,
    });

    console.log('[Email] Message sent successfully:', info.messageId);
    return { success: true, data: info };
  } catch (error) {
    console.error('[Email] SMTP Send Error:', error);
    return { success: false, error };
  }
}
