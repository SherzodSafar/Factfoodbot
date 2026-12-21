const { Markup } = require('telegraf');
const User = require('../models/User');
const Account = require('../models/Account');
const booker = require('../services/booker');
const autoBuy = require('../services/autoBuy');
const crypto = require('../utils/crypto');
const { esc } = require('../utils/format');

const BTN_AUTO = '🤖 Avto-xarid';

// telegramId -> { step: 'email'|'password'|'card'|'expiry', email?, card? }
const setup = new Map();

function menuKeyboard(acc) {
  const rows = [
    [Markup.button.callback(acc && (acc.email || acc.tgPhoneEnc) ? '🔐 Hisobni qayta ulash' : '🔐 Sayt hisobini ulash', 'ab_login')],
    [Markup.button.callback(acc && acc.cardEnc ? '💳 Kartani almashtirish' : '💳 Kartani ulash', 'ab_card')],
  ];
  if (acc && (acc.email || acc.tgPhoneEnc)) rows.push([Markup.button.callback('👥 Yo\'lovchilar ro\'yxatini yangilash', 'ab_pass')]);
  if (acc) rows.push([Markup.button.callback('🗑 Ma\'lumotlarni o\'chirish', 'ab_del')]);
  return Markup.inlineKeyboard(rows);
}

function statusText(acc) {
  const p = acc && Array.isArray(acc.passengers) ? acc.passengers : [];
  return '<b>🤖 Avtomatik xarid</b>\n\n'
    + 'Joy chiqishi bilan bot sizning eticket.uzrailpass.uz hisobingizdan bron qiladi, kartangiz bilan to\'lovni boshlaydi va SMS-kodni sizdan so\'raydi. Kodni yubormaguningizcha pul yechilmaydi.\n\n'
    + `🔐 Hisob: ${acc && acc.email ? `✅ ${esc(acc.email)}` : (acc && acc.tgPhoneEnc ? '✅ Telegram orqali' : '❌ ulanmagan')}\n`
    + `💳 Karta: ${acc && acc.cardMask ? `✅ ${esc(acc.cardMask)}` : '❌ ulanmagan'}\n`
    + `👥 Saqlangan yo'lovchilar: ${p.length ? `${p.length} ta` : '—'}\n\n`
    + (Account.ready(acc)
      ? '✅ Tayyor. Yangi kuzatuv qo\'shganda «Avtomatik sotib olish» ni tanlashingiz mumkin.'
      : 'Avto-xarid uchun hisob va kartani ulang.');
}

const ENABLED = process.env.AUTOBUY_ENABLED === '1';

const tgNotify = (ctx) => () => ctx.reply('📲 Telegram\'ingizga saytga kirish so\'rovi yuborildi. Telegram xizmat xabarlarida «Confirm / Tasdiqlash» tugmasini bosing (2 daqiqa ichida).').catch(() => {});

async function show(ctx) {
  if (!ENABLED) {
    const user = await User.upsertFromCtx(ctx.from);
    const acc = await Account.get(user.id);
    return ctx.reply(
      '🤖 <b>Avtomatik xarid o\'chirilgan.</b>\n\nSayt (eticket.uzrailpass.uz) hisobga kirishni Google reCAPTCHA bilan himoyalaydi va serverdagi avtomatik kirishni rad etadi. Bu himoyani chetlab o\'tmaymiz.\n\nBot joy chiqishi bilan darhol xabar beradi — chiptani saytdan o\'zingiz olasiz.'
        + (acc ? '\n\nOldin kiritilgan hisob/karta ma\'lumotlarini o\'chirish uchun pastdagi tugmani bosing.' : ''),
      { parse_mode: 'HTML', ...(acc ? Markup.inlineKeyboard([[Markup.button.callback('🗑 Ma\'lumotlarni o\'chirish', 'ab_del')]]) : {}) },
    );
  }
  if (!crypto.available()) return ctx.reply('Avto-xarid hozircha sozlanmagan (server kaliti yo\'q).');
  const user = await User.upsertFromCtx(ctx.from);
  const acc = await Account.get(user.id);
  return ctx.reply(statusText(acc), { parse_mode: 'HTML', ...menuKeyboard(acc) });
}

async function onLogin(ctx) {
  await ctx.answerCbQuery();
  return ctx.reply('Saytga qanday kirilsin?', Markup.inlineKeyboard([
    [Markup.button.callback('✈️ Telegram orqali (tavsiya)', 'ab_login_tg')],
    [Markup.button.callback('📧 Pochta va parol', 'ab_login_pw')],
  ]));
}

async function onLoginTg(ctx) {
  await ctx.answerCbQuery();
  setup.set(ctx.from.id, { step: 'tgphone' });
  return ctx.reply('📱 Telegram hisobingiz ulangan <b>telefon raqamini</b> yozing (masalan +998901234567).\n\nBot saytga kirmoqchi bo\'lganda Telegram\'ingizga tasdiqlash so\'rovi keladi — uni o\'zingiz bosasiz.', { parse_mode: 'HTML' });
}

