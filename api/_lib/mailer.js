import nodemailer from 'nodemailer';
import { formatItalianDate } from './dates.js';

export const APP_URL = (process.env.APP_URL || 'https://football-reserv.vercel.app').replace(/\/$/, '');

export function getEmailConfig() {
  return {
    user: process.env.GMAIL_USER,
    pass: process.env.GMAIL_APP_PASS,
  };
}

export function createMailer() {
  const { user, pass } = getEmailConfig();
  if (!user || !pass) {
    throw new Error('Credenziali Gmail (GMAIL_USER / GMAIL_APP_PASS) non configurate.');
  }

  return nodemailer.createTransport({
    service: 'gmail',
    pool: true,
    maxConnections: 3,
    maxMessages: 50,
    auth: { user, pass },
  });
}

function renderLayout({ accentColor = '#e11d48', badge, title, intro, detailsHtml, ctaText, ctaUrl, secondaryCtaText, secondaryCtaUrl, footerNote }) {
  return `
    <div style="background-color: #f6f7f9; padding: 24px 12px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #0f172a;">
      <div style="max-width: 580px; margin: 0 auto; background: #ffffff; border-radius: 16px; overflow: hidden; border: 1px solid #e2e8f0; box-shadow: 0 4px 16px rgba(15, 23, 42, 0.06);">
        <div style="background: ${accentColor}; padding: 20px 28px; color: #ffffff;">
          <div style="font-size: 12px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; opacity: 0.9;">
            ⚽ Football Booking${badge ? ` · ${badge}` : ''}
          </div>
          <h1 style="margin: 8px 0 0; font-size: 22px; line-height: 1.3; font-weight: 700; color: #ffffff;">
            ${title}
          </h1>
        </div>
        <div style="padding: 24px 28px;">
          <p style="margin: 0 0 18px; font-size: 15px; line-height: 1.6; color: #334155;">
            ${intro}
          </p>
          ${detailsHtml ? `
          <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px 20px; margin: 18px 0; font-size: 14px; line-height: 1.7; color: #1e293b;">
            ${detailsHtml}
          </div>` : ''}
          ${ctaUrl ? `
          <div style="text-align: center; margin: 24px 0 10px;">
            <a href="${ctaUrl}" style="display: inline-block; background: ${accentColor}; color: #ffffff; padding: 13px 28px; text-decoration: none; border-radius: 10px; font-weight: 700; font-size: 15px;">
              ${ctaText}
            </a>
            ${secondaryCtaUrl ? `
            <div style="margin-top: 12px;">
              <a href="${secondaryCtaUrl}" style="color: #475569; font-size: 13px; font-weight: 600; text-decoration: underline;">
                ${secondaryCtaText}
              </a>
            </div>` : ''}
          </div>` : ''}
          ${footerNote ? `
          <p style="margin: 18px 0 0; font-size: 13px; line-height: 1.5; color: #64748b; text-align: center;">
            ${footerNote}
          </p>` : ''}
        </div>
        <div style="background: #f8fafc; padding: 14px 28px; border-top: 1px solid #e2e8f0; text-align: center; font-size: 12px; color: #94a3b8;">
          Ricevi questa email perché sei registrato su Football Booking.
        </div>
      </div>
    </div>
  `;
}

