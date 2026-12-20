/**
 * Avtomatik xarid: joy topilganda bron qiladi, karta bilan to'lovni boshlaydi
 * va SMS kodini foydalanuvchidan Telegram orqali so'raydi.
 */
const Account = require('../models/Account');
const Watch = require('../models/Watch');
const booker = require('./booker');
const { esc, money, watchTitle } = require('../utils/format');
const { norm } = require('./railwayScraper');

// telegramId -> { session, watch, timer }
const pendingSms = new Map();
// Bir vaqtda bitta foydalanuvchi uchun bitta xarid
const busy = new Set();

const RETRY_MS = 5 * 60_000;
// Telegram tasdig'i kelmasa, har 5 daqiqada qayta so'rab bezovta qilmaslik uchun
const loginFails = new Map();

function pickOffer(watch, matched) {
  const need = (watch.buyFor || []).length || watch.passengers || 1;
  const wanted = watch.carClass && watch.carClass !== 'ANY' ? watch.carClass.split(',').map(norm) : null;
  const offers = [];
  for (const t of matched) {
    for (const c of t.classes) {
      if (c.seats >= need) offers.push({ train: t, cls: c });
    }
  }
  // foydalanuvchi tanlagan vagon turlari tartibi, keyin narx bo'yicha
  offers.sort((a, b) => {
    const ia = wanted ? wanted.findIndex((w) => norm(a.cls.name).includes(w)) : 0;
    const ib = wanted ? wanted.findIndex((w) => norm(b.cls.name).includes(w)) : 0;
    if (ia !== ib) return ia - ib;
    return (a.cls.price || 0) - (b.cls.price || 0);
  });
  return offers[0] || null;
}

async function cancelPending(bot, tgId, reason) {
  const p = pendingSms.get(tgId);
  if (!p) return;
  pendingSms.delete(tgId);
  clearTimeout(p.timer);
  busy.delete(tgId);
  await booker.closeSession(p.session);
  if (reason) await bot.telegram.sendMessage(tgId, reason).catch(() => {});
}

/** Monitor chaqiradi: mos joy bor va kuzatuvda avto-xarid yoqilgan */
async function maybeBuy(bot, watch, matched) {
  if (process.env.AUTOBUY_ENABLED !== '1') return;
  const tgId = String(watch.user.telegramId);
  if (!watch.autoBuy || busy.has(tgId) || pendingSms.has(tgId)) return;
  if (watch.lastBuyTryAt && Date.now() - new Date(watch.lastBuyTryAt).getTime() < RETRY_MS) return;
  const offer = pickOffer(watch, matched);
  if (!offer) return;

  const acc = await Account.get(watch.userId);
  if (!Account.ready(acc)) return;
  if (!acc.sessionEnc && (loginFails.get(tgId) || 0) >= 2) return;
  const sec = Account.secrets(acc);
  const passengers = watch.buyFor || [];
  if (!passengers.length) return;

  busy.add(tgId);
  await Watch.update(watch.id, { lastBuyTryAt: new Date() }).catch(() => {});
  await bot.telegram.sendMessage(
    tgId,
    `⏳ <b>Mos joy topildi — sotib olishni boshladim.</b>\n${esc(offer.train.brand)} ${esc(offer.train.number)}, ${esc(offer.train.depTime)}, ${esc(offer.cls.name)}\nBir daqiqa ichida SMS-kod so'rayman, telefoningiz yoningizda bo'lsin.`,
    { parse_mode: 'HTML' },
  ).catch(() => {});

  let session;
  try {
    session = await booker.startPurchase({
      auth: { ...sec, onSession: (snap) => Account.setSession(watch.userId, snap) },
      notify: sec.tgPhone ? () => bot.telegram.sendMessage(tgId, '📲 Saytga kirish uchun Telegram\'ingizga so\'rov yuborildi — «Confirm / Tasdiqlash» ni bosing (2 daqiqa).').catch(() => {}) : null,
      card: sec.card,
      expiry: sec.expiry,
      watch,
      train: offer.train,
      className: offer.cls.name,
      passengers,
    });
  } catch (e) {
    busy.delete(tgId);
    if (/Telegram|kirib bo.lmadi|tasdiqlash/i.test(e.message)) {
      const n = (loginFails.get(tgId) || 0) + 1;
      loginFails.set(tgId, n);
      if (n >= 2) {
        await bot.telegram.sendMessage(tgId, '🔐 Saytga kirish ikki marta muvaffaqiyatsiz bo\'ldi. Bezovta qilmaslik uchun avto-xaridni to\'xtatdim. «🤖 Avto-xarid» → «Hisobni qayta ulash» orqali qayta ulang — shundan keyin avto-xarid o\'zi davom etadi.').catch(() => {});
        return;
      }
    } else {
      loginFails.delete(tgId);
    }
    if (e.screenshot) {
      await bot.telegram.sendPhoto(tgId, { source: e.screenshot }, { caption: `Xato paytidagi sahifa${e.url ? `: ${e.url.replace(/^https?:\/\/[^/]+/, '')}` : ''}` }).catch(() => {});
    }
    await bot.telegram.sendMessage(
      tgId,
      `⚠️ Avto-xarid amalga oshmadi: ${esc(e.message)}\n\n${watchTitle(watch)}\n\nKuzatishda davom etaman, ${Math.round(RETRY_MS / 60000)} daqiqadan keyin yana urinaman.`,
      { parse_mode: 'HTML' },
    ).catch(() => {});
    return;
  }

  loginFails.delete(tgId);
  const s = session.summary;
  const left = Math.max(1, Math.round((session.expiresAt - Date.now()) / 60000));
  await bot.telegram.sendMessage(
    tgId,
    `✅ <b>Bron qilindi!</b>\n\n🚄 ${esc(s.train)} — ${esc(s.dep)} → ${esc(s.arr)}\n🚆 ${esc(watch.fromCity)} → ${esc(watch.toCity)}, ${esc(watch.date)}\n💺 ${esc(s.className)}, ${esc(s.wagon)}, joy: ${esc(s.seats.join(', '))}\n👤 ${s.passengers.map(esc).join(', ')}${s.total ? `\n💰 ${money(s.total)}` : ''}\n\n📲 <b>Telefoningizga kelgan SMS-kodni shu yerga yozing.</b>\n⏳ Bron ${left} daqiqadan keyin bekor bo'ladi.`,
    { parse_mode: 'HTML' },
  ).catch(() => {});

  const timer = setTimeout(() => {
    cancelPending(bot, tgId, '⌛ SMS-kod vaqtida kelmadi — bron bekor bo\'ladi. Kuzatishda davom etyapman.');
  }, Math.max(60_000, session.expiresAt - Date.now()));
  pendingSms.set(tgId, { session, watch, timer, tries: 0 });
}

