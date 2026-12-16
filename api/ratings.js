import { v4 as uuidv4 } from 'uuid';
import { getSheetsClient, setCorsHeaders, SPREADSHEET_ID } from './_lib/sheets.js';

export default async function handler(req, res) {
  setCorsHeaders(res, 'GET, POST, PUT, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();

  try {
    const sheets = await getSheetsClient();

    if (req.method === 'GET') {
      const { matchId, userId } = req.query;
      const response = await sheets.spreadsheets.values.get({
        spreadsheetId: SPREADSHEET_ID,
        range: 'Ratings!A:G',
      });
      const rows = (response.data.values || []).slice(1).filter((r) => r && r[0]);
      let ratings = rows.map((r) => ({
        ratingId: r[0],
        matchId: r[1],
        fromUserId: r[2],
        toUserId: r[3],
        stars: Number(r[4]) || 0,
        comment: r[5] || '',
        createdAt: r[6],
      }));

      if (matchId) ratings = ratings.filter((r) => r.matchId === matchId);
      if (userId) ratings = ratings.filter((r) => r.toUserId === userId);

      return res.status(200).json({ ratings });
    }

    if (req.method === 'POST') {
      const { matchId, fromUserId, toUserId, stars, comment } = req.body;
      await sheets.spreadsheets.values.append({
        spreadsheetId: SPREADSHEET_ID,
        range: 'Ratings!A:G',
        valueInputOption: 'USER_ENTERED',
        requestBody: {
          values: [[uuidv4(), matchId, fromUserId, toUserId, stars, comment || '', new Date().toISOString()]],
        },
      });
      return res.status(201).json({ success: true });
    }

    if (req.method === 'PUT') {
      const { ratingId } = req.query;
      const { stars, comment } = req.body;
      const response = await sheets.spreadsheets.values.get({
        spreadsheetId: SPREADSHEET_ID,
        range: 'Ratings!A:G',
      });
      const rows = response.data.values || [];
      const rowIndex = rows.findIndex((r) => r && r[0] === ratingId);

      if (rowIndex === -1) return res.status(404).json({ error: 'Rating non trovato' });

      await sheets.spreadsheets.values.update({
        spreadsheetId: SPREADSHEET_ID,
        range: `Ratings!E${rowIndex + 1}:F${rowIndex + 1}`,
        valueInputOption: 'USER_ENTERED',
        requestBody: { values: [[stars, comment || '']] },
      });
      return res.status(200).json({ success: true });
    }

    return res.status(405).json({ error: `Metodo ${req.method} non supportato` });
  } catch (error) {
    console.error('API Ratings Error:', error);
    return res.status(500).json({ error: error.message });
  }
}