async function onLoginPw(ctx) {
  await ctx.answerCbQuery();
  setup.set(ctx.from.id, { step: 'email' });
  return ctx.reply('📧 eticket.uzrailpass.uz saytiga kiradigan <b>elektron pochta</b> yoki <b>telefon raqamingizni</b> (+998…) yozing:', { parse_mode: 'HTML' });
}

async function onCard(ctx) {
  await ctx.answerCbQuery();
  setup.set(ctx.from.id, { step: 'card' });
  return ctx.reply('💳 Uzcard yoki Humo <b>karta raqamini</b> yozing (16 ta raqam). Xabaringiz chatdan darhol o\'chiriladi, karta serverda shifrlangan holda saqlanadi.', { parse_mode: 'HTML' });
}

async function onPassengers(ctx) {
  await ctx.answerCbQuery('Yangilayapman…');
  const user = await User.upsertFromCtx(ctx.from);
  const acc = await Account.get(user.id);
  const sec = Account.secrets(acc);
  if (!sec || !(sec.password || sec.tgPhone)) return ctx.reply('Avval hisobni ulang.');
  if (autoBuy.cancelActive(ctx.from.id, 'command')) await ctx.reply('⛔ Oldingi avto-xarid urinishini to\'xtatdim — sizning buyrug\'ingizni bajaryapman.');
  const wait = await ctx.reply('⏳ Saytdan yo\'lovchilar ro\'yxatini olyapman…');
  try {
    const list = await booker.fetchPassengers({ ...sec, onSession: (snap) => Account.setSession(user.id, snap) }, tgNotify(ctx));
    await Account.setPassengers(user.id, list);
    await ctx.telegram.deleteMessage(ctx.chat.id, wait.message_id).catch(() => {});
    return ctx.reply(`👤 Saytdagi hisob: <b>${esc(list.account || '?')}</b>\n✅ ${list.length} ta saqlangan yo'lovchi:\n${list.map((p) => `• ${esc(p.fio)}`).join('\n') || '—'}`, { parse_mode: 'HTML' });
  } catch (e) {
    await ctx.telegram.deleteMessage(ctx.chat.id, wait.message_id).catch(() => {});
    if (e.screenshot) await ctx.replyWithPhoto({ source: e.screenshot }).catch(() => {});
    return ctx.reply(`❌ ${e.message}${e.apiLog ? `\n\n🔎 ${e.apiLog}` : ''}`);
  }
}

async function onDelete(ctx) {
  await ctx.answerCbQuery();
  const user = await User.upsertFromCtx(ctx.from);
  await Account.remove(user.id);
  return ctx.reply('🗑 Hisob, karta va yo\'lovchilar ma\'lumotlari o\'chirildi.');
}