/** Foydalanuvchi SMS kodini yozdi */
async function handleSms(ctx, next) {
  const tgId = String(ctx.from.id);
  const p = pendingSms.get(tgId);
  const text = (ctx.message && ctx.message.text) || '';
  if (!p || !/^\s*\d{4,8}\s*$/.test(text)) return next();
  ctx.deleteMessage().catch(() => {});
  const wait = await ctx.reply('⏳ Kodni kiritib, to\'lovni tasdiqlayapman…');
  let res;
  try {
    res = await booker.confirmSms(p.session, text.trim());
  } catch (e) {
    res = { ok: false, retry: false, error: e.message };
  }
  await ctx.telegram.deleteMessage(ctx.chat.id, wait.message_id).catch(() => {});
  if (!res.ok) {
    p.tries += 1;
    if (res.retry && p.tries < 3) {
      return ctx.reply(`❌ ${res.error}. Kodni qayta yuboring.`);
    }
    await cancelPending({ telegram: ctx.telegram }, tgId);
    return ctx.reply(`❌ To'lov amalga oshmadi: ${res.error}. Kuzatishda davom etyapman.`);
  }
  clearTimeout(p.timer);
  pendingSms.delete(tgId);
  busy.delete(tgId);
  await booker.closeSession(p.session);
  await Watch.update(p.watch.id, { active: false }).catch(() => {});
  const s = p.session.summary;
  return ctx.reply(
    `🎉 <b>Chipta sotib olindi!</b>\n\n🎫 Elektron chipta: <b>${esc(res.ticket || '')}</b>\n🚄 ${esc(s.train)} — ${esc(s.dep)} → ${esc(s.arr)}\n🚆 ${esc(p.watch.fromCity)} → ${esc(p.watch.toCity)}, ${esc(p.watch.date)}\n💺 ${esc(s.className)}, ${esc(s.wagon)}, joy: ${esc(s.seats.join(', '))}\n👤 ${s.passengers.map(esc).join(', ')}${s.total ? `\n💰 ${money(s.total)}` : ''}\n\nChiptani saytdagi «Mening yangi buyurtmalarim» bo'limidan yuklab olishingiz mumkin. Bu kuzatuv yakunlandi.`,
    { parse_mode: 'HTML' },
  );
}

// Sayt sessiyasini har 8 daqiqada yangilab turish — xarid paytida Telegram tasdig'i so'ralmasligi uchun
const prisma = require('../database/connection');
const lostNotified = new Set();
function startKeepalive(bot) {
  if (process.env.AUTOBUY_ENABLED !== '1') return;
  const tick = async () => {
    const accs = await prisma.account.findMany({ where: { sessionEnc: { not: null } }, include: { user: true } }).catch(() => []);
    for (const acc of accs) {
      const tgId = String(acc.user.telegramId);
      if (busy.has(tgId) || pendingSms.has(tgId)) continue;
      const sec = Account.secrets(acc);
      // eslint-disable-next-line no-await-in-loop
      const ok = await booker.refreshSession({ session: sec.session, onSession: (snap) => Account.setSession(acc.userId, snap) }).catch(() => null);
      console.log('[session] yangilash', ok ? 'OK' : (ok === false ? 'eskirgan' : 'xato'));
      if (ok === false) {
        // ikkinchi urinish
        // eslint-disable-next-line no-await-in-loop
        const again = await booker.refreshSession({ session: sec.session, onSession: (snap) => Account.setSession(acc.userId, snap) }).catch(() => null);
        if (again) continue;
        // eslint-disable-next-line no-await-in-loop
        await Account.setSession(acc.userId, null).catch(() => {});
        if (!lostNotified.has(tgId)) {
          lostNotified.add(tgId);
          // eslint-disable-next-line no-await-in-loop
          await bot.telegram.sendMessage(tgId, '🔐 Saytdagi kirish muddati tugadi. Avto-xarid ishlashi uchun «🤖 Avto-xarid» → «Hisobni qayta ulash» ni bosing.').catch(() => {});
        }
      } else if (ok) {
        lostNotified.delete(tgId);
      }
    }
  };
  setInterval(() => { tick().catch((e) => console.error('[session] keepalive', e.message)); }, 8 * 60_000);
}

module.exports = { maybeBuy, handleSms, pendingSms, startKeepalive };
