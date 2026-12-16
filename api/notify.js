import { setCorsHeaders } from './_lib/sheets.js';
import { createMailer, buildMatchEmail, sendEmailsBatch } from './_lib/mailer.js';

export default async function handler(req, res) {
  setCorsHeaders(res, 'POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Metodo non consentito' });

  const { type, matchData, emails } = req.body || {};

  if (!type || !matchData || !Array.isArray(emails)) {
    return res.status(400).json({ error: 'Payload non valido' });
  }

  const validEmails = [...new Set(emails.filter((e) => typeof e === 'string' && e.includes('@')))];
  if (validEmails.length === 0) {
    return res.status(200).json({ success: true, sent: 0, failed: 0 });
  }

  try {
    const transporter = createMailer();
    const { subject, html } = buildMatchEmail(type, matchData);

    const messages = validEmails.map((email) => ({
      to: email,
      subject,
      html,
    }));

    const result = await sendEmailsBatch(transporter, messages);
    transporter.close();

    return res.status(200).json({ success: true, ...result });
  } catch (error) {
    console.error('Errore notifiche:', error);
    return res.status(500).json({ error: error.message });
  }
}