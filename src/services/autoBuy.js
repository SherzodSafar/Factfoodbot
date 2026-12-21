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
// telegramId -> { cancelled, reason, page } — hozir bajarilayotgan xarid
const active = new Map();
const { Markup } = require('telegraf');

/** Bajarilayotgan xaridni to'xtatish (foydalanuvchi buyrug'i yoki tugma) */
function cancelActive(tgId, reason) {
  const j = active.get(String(tgId));
  if (!j) return false;
  j.cancelled = true;
  j.reason = reason || 'user';
  if (j.page) j.page.close().catch(() => {});
  return true;
}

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
  const sec = Account.secrets(acc);
  const passengers = watch.buyFor || [];
  if (!passengers.length) return;

  busy.add(tgId);
  const signal = { cancelled: false, page: null };
  active.set(tgId, signal);
  await Watch.update(watch.id, { lastBuyTryAt: new Date() }).catch(() => {});
  const head = `⏳ <b>Mos joy topildi — sotib olishni boshladim.</b>\n${esc(offer.train.brand)} ${esc(offer.train.number)}, ${esc(offer.train.depTime)}, ${esc(offer.cls.name)}\nBir-ikki daqiqada SMS-kod so'rayman, telefoningiz yoningizda bo'lsin.`;
  const kb = Markup.inlineKeyboard([[Markup.button.callback('⛔ To\'xtatish', 'ab_stop')]]);
  const startMsg = await bot.telegram.sendMessage(tgId, `${head}\n\n▶️ navbatda…`, { parse_mode: 'HTML', ...kb }).catch(() => null);
  const done = [];
  let cur = '';
  const onStep = (name) => {
    if (cur) done.push(cur);
    cur = name;
    if (!startMsg) return;
    const body = `${head}\n\n${done.map((d) => `✅ ${esc(d)}`).join('\n')}${done.length ? '\n' : ''}▶️ ${esc(name)}…`;
    bot.telegram.editMessageText(tgId, startMsg.message_id, undefined, body, { parse_mode: 'HTML', ...kb }).catch(() => {});
  };

  let session;
  try {
    session = await booker.startPurchase({
      auth: { ...sec, signal, onSession: (snap) => Account.setSession(watch.userId, snap) },
      signal,
      onStep,
      onAi: (stepName) => bot.telegram.sendMessage(tgId, `🧠 «${stepName}» bosqichida kod adashdi — sun'iy intellekt sahifani ko'rib davom ettiryapti…`).catch(() => {}),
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
    active.delete(tgId);
    // Muvaffaqiyatsiz urinishdan keyin bu kuzatuvda avto-xarid o'zi to'xtaydi — qayta urinish faqat siz bosganda
    await Watch.update(watch.id, { autoBuy: false }).catch(() => {});
    if (signal.cancelled) {
      await bot.telegram.sendMessage(tgId, `⛔ Avto-xarid to'xtatildi.\n\n${watchTitle(watch)}\n\nKuzatuv davom etadi (faqat xabar beraman).`, {
        parse_mode: 'HTML', ...Markup.inlineKeyboard([[Markup.button.callback('🔁 Avto-xaridni qayta yoqish', `ab_on:${watch.id}`)]]),
      }).catch(() => {});
      return;
    }
    if (e.screenshot) {
      await bot.telegram.sendPhoto(tgId, { source: e.screenshot }, { caption: `Xato paytidagi sahifa${e.url ? `: ${e.url.replace(/^https?:\/\/[^/]+/, '')}` : ''}` }).catch(() => {});
    }
    await bot.telegram.sendMessage(
      tgId,
      `⚠️ Avto-xarid amalga oshmadi: ${esc(e.message)}${e.aiLog ? `\n\n🧠 Sun'iy intellekt harakatlari:\n${esc(e.aiLog.replace(/\[ai\] /g, ''))}` : ''}\n\n${watchTitle(watch)}\n\nBu kuzatuv uchun avto-xaridni to'xtatdim — o'zim qayta urinmayman. Kuzatuv davom etadi, joy chiqsa xabar beraman.`,
      { parse_mode: 'HTML', ...Markup.inlineKeyboard([[Markup.button.callback('🔁 Qayta urinish', `ab_on:${watch.id}`)]]) },
    ).catch(() => {});
    return;
  }
  active.delete(tgId);

  const s = session.summary;
  const left = Math.max(1, Math.round((session.expiresAt - Date.now()) / 60000));
  await bot.telegram.sendMessage(
    tgId,
    `✅ <b>Bron qilindi!</b>\n\n🚄 ${esc(s.train)} — ${esc(s.dep)} → ${esc(s.arr)}\n🚆 ${esc(watch.fromCity)} → ${esc(watch.toCity)}, ${esc(watch.date)}\n💺 ${esc(s.className)}, ${esc(s.wagon)}, joy: ${esc(s.seats.join(', '))}\n👤 ${s.passengers.map(esc).join(', ')}${s.total ? `\n💰 ${money(s.total)}` : ''}\n\n📲 <b>Telefoningizga kelgan SMS-kodni shu yerga yozing.</b>\n⏳ Bron ${left} daqiqadan keyin bekor bo'ladi.`,
    { parse_mode: 'HTML', ...Markup.inlineKeyboard([[Markup.button.callback('❌ Bronni bekor qilish', 'ab_stop')]]) },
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
  const run = () => tick().catch((e) => console.error('[session] keepalive', e.message));
  setTimeout(run, 20_000); // ishga tushishi bilan darhol
  setInterval(run, 4 * 60_000);
}

/** «⛔ To'xtatish» tugmasi: bajarilayotgan xarid yoki SMS kutilayotgan bronni bekor qiladi */
async function onStop(ctx) {
  const tgId = String(ctx.from.id);
  await ctx.answerCbQuery('To\'xtatilmoqda…').catch(() => {});
  if (pendingSms.has(tgId)) {
    const p = pendingSms.get(tgId);
    await Watch.update(p.watch.id, { autoBuy: false }).catch(() => {});
    await cancelPending({ telegram: ctx.telegram }, tgId);
    return ctx.reply(`❌ Bron bekor qilindi, pul yechilmadi.\n\n${watchTitle(p.watch)}`, {
      parse_mode: 'HTML', ...Markup.inlineKeyboard([[Markup.button.callback('🔁 Avto-xaridni qayta yoqish', `ab_on:${p.watch.id}`)]]),
    });
  }
  if (cancelActive(tgId, 'button')) return null;
  return ctx.reply('Hozir bajarilayotgan xarid yo\'q.');
}

/** «🔁 Qayta urinish / qayta yoqish» */
async function onEnable(ctx) {
  const id = Number(ctx.match[1]);
  const w = await Watch.update(id, { autoBuy: true, lastBuyTryAt: null }).catch(() => null);
  await ctx.answerCbQuery(w ? 'Yoqildi' : 'Topilmadi').catch(() => {});
  if (!w || !w.active) return ctx.reply('Bu kuzatuv endi faol emas.');
  return ctx.reply('🔁 Avto-xarid qayta yoqildi — keyingi tekshiruvda (3 daqiqa ichida) mos joy bo\'lsa, sotib olishni boshlayman.');
}

/**
 * Server xarid paytida qayta ishga tushgan bo'lsa (xotira yetmay), foydalanuvchiga aytamiz —
 * jim qolib ketmasligi uchun. Avto-xarid shu kuzatuvda o'chadi, «Qayta urinish» tugmasi beriladi.
 */
async function recoverInterrupted(bot) {
  if (process.env.AUTOBUY_ENABLED !== '1') return;
  const since = new Date(Date.now() - 12 * 60_000);
  const ws = await prisma.watch.findMany({ where: { active: true, autoBuy: true, lastBuyTryAt: { gte: since } }, include: { user: true } }).catch(() => []);
  for (const w of ws) {
    await Watch.update(w.id, { autoBuy: false }).catch(() => {});
    await bot.telegram.sendMessage(String(w.user.telegramId), `⚠️ Xarid jarayonida server qayta ishga tushdi — xarid uzildi, pul yechilmadi.\n\n${watchTitle(w)}\n\n«🔁 Qayta urinish» ni bossangiz, darhol yana boshlayman.`, {
      parse_mode: 'HTML', ...Markup.inlineKeyboard([[Markup.button.callback('🔁 Qayta urinish', `ab_on:${w.id}`)]]),
    }).catch(() => {});
  }
}

module.exports = { recoverInterrupted, maybeBuy, handleSms, pendingSms, startKeepalive, cancelActive, onStop, onEnable, isBusy: (id) => active.has(String(id)) };
