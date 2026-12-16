import { v4 as uuidv4 } from 'uuid';
import { getSheetsClient, setCorsHeaders, SPREADSHEET_ID } from './_lib/sheets.js';
import { createMailer, buildMatchEmail, getEmailConfig } from './_lib/mailer.js';

async function sendPromotionEmail(userData, matchData) {
  if (!userData.email || !userData.email.includes('@')) return;
  const { user, pass } = getEmailConfig();
  if (!user || !pass) return;

  try {
    const transporter = createMailer();
    const { subject, html } = buildMatchEmail('promotion', matchData, { nome: userData.nome });
    await transporter.sendMail({
      from: `"Football Booking" <${user}>`,
      to: userData.email,
      subject,
      html,
    });
    transporter.close();
  } catch (error) {
    console.error('Errore invio email promozione:', error.message);
  }
}

export default async function handler(req, res) {
  setCorsHeaders(res, 'GET, POST, DELETE, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();

  try {
    const sheets = await getSheetsClient();

    // --- GET: RECUPERO PRENOTAZIONI ---
    if (req.method === 'GET') {
      const { matchId, userId, type } = req.query;
      const response = await sheets.spreadsheets.values.get({
        spreadsheetId: SPREADSHEET_ID,
        range: 'Bookings!A:E',
      });
      const rows = (response.data.values || []).slice(1).filter((row) => row && row[0]);

      if (matchId && type === 'participants') {
        const usersRes = await sheets.spreadsheets.values.get({
          spreadsheetId: SPREADSHEET_ID,
          range: 'Users!A:G',
        });
        const userRows = (usersRes.data.values || []).slice(1).filter((u) => u && u[0]);

        const participants = rows
          .filter((row) => row[1] === matchId)
          .map((row) => {
            const user = userRows.find((u) => u[0] === row[2]);
            return {
              bookingId: row[0],
              userId: row[2],
              status: row[4] || 'confirmed',
              nome: user ? user[2] : 'Utente',
              cognome: user ? user[3] : 'Sconosciuto',
              ruolo: user ? user[6] : 'Giocatore',
            };
          });
        return res.status(200).json({ participants });
      }

      if (userId) {
        const userBookings = rows
          .filter((row) => row[2] === userId)
          .map((row) => ({
            bookingId: row[0],
            matchId: row[1],
            userId: row[2],
            createdAt: row[3],
            status: row[4] || 'confirmed',
          }));
        return res.status(200).json({ bookings: userBookings });
      }

      const allBookings = rows.map((row) => ({
        bookingId: row[0],
        matchId: row[1],
        userId: row[2],
        createdAt: row[3],
        status: row[4] || 'confirmed',
      }));
      return res.status(200).json({ bookings: allBookings });
    }

    // --- POST: CREA PRENOTAZIONE (Anche da Admin) ---
    if (req.method === 'POST') {
      const { matchId, userId } = req.body;
      if (!matchId || !userId) {
        return res.status(400).json({ error: 'matchId e userId sono obbligatori' });
      }
      const createdAt = new Date().toISOString();

      const [matchesRes, bookingsRes] = await Promise.all([
        sheets.spreadsheets.values.get({ spreadsheetId: SPREADSHEET_ID, range: 'Matches!A:O' }),
        sheets.spreadsheets.values.get({ spreadsheetId: SPREADSHEET_ID, range: 'Bookings!A:E' }),
      ]);

      const matchRow = (matchesRes.data.values || []).find((r) => r && r[0] === matchId);
      if (!matchRow) return res.status(404).json({ error: 'Match non trovato' });

      const activeBookings = (bookingsRes.data.values || []).slice(1).filter((b) => b && b[0]);

      const existingBooking = activeBookings.find(
        (b) => b[1] === matchId && b[2] === userId
      );
      if (existingBooking) {
        return res.status(409).json({
          error: 'Utente già iscritto a questa partita',
          status: existingBooking[4] || 'confirmed',
        });
      }

      const postiTotali = parseInt(matchRow[12], 10) || 10;
      const confirmedBookings = activeBookings.filter(
        (b) => b[1] === matchId && (!b[4] || b[4] === 'confirmed')
      );

      // Se i posti sono pieni, va in lista d'attesa ('waiting')
      const status = confirmedBookings.length < postiTotali ? 'confirmed' : 'waiting';

      const newBooking = [uuidv4(), matchId, userId, createdAt, status];
      await sheets.spreadsheets.values.append({
        spreadsheetId: SPREADSHEET_ID,
        range: 'Bookings!A:E',
        valueInputOption: 'USER_ENTERED',
        requestBody: { values: [newBooking] },
      });

      return res.status(201).json({ success: true, status });
    }

    // --- DELETE: CANCELLA PRENOTAZIONE (E promuovi il primo in attesa) ---
    if (req.method === 'DELETE') {
      const { bookingId } = req.query;

      const bookingsRes = await sheets.spreadsheets.values.get({
        spreadsheetId: SPREADSHEET_ID,
        range: 'Bookings!A:E',
      });
      const rows = bookingsRes.data.values || [];
      const rowIndex = rows.findIndex((row) => row && row[0] === bookingId);

      if (rowIndex === -1) return res.status(404).json({ error: 'Prenotazione non trovata' });

      const deletedRow = rows[rowIndex];
      const matchId = deletedRow[1];
      const wasConfirmed = !deletedRow[4] || deletedRow[4] === 'confirmed';

      await sheets.spreadsheets.values.clear({
        spreadsheetId: SPREADSHEET_ID,
        range: `Bookings!A${rowIndex + 1}:E${rowIndex + 1}`,
      });

      if (wasConfirmed) {
        const waitingIndex = rows.findIndex(
          (r, idx) => idx > 0 && r && r[0] && r[1] === matchId && r[4] === 'waiting'
        );

        if (waitingIndex !== -1) {
          const waitingUserId = rows[waitingIndex][2];

          await sheets.spreadsheets.values.update({
            spreadsheetId: SPREADSHEET_ID,
            range: `Bookings!E${waitingIndex + 1}`,
            valueInputOption: 'USER_ENTERED',
            requestBody: { values: [['confirmed']] },
          });

          const [usersRes, matchesRes] = await Promise.all([
            sheets.spreadsheets.values.get({ spreadsheetId: SPREADSHEET_ID, range: 'Users!A:G' }),
            sheets.spreadsheets.values.get({ spreadsheetId: SPREADSHEET_ID, range: 'Matches!A:K' }),
          ]);

          const userRow = (usersRes.data.values || []).find((u) => u && u[0] === waitingUserId);
          const matchRow = (matchesRes.data.values || []).find((m) => m && m[0] === matchId);

          if (userRow && matchRow) {
            await sendPromotionEmail(
              { email: userRow[1], nome: userRow[2] },
              {
                luogo: matchRow[4],
                indirizzo: matchRow[5],
                data: matchRow[8],
                ora: matchRow[9],
                matchId,
              }
            );
          }
        }
      }

      return res.status(200).json({ success: true });
    }

    return res.status(405).json({ error: `Metodo ${req.method} non supportato` });
  } catch (error) {
    console.error('API Bookings Error:', error);
    return res.status(500).json({ error: error.message });
  }
}