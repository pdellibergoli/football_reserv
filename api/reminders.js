import {
  getSheetsClient,
  setCorsHeaders,
  ensureSheetExists,
  SPREADSHEET_ID,
} from './_lib/sheets.js';
import {
  getRomeDateString,
  getDaysUntilMatch,
  isMatchInPast,
} from './_lib/dates.js';
import {
  createMailer,
  buildMatchEmail,
  sendEmailsBatch,
  getEmailConfig,
} from './_lib/mailer.js';

const REMINDERS_SHEET = 'Reminders';
const REMINDERS_HEADERS = ['reminderKey', 'matchId', 'type', 'sentDate', 'recipientCount', 'sentAt'];

async function getSentReminderKeys(sheets, createIfMissing) {
  try {
    if (createIfMissing) {
      await ensureSheetExists(sheets, REMINDERS_SHEET, REMINDERS_HEADERS);
    }
    const res = await sheets.spreadsheets.values.get({
      spreadsheetId: SPREADSHEET_ID,
      range: `${REMINDERS_SHEET}!A:F`,
    });
    const rows = (res.data.values || []).slice(1).filter((r) => r && r[0]);
    return new Set(rows.map((r) => r[0]));
  } catch (err) {
    // If tab does not exist yet during a dryRun, treat as empty set
    if (!createIfMissing) return new Set();
    throw err;
  }
}

