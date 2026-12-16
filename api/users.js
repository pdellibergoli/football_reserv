import { getSheetsClient, setCorsHeaders, SPREADSHEET_ID } from './_lib/sheets.js';

const SHEET_NAME = 'Users';

export default async function handler(req, res) {
  setCorsHeaders(res, 'GET, POST, PUT, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();

  try {
    const sheets = await getSheetsClient();
    const userId = req.query.userId || req.query.params?.[0];

    // --- GET: SINGOLO UTENTE O LISTA COMPLETA ---
    if (req.method === 'GET') {
      const response = await sheets.spreadsheets.values.get({
        spreadsheetId: SPREADSHEET_ID,
        range: `${SHEET_NAME}!A:I`,
      });

      const rows = (response.data.values || []).filter((r) => r && r[0]);

      if (userId) {
        const user = rows.find((row) => row[0] === userId);
        if (!user) return res.status(404).json({ error: 'Utente non trovato' });

        return res.status(200).json({
          userId: user[0],
          email: user[1],
          nome: user[2],
          cognome: user[3],
          dataNascita: user[4],
          sesso: user[5],
          ruolo: user[6],
          createdAt: user[7],
          isAdmin: user[8] === 'TRUE' || user[8] === 'true',
        });
      }

      const usersList = rows.slice(1).map((user) => ({
        userId: user[0],
        email: user[1],
        nome: user[2],
        cognome: user[3],
        ruolo: user[6],
        isAdmin: user[8] === 'TRUE' || user[8] === 'true',
      }));

      return res.status(200).json({ users: usersList });
    }

    // --- POST: CREAZIONE NUOVO UTENTE ---
    if (req.method === 'POST') {
      const { userId: bodyUserId, email, nome, cognome, dataNascita, sesso, ruolo, createdAt } = req.body;
      const isAdmin = 'false';

      await sheets.spreadsheets.values.append({
        spreadsheetId: SPREADSHEET_ID,
        range: `${SHEET_NAME}!A:I`,
        valueInputOption: 'USER_ENTERED',
        requestBody: {
          values: [[bodyUserId, email, nome, cognome, dataNascita, sesso, ruolo, createdAt, isAdmin]],
        },
      });

      return res.status(201).json({ success: true, userId: bodyUserId });
    }

    // --- PUT: AGGIORNAMENTO PROFILO ---
    if (req.method === 'PUT' && userId) {
      const { nome, cognome, dataNascita, sesso, ruolo } = req.body;

      const response = await sheets.spreadsheets.values.get({
        spreadsheetId: SPREADSHEET_ID,
        range: `${SHEET_NAME}!A:I`,
      });

      const rows = response.data.values || [];
      const rowIndex = rows.findIndex((row) => row && row[0] === userId);

      if (rowIndex === -1) return res.status(404).json({ error: 'Utente non trovato' });

      const range = `${SHEET_NAME}!C${rowIndex + 1}:G${rowIndex + 1}`;
      await sheets.spreadsheets.values.update({
        spreadsheetId: SPREADSHEET_ID,
        range,
        valueInputOption: 'USER_ENTERED',
        requestBody: {
          values: [[nome, cognome, dataNascita, sesso, ruolo]],
        },
      });

      return res.status(200).json({
        success: true,
        user: { nome, cognome, dataNascita, sesso, ruolo },
      });
    }

    return res.status(405).json({ error: `Metodo ${req.method} non supportato` });
  } catch (error) {
    console.error('Errore API Users:', error);
    return res.status(500).json({
      error: 'Errore interno del server',
      message: error.message,
    });
  }
}