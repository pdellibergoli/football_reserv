import { v4 as uuidv4 } from 'uuid';
import { getSheetsClient, setCorsHeaders, SPREADSHEET_ID } from './_lib/sheets.js';

export default async function handler(req, res) {
  setCorsHeaders(res, 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();

  try {
    const sheets = await getSheetsClient();

    if (req.method === 'GET') {
      const response = await sheets.spreadsheets.values.get({
        spreadsheetId: SPREADSHEET_ID,
        range: 'Fields!A:G',
      });
      const rows = (response.data.values || []).slice(1).filter((row) => row && row[0]);
      const fields = rows.map((row) => ({
        fieldId: row[0],
        nome: row[1],
        indirizzo: row[2],
        citta: row[3],
        provincia: row[4],
        lat: row[5],
        lng: row[6],
      }));
      return res.status(200).json({ fields });
    }

    if (req.method === 'POST') {
      const { nome, indirizzo, citta, provincia, lat, lng } = req.body;
      const newField = [uuidv4(), nome, indirizzo, citta, provincia, `'${lat}`, `'${lng}`];
      await sheets.spreadsheets.values.append({
        spreadsheetId: SPREADSHEET_ID,
        range: 'Fields!A:G',
        valueInputOption: 'USER_ENTERED',
        requestBody: { values: [newField] },
      });
      return res.status(201).json({ success: true });
    }

    return res.status(405).json({ error: `Metodo ${req.method} non supportato` });
  } catch (error) {
    console.error('API Fields Error:', error);
    return res.status(500).json({ error: error.message });
  }
}