/** Sozlash bosqichidagi matnlar */
async function onText(ctx, next) {
  const st = setup.get(ctx.from.id);
  if (!st) return next();
  const text = (ctx.message.text || '').trim();
  const user = await User.upsertFromCtx(ctx.from);

  if (st.step === 'tgphone') {
    const d = text.replace(/\D/g, '');
    if (!(d.length === 12 && d.startsWith('998')) && d.length !== 9) return ctx.reply('Raqam noto\'g\'ri. Masalan: +998901234567');
    const phone = d.length === 9 ? `998${d}` : d;
    setup.delete(ctx.from.id);
    if (autoBuy.cancelActive(ctx.from.id, 'command')) await ctx.reply('⛔ Oldingi avto-xarid urinishini to\'xtatdim — sizning buyrug\'ingizni bajaryapman.');
    // Shu raqam bilan amal qilayotgan sessiya bo'lsa — Telegram tasdig'isiz ishlatamiz
    const prev = Account.secrets(await Account.get(user.id));
    const session = prev && prev.tgPhone === phone ? prev.session : null;
    const wait = await ctx.reply(session ? '⏳ Saytga kiryapman…' : '⏳ Saytdagi «Telegram bilan kirish» ni ochyapman…');
    try {
      let snapSaved = null;
      const list = await booker.fetchPassengers({ tgPhone: phone, session, onSession: async (snap) => { snapSaved = snap; } }, tgNotify(ctx));
      await Account.setTelegramLogin(user.id, phone, list);
      if (snapSaved) await Account.setSession(user.id, snapSaved);
      await ctx.telegram.deleteMessage(ctx.chat.id, wait.message_id).catch(() => {});
      await ctx.reply(`✅ Telegram orqali saytga kirildi!\n👤 Saytdagi hisob: <b>${esc(list.account || '?')}</b>\n\n👥 Saqlangan yo'lovchilar (${list.length}):\n${list.map((p) => `• ${esc(p.fio)}`).join('\n') || '—'}${list.length ? '' : '\n\nBu hisobda saqlangan yo\'lovchi yo\'q. Ehtimol, Telegram orqali kirilgan hisob siz pochta bilan ishlatadigan hisobdan boshqa. Saytda shu hisobga «Mening sayohatdagi hamrohlarim» bo\'limidan yo\'lovchilarni qo\'shing yoki saytdagi profil sozlamalarida Telegram\'ni asosiy hisobingizga ulang, keyin «Yo\'lovchilar ro\'yxatini yangilash» ni bosing.'}`, { parse_mode: 'HTML' });
      return show(ctx);
    } catch (e) {
      await ctx.telegram.deleteMessage(ctx.chat.id, wait.message_id).catch(() => {});
      if (e.screenshot) await ctx.replyWithPhoto({ source: e.screenshot }, { caption: 'Sayt shu holatda qoldi' }).catch(() => {});
      if (e.screenshot2) await ctx.replyWithPhoto({ source: e.screenshot2 }, { caption: 'Telegram kirish oynasi' }).catch(() => {});
      return ctx.reply(`❌ ${e.message}${e.apiLog ? `\n\n🔎 Sayt javoblari:\n${e.apiLog}` : ''}`);
    }
  }
  if (st.step === 'email') {
    const isEmail = /^\S+@\S+\.\S+$/.test(text);
    const phoneDigits = text.replace(/\D/g, '');
    if (!isEmail && !(phoneDigits.length === 9 || (phoneDigits.length === 12 && phoneDigits.startsWith('998')))) {
      return ctx.reply('Pochta yoki telefon raqam noto\'g\'ri. Masalan: example@gmail.com yoki +998901234567');
    }
    st.email = text;
    st.step = 'password';
    return ctx.reply('🔑 Endi shu hisobning <b>parolini</b> yozing. Xabaringiz chatdan darhol o\'chiriladi, parol serverda shifrlangan holda saqlanadi.', { parse_mode: 'HTML' });
  }
  if (st.step === 'password') {
    ctx.deleteMessage().catch(() => {});
    setup.delete(ctx.from.id);
    autoBuy.cancelActive(ctx.from.id, 'command');
    const wait = await ctx.reply('⏳ Saytga kirib ko\'ryapman va saqlangan yo\'lovchilarni olyapman…');
    try {
      let snapSaved = null;
      const list = await booker.fetchPassengers({ email: st.email, password: text, onSession: async (snap) => { snapSaved = snap; } }, tgNotify(ctx));
      await Account.setLogin(user.id, st.email, text, list);
      if (snapSaved) await Account.setSession(user.id, snapSaved);
      await ctx.telegram.deleteMessage(ctx.chat.id, wait.message_id).catch(() => {});
      await ctx.reply(`✅ Hisob ulandi: ${esc(st.email)}\n\n👥 Saqlangan yo'lovchilar (${list.length}):\n${list.map((p) => `• ${esc(p.fio)}`).join('\n') || '—'}${list.length ? '' : '\n\nSaytdagi «Mening sayohatdagi hamrohlarim» bo\'limiga yo\'lovchi qo\'shing, keyin ro\'yxatni yangilang.'}`, { parse_mode: 'HTML' });
      return show(ctx);
    } catch (e) {
      await ctx.telegram.deleteMessage(ctx.chat.id, wait.message_id).catch(() => {});
      console.error('[login]', e.message);
      if (e.screenshot) await ctx.replyWithPhoto({ source: e.screenshot }, { caption: 'Sayt shu holatda qoldi (parol ko\'rinmaydi)' }).catch(() => {});
      return ctx.reply(`❌ ${e.message}${e.apiLog ? `\n\n🔎 Sayt javoblari:\n${e.apiLog}` : ''}\n\nQayta urinish uchun «🤖 Avto-xarid» → «Sayt hisobini ulash».`);
    }
  }
  if (st.step === 'card') {
    ctx.deleteMessage().catch(() => {});
    const digits = text.replace(/\D/g, '');
    if (!/^(8600|9860|5614|6262|4|5)\d+$/.test(digits) || digits.length !== 16) {
      return ctx.reply('Karta raqami noto\'g\'ri (16 ta raqam bo\'lishi kerak). Qayta yozing:');
    }
    st.card = digits;
    st.step = 'expiry';
    return ctx.reply('📅 Kartaning <b>amal qilish muddatini</b> yozing, masalan: <code>12/29</code>', { parse_mode: 'HTML' });
  }
  if (st.step === 'expiry') {
    ctx.deleteMessage().catch(() => {});
    const m = text.match(/^(\d{1,2})\s*[/.-]?\s*(\d{2})$/);
    if (!m || Number(m[1]) < 1 || Number(m[1]) > 12) return ctx.reply('Muddat noto\'g\'ri. Masalan: 12/29');
    setup.delete(ctx.from.id);
    await Account.setCard(user.id, st.card, `${m[1].padStart(2, '0')}/${m[2]}`);
    await ctx.reply('✅ Karta ulandi.');
    return show(ctx);
  }
  return next();
}

module.exports = { ENABLED, BTN_AUTO, show, onLogin, onLoginTg, onLoginPw, onCard, onPassengers, onDelete, onText };