export function buildMatchEmail(type, matchData, extra = {}) {
  const formattedDate = formatItalianDate(matchData.data);
  const matchUrl = `${APP_URL}/match/${matchData.matchId}`;
  const mapsUrl = matchData.lat && matchData.lng
    ? `https://www.google.com/maps/search/?api=1&query=${matchData.lat},${matchData.lng}`
    : null;

  if (type === 'new') {
    return {
      subject: `⚽ Nuova Partita: ${matchData.tipologia} a ${matchData.citta || matchData.luogo}!`,
      html: renderLayout({
        accentColor: '#e11d48',
        badge: 'Nuova Partita',
        title: `Nuova sfida: ${matchData.tipologia}`,
        intro: 'Una nuova partita è appena stata pubblicata! Prenota subito il tuo posto prima che finiscano.',
        detailsHtml: `
          <div><strong>🏟️ Campo:</strong> ${matchData.luogo}${matchData.citta ? ` (${matchData.citta})` : ''}</div>
          <div><strong>📅 Data:</strong> ${formattedDate}</div>
          <div><strong>⏰ Orario:</strong> ${matchData.ora}</div>
          ${matchData.prezzo !== undefined ? `<div><strong>💶 Quota:</strong> ${matchData.prezzo}€ a persona</div>` : ''}
        `,
        ctaText: 'Partecipa Ora',
        ctaUrl: matchUrl,
      }),
    };
  }

  if (type === 'update') {
    return {
      subject: `⚠️ Modifica Partita: ${matchData.tipologia} a ${matchData.citta || matchData.luogo}`,
      html: renderLayout({
        accentColor: '#d97706',
        badge: 'Aggiornamento',
        title: 'Dettagli partita aggiornati',
        intro: 'Ti avvisiamo che i dettagli di una partita a cui sei iscritto sono stati modificati:',
        detailsHtml: `
          <div><strong>🏟️ Campo:</strong> ${matchData.luogo}${matchData.citta ? ` (${matchData.citta})` : ''}</div>
          <div><strong>📅 Nuova Data:</strong> ${formattedDate}</div>
          <div><strong>⏰ Nuovo Orario:</strong> ${matchData.ora}</div>
        `,
        ctaText: 'Vedi Dettagli Partita',
        ctaUrl: matchUrl,
      }),
    };
  }

  if (type === 'delete') {
    return {
      subject: `❌ Partita Annullata: ${matchData.tipologia} (${formattedDate})`,
      html: renderLayout({
        accentColor: '#dc2626',
        badge: 'Annullata',
        title: 'Partita annullata',
        intro: `Siamo spiacenti, la partita di <strong>${matchData.tipologia}</strong> presso <strong>${matchData.luogo}</strong> prevista per <strong>${formattedDate}</strong> è stata annullata dall'organizzatore.`,
        footerNote: 'Ti aspettiamo presto in campo per la prossima sfida!',
      }),
    };
  }

  if (type === 'promotion') {
    return {
      subject: `⚽ Posto liberato! Sei in squadra per la partita a ${matchData.luogo}`,
      html: renderLayout({
        accentColor: '#059669',
        badge: 'Confermato',
        title: `Ciao ${extra.nome || 'Giocatore'}, sei in squadra!`,
        intro: `Si è appena liberato un posto per la partita presso <strong>${matchData.luogo}</strong>. Eri in lista d'attesa e ora sei <strong>ufficialmente confermato</strong>!`,
        detailsHtml: `
          <div><strong>📅 Data:</strong> ${formattedDate}</div>
          <div><strong>⏰ Orario:</strong> ${matchData.ora}</div>
          <div><strong>📍 Indirizzo:</strong> ${matchData.indirizzo || matchData.luogo}</div>
        `,
        ctaText: 'Vedi Dettagli Partita',
        ctaUrl: matchUrl,
      }),
    };
  }

  if (type === 'open_spots') {
    const postiRimasti = Math.max(1, (matchData.postiTotali || 0) - (matchData.postiOccupati || 0));
    const daysUntil = extra.daysUntil;
    const whenLabel =
      daysUntil === 0
        ? 'Oggi si gioca!'
        : daysUntil === 1
          ? 'Domani si gioca!'
          : `Mancano ${daysUntil} giorni!`;
    const spotsText = postiRimasti === 1 ? 'manca solo 1 giocatore' : `mancano ancora ${postiRimasti} giocatori`;

    return {
      subject: `⚽ ${whenLabel} Posti disponibili a ${matchData.luogo} (${matchData.postiOccupati}/${matchData.postiTotali})`,
      html: renderLayout({
        accentColor: '#e11d48',
        badge: 'Posti Disponibili',
        title: `${whenLabel} Scendi in campo!`,
        intro: `La partita di <strong>${matchData.tipologia}</strong> non è ancora al completo: <strong>${spotsText}</strong> (${matchData.postiOccupati}/${matchData.postiTotali} iscritti). Se vuoi giocare, puoi ancora iscriverti!`,
        detailsHtml: `
          <div><strong>🏟️ Campo:</strong> ${matchData.luogo}${matchData.citta ? ` (${matchData.citta})` : ''}</div>
          ${matchData.indirizzo ? `<div><strong>📍 Indirizzo:</strong> ${matchData.indirizzo}</div>` : ''}
          <div><strong>📅 Data:</strong> ${formattedDate}</div>
          <div><strong>⏰ Orario:</strong> ${matchData.ora}</div>
          <div><strong>👥 Iscritti:</strong> ${matchData.postiOccupati} / ${matchData.postiTotali} (${postiRimasti} ${postiRimasti === 1 ? 'posto libero' : 'posti liberi'})</div>
          ${matchData.prezzo !== undefined && !isNaN(matchData.prezzo) ? `<div><strong>💶 Quota:</strong> ${matchData.prezzo}€ a persona</div>` : ''}
        `,
        ctaText: 'Iscriviti Ora',
        ctaUrl: matchUrl,
        footerNote: 'Una volta iscritto non riceverai più questo promemoria per questa partita.',
      }),
    };
  }

  if (type === 'day_before') {
    return {
      subject: `⏰ Promemoria: domani giochi a ${matchData.luogo} alle ${matchData.ora}!`,
      html: renderLayout({
        accentColor: '#059669',
        badge: 'Promemoria Partita',
        title: 'Domani si scende in campo!',
        intro: `Ciao${extra.nome ? ` <strong>${extra.nome}</strong>` : ''}! Ti ricordiamo che domani hai una partita di <strong>${matchData.tipologia}</strong> confermata. Prepara gli scarpini!`,
        detailsHtml: `
          <div><strong>🏟️ Campo:</strong> ${matchData.luogo}${matchData.citta ? ` (${matchData.citta})` : ''}</div>
          ${matchData.indirizzo ? `<div><strong>📍 Indirizzo:</strong> ${matchData.indirizzo}</div>` : ''}
          <div><strong>📅 Data:</strong> ${formattedDate}</div>
          <div><strong>⏰ Orario:</strong> ${matchData.ora}</div>
          <div><strong>👥 Partecipanti:</strong> ${matchData.postiOccupati} / ${matchData.postiTotali}</div>
          ${matchData.prezzo !== undefined && !isNaN(matchData.prezzo) ? `<div><strong>💶 Quota:</strong> ${matchData.prezzo}€ a persona</div>` : ''}
        `,
        ctaText: 'Vedi Dettagli Partita',
        ctaUrl: matchUrl,
        secondaryCtaText: mapsUrl ? '📍 Apri posizione su Google Maps' : null,
        secondaryCtaUrl: mapsUrl,
        footerNote: 'Se hai un imprevisto e non riesci a partecipare, cancella la prenotazione dall\'app così da liberare il posto.',
      }),
    };
  }

  throw new Error(`Tipo email non supportato: ${type}`);
}

export async function sendEmailsBatch(transporter, messages) {
  const { user } = getEmailConfig();
  const results = { sent: 0, failed: 0, errors: [] };

  const settled = await Promise.allSettled(
    messages.map((msg) =>
      transporter.sendMail({
        from: `"Football Booking" <${user}>`,
        to: msg.to,
        subject: msg.subject,
        html: msg.html,
      })
    )
  );

  settled.forEach((outcome, index) => {
    if (outcome.status === 'fulfilled') {
      results.sent += 1;
    } else {
      results.failed += 1;
      results.errors.push({
        to: messages[index].to,
        error: outcome.reason?.message || 'Errore sconosciuto',
      });
    }
  });

  return results;
}
