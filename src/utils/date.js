const { TZ } = require('../config/default');

const MONTHS_UZ = ['Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun', 'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr'];
const WEEKDAYS_UZ = ['Yak', 'Dush', 'Sesh', 'Chor', 'Pay', 'Jum', 'Shan'];

// Toshkent vaqti bo'yicha bugungi sana: YYYY-MM-DD
function todayStr() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

function addDays(dateStr, n) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return dt.toISOString().slice(0, 10);
}

function parts(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return { y, m, d };
}

// "25-dekabr (Jum)"
function human(dateStr) {
  const { y, m, d } = parts(dateStr);
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return `${d}-${MONTHS_UZ[m - 1].toLowerCase()} (${WEEKDAYS_UZ[wd]})`;
}

// Foydalanuvchi yozgan sanani tushunish: 25.12, 25.12.2026, 2026-12-25
function parseUserDate(text) {
  const t = String(text).trim();
  let y; let m; let d;
  let mt = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (mt) { [, y, m, d] = mt.map(Number); } else {
    mt = t.match(/^(\d{1,2})[./-](\d{1,2})(?:[./-](\d{2,4}))?$/);
    if (!mt) return null;
    d = Number(mt[1]); m = Number(mt[2]);
    y = mt[3] ? Number(mt[3]) : Number(todayStr().slice(0, 4));
    if (y < 100) y += 2000;
    if (!mt[3]) {
      const candidate = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      if (candidate < todayStr()) y += 1;
    }
  }
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCMonth() !== m - 1) return null;
  return dt.toISOString().slice(0, 10);
}

module.exports = { MONTHS_UZ, todayStr, addDays, parts, human, parseUserDate };
