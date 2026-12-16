const TIMEZONE = 'Europe/Rome';

export function getRomeDateString(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export function getRomeTimeString(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);

  const hour = parts.find((p) => p.type === 'hour')?.value || '00';
  const minute = parts.find((p) => p.type === 'minute')?.value || '00';
  return `${hour === '24' ? '00' : hour}:${minute}`;
}

export function normalizeTime(oraStr = '') {
  const parts = String(oraStr).trim().split(':');
  if (parts.length < 2) return '00:00';
  return `${parts[0].padStart(2, '0')}:${parts[1].padStart(2, '0')}`;
}

export function isMatchInPast(dataStr, oraStr, now = new Date()) {
  if (!dataStr) return false;
  const todayStr = getRomeDateString(now);
  if (dataStr < todayStr) return true;
  if (dataStr > todayStr) return false;
  const nowTime = getRomeTimeString(now);
  return normalizeTime(oraStr) < nowTime;
}

export function getDaysUntilMatch(dataStr, now = new Date()) {
  if (!dataStr || !/^\d{4}-\d{2}-\d{2}$/.test(dataStr)) return null;
  const todayStr = getRomeDateString(now);
  const [ty, tm, td] = todayStr.split('-').map(Number);
  const [my, mm, md] = dataStr.split('-').map(Number);

  const todayUTC = Date.UTC(ty, tm - 1, td);
  const matchUTC = Date.UTC(my, mm - 1, md);
  return Math.round((matchUTC - todayUTC) / 86400000);
}

export function formatItalianDate(dataStr) {
  if (!dataStr || !/^\d{4}-\d{2}-\d{2}$/.test(dataStr)) return dataStr || '';
  const [year, month, day] = dataStr.split('-').map(Number);
  const d = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  return new Intl.DateTimeFormat('it-IT', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(d);
}
