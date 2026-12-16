export function parseMatchDateTime(dataStr, oraStr = '00:00') {
  if (!dataStr) return null;
  const dateParts = String(dataStr).split('-').map(Number);
  if (dateParts.length !== 3 || dateParts.some(isNaN)) return null;
  const [year, month, day] = dateParts;
  const timeParts = String(oraStr || '00:00').split(':').map(Number);
  const hours = !isNaN(timeParts[0]) ? timeParts[0] : 0;
  const minutes = !isNaN(timeParts[1]) ? timeParts[1] : 0;
  return new Date(year, month - 1, day, hours, minutes, 0, 0);
}

export function isMatchPast(dataStr, oraStr = '23:59') {
  const dt = parseMatchDateTime(dataStr, oraStr);
  if (!dt) return false;
  return dt.getTime() < Date.now();
}

export function formatShortItalianDate(dataStr) {
  const dt = parseMatchDateTime(dataStr, '12:00');
  if (!dt) return dataStr || '';
  const formatted = new Intl.DateTimeFormat('it-IT', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(dt);
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

export function formatLongItalianDate(dataStr) {
  const dt = parseMatchDateTime(dataStr, '12:00');
  if (!dt) return dataStr || '';
  const formatted = new Intl.DateTimeFormat('it-IT', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(dt);
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

export function formatBirthDate(dataStr) {
  const dt = parseMatchDateTime(dataStr, '12:00');
  if (!dt) return dataStr || '—';
  return new Intl.DateTimeFormat('it-IT', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(dt);
}

export function getMatchCountdown(dataStr, oraStr) {
  const dt = parseMatchDateTime(dataStr, oraStr || '00:00');
  if (!dt) return null;
  const now = new Date();
  if (dt.getTime() < now.getTime()) return null;

  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const matchStart = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
  const diffDays = Math.round((matchStart - todayStart) / 86400000);

  if (diffDays === 0) return { label: 'Oggi', urgent: true, days: 0 };
  if (diffDays === 1) return { label: 'Domani', urgent: true, days: 1 };
  if (diffDays <= 3) return { label: `Tra ${diffDays} gg`, urgent: false, days: diffDays };
  return null;
}

export function formatMatchType(tipologia) {
  if (!tipologia) return 'Partita';
  const trimmed = String(tipologia).trim();
  if (/^calcio\s+a/i.test(trimmed)) return trimmed;
  return `Calcio a ${trimmed}`;
}
