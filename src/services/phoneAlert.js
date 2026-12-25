/**
 * Chipta Radar telefon ilovasiga signal: joy chiqqanda ilova telefonga "qo'ng'iroq" qiladi.
 * Manzil va maxfiy kalit muhit o'zgaruvchilaridan olinadi; berilmagan bo'lsa jim o'tkazib yuboriladi.
 * Hech qachon Telegram xabari yoki xaridni to'xtatmaydi.
 */
const plain = (s) => String(s || '')
  .replace(/<[^>]+>/g, '')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');

function dmy(date) {
  const m = String(date || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}.${m[2]}.${m[1]}` : String(date || '');
}

async function sendPhoneAlert(watch, text, titleOverride) {
  const url = process.env.CHIPTA_APP_URL;
  const secret = process.env.CHIPTA_APP_SECRET;
  if (!url || !secret) return 0;
  const body = {
    chat: String(watch.user.telegramId),
    title: (titleOverride || `${watch.fromCity} → ${watch.toCity}, ${dmy(watch.date)}`).slice(0, 120),
    text: plain(text).slice(0, 2000),
    intl: false,
  };
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-App-Secret': secret },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(8000),
    });
    console.log(`[phone] ilovaga signal: HTTP ${res.status}`);
    return res.status;
  } catch (e) {
    console.error(`[phone] ilovaga signal yuborilmadi: ${String(e && e.message).split('\n')[0]}`);
    return -1;
  }
}

module.exports = { sendPhoneAlert };
