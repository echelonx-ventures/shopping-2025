/**
 * Send platform email (password resets, order confirmations) from any service
 * through notification-service, which uses the email provider configured in
 * Admin > Integrations. Authenticated with a short-lived internal token signed
 * with JWT_SECRET. Never throws: email is best-effort and must not break the
 * request that triggered it.
 */
const jwt = require('jsonwebtoken');

const NOTIFICATION_URL = () => process.env.NOTIFICATION_SERVICE_URL || 'http://notification-service:3005';

async function sendPlatformEmail({ to, subject, html, text, service = 'service' }) {
  try {
    if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is not set');
    const token = jwt.sign({ type: 'internal', service }, process.env.JWT_SECRET, { expiresIn: '2m' });
    const res = await fetch(`${NOTIFICATION_URL()}/internal/email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ to, subject, html, text }),
      signal: AbortSignal.timeout(15000),
    });
    const body = await res.json().catch(() => ({}));
    return { sent: res.ok && !!body.success, error: body.error || body.message };
  } catch (error) {
    return { sent: false, error: error.message };
  }
}

const escapeHtml = (value) => String(value ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

module.exports = { sendPlatformEmail, escapeHtml };