export default async function handler(req, res) {
  setCorsHeaders(res, 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ error: 'Metodo non consentito' });
  }

  try {
    const sheets = await getSheetsClient();

    const query = req.query || {};
    const body = req.body || {};
    const dryRun = query.dryRun === 'true' || body.dryRun === true;
    const force = query.force === 'true' || body.force === true;
    const adminUserId = query.adminUserId || body.adminUserId || null;

    // Fetch core sheets in parallel
    const [matchesRes, bookingsRes, usersRes] = await Promise.all([
      sheets.spreadsheets.values.get({ spreadsheetId: SPREADSHEET_ID, range: 'Matches!A:O' }),
      sheets.spreadsheets.values.get({ spreadsheetId: SPREADSHEET_ID, range: 'Bookings!A:E' }),
      sheets.spreadsheets.values.get({ spreadsheetId: SPREADSHEET_ID, range: 'Users!A:I' }),
    ]);

    const userRows = (usersRes.data.values || []).slice(1).filter((u) => u && u[0]);
    const users = userRows.map((u) => ({
      userId: u[0],
      email: (u[1] || '').trim(),
      nome: u[2] || 'Giocatore',
      cognome: u[3] || '',
      isAdmin: u[8] === 'TRUE' || u[8] === 'true',
    }));

    // Authorization check
    const cronSecret = process.env.CRON_SECRET;
    const authHeader = req.headers.authorization || '';
    const hasValidCronSecret =
      Boolean(cronSecret) &&
      (authHeader === `Bearer ${cronSecret}` || query.secret === cronSecret);
    const isVerifiedAdmin = Boolean(
      adminUserId && users.some((u) => u.userId === adminUserId && u.isAdmin)
    );

    if (cronSecret && !hasValidCronSecret && !isVerifiedAdmin) {
      return res.status(401).json({ error: 'Non autorizzato' });
    }

    if (force && !hasValidCronSecret && !isVerifiedAdmin) {
      return res.status(403).json({ error: 'Permessi insufficienti per forzare l\'invio' });
    }

    const now = new Date();
    const todayRome = getRomeDateString(now);
    const sentKeys = await getSentReminderKeys(sheets, !dryRun);

    const matchRows = (matchesRes.data.values || []).slice(1).filter((r) => r && r[0]);
    const bookingRows = (bookingsRes.data.values || []).slice(1).filter((b) => b && b[0]);

    const validUsers = users.filter((u) => u.email && u.email.includes('@'));

    const planned = [];

    for (const row of matchRows) {
      const status = row[14] || 'active';
      if (status === 'cancelled') continue;

      const matchId = row[0];
      const data = row[8] || '';
      const ora = row[9] || '';

      if (isMatchInPast(data, ora, now)) continue;

      const daysUntil = getDaysUntilMatch(data, now);
      if (daysUntil === null || daysUntil < 0) continue;

      const matchBookings = bookingRows.filter((b) => b[1] === matchId);
      const allBookedUserIds = new Set(matchBookings.map((b) => b[2]));
      const confirmedUserIds = new Set(
        matchBookings
          .filter((b) => !b[4] || b[4] === 'confirmed')
          .map((b) => b[2])
      );

      const postiTotali = parseInt(row[12], 10) || 10;
      const postiOccupati = confirmedUserIds.size;

      const match = {
        matchId,
        citta: row[2] || '',
        provincia: row[3] || '',
        luogo: row[4] || '',
        indirizzo: row[5] || '',
        lat: parseFloat(row[6]),
        lng: parseFloat(row[7]),
        data,
        ora,
        tipologia: row[10] || 'Calcio',
        prezzo: parseFloat(row[11]),
        postiTotali,
        postiOccupati,
      };

      // 1) Daily reminder starting 3 days before if match is NOT full -> notify NON-registered users
      if (daysUntil <= 3 && postiOccupati < postiTotali) {
        const reminderKey = `${matchId}_open_spots_${todayRome}`;
        const alreadySent = sentKeys.has(reminderKey);
        const recipients = validUsers.filter((u) => !allBookedUserIds.has(u.userId));

        if (recipients.length > 0 && (!alreadySent || force)) {
          planned.push({
            reminderKey,
            type: 'open_spots',
            daysUntil,
            alreadySent,
            match,
            recipients,
          });
        }
      }

      // 2) Day-before reminder (1 day before) -> notify CONFIRMED participants
      if (daysUntil === 1) {
        const reminderKey = `${matchId}_day_before_${todayRome}`;
        const alreadySent = sentKeys.has(reminderKey);
        const recipients = validUsers.filter((u) => confirmedUserIds.has(u.userId));

        if (recipients.length > 0 && (!alreadySent || force)) {
          planned.push({
            reminderKey,
            type: 'day_before',
            daysUntil,
            alreadySent,
            match,
            recipients,
          });
        }
      }
    }

    const { user: senderEmail } = getEmailConfig();

    if (dryRun) {
      return res.status(200).json({
        success: true,
        dryRun: true,
        dateRome: todayRome,
        senderEmail: isVerifiedAdmin || hasValidCronSecret ? (senderEmail || null) : undefined,
        plannedCount: planned.length,
        planned: planned.map((item) => ({
          type: item.type,
          daysUntil: item.daysUntil,
          alreadySent: item.alreadySent,
          matchId: item.match.matchId,
          luogo: item.match.luogo,
          citta: item.match.citta,
          data: item.match.data,
          ora: item.match.ora,
          postiOccupati: item.match.postiOccupati,
          postiTotali: item.match.postiTotali,
          recipientCount: item.recipients.length,
        })),
      });
    }

    if (planned.length === 0) {
      return res.status(200).json({
        success: true,
        dateRome: todayRome,
        senderEmail: isVerifiedAdmin || hasValidCronSecret ? (senderEmail || null) : undefined,
        processedMatches: 0,
        totalEmailsSent: 0,
        totalEmailsFailed: 0,
        details: [],
      });
    }

    const transporter = createMailer();
    const details = [];
    const logRowsToAppend = [];
    let totalEmailsSent = 0;
    let totalEmailsFailed = 0;

    try {
      for (const item of planned) {
        let messages;
        if (item.type === 'open_spots') {
          const { subject, html } = buildMatchEmail('open_spots', item.match, {
            daysUntil: item.daysUntil,
          });
          messages = item.recipients.map((r) => ({ to: r.email, subject, html }));
        } else {
          messages = item.recipients.map((r) => {
            const { subject, html } = buildMatchEmail('day_before', item.match, {
              nome: r.nome,
            });
            return { to: r.email, subject, html };
          });
        }

        const result = await sendEmailsBatch(transporter, messages);
        totalEmailsSent += result.sent;
        totalEmailsFailed += result.failed;

        if (result.sent > 0) {
          logRowsToAppend.push([
            item.reminderKey,
            item.match.matchId,
            item.type,
            todayRome,
            result.sent,
            new Date().toISOString(),
          ]);
        }

        details.push({
          type: item.type,
          matchId: item.match.matchId,
          luogo: item.match.luogo,
          data: item.match.data,
          sent: result.sent,
          failed: result.failed,
        });
      }
    } finally {
      transporter.close();
    }

    if (logRowsToAppend.length > 0) {
      await sheets.spreadsheets.values.append({
        spreadsheetId: SPREADSHEET_ID,
        range: `${REMINDERS_SHEET}!A:F`,
        valueInputOption: 'USER_ENTERED',
        requestBody: { values: logRowsToAppend },
      });
    }

    return res.status(200).json({
      success: true,
      dateRome: todayRome,
      senderEmail: isVerifiedAdmin || hasValidCronSecret ? (senderEmail || null) : undefined,
      processedMatches: details.length,
      totalEmailsSent,
      totalEmailsFailed,
      details,
    });
  } catch (error) {
    console.error('API Reminders Error:', error);
    return res.status(500).json({ error: error.message });
  }
}
