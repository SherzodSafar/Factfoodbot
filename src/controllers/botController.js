const { Markup } = require('telegraf');
const config = require('../config/default');
const User = require('../models/User');
const Account = require('../models/Account');
const Watch = require('../models/Watch');
const { searchTrains } = require('../services/railwayScraper');
const { matchTrains, signature } = require('../services/matcher');
const { buyKeyboard } = require('../services/monitor');
const { watchTitle, trainsBlock, esc } = require('../utils/format');
const { todayStr, addDays, human, parseUserDate } = require('../utils/date');

const BTN_NEW = '➕ Yangi kuzatuv';
const BTN_LIST = '📋 Kuzatuvlarim';
const BTN_HELP = 'ℹ️ Yordam';

// Yangi kuzatuv yaratilayotgan paytdagi vaqtinchalik holat: telegramId -> draft
const drafts = new Map();

const BTN_AUTO = '🤖 Avto-xarid';
const mainMenu = () => Markup.keyboard([[BTN_NEW], [BTN_LIST, BTN_AUTO], [BTN_HELP]]).resize();

const cityKeyboard = (prefix, exclude) => {
  const btns = config.CITIES
    .map((c, i) => ({ c, i }))
    .filter(({ c }) => c !== exclude)
    .map(({ c, i }) => Markup.button.callback(c, `${prefix}:${i}`));
  const rows = [];
  for (let i = 0; i < btns.length; i += 3) rows.push(btns.slice(i, i + 3));
  rows.push([Markup.button.callback('❌ Bekor qilish', 'cancel')]);
  return Markup.inlineKeyboard(rows);
};

const dateKeyboard = () => {
  const today = todayStr();
  const btns = [];
  for (let i = 0; i < 15; i += 1) {
    const d = addDays(today, i);
    btns.push(Markup.button.callback(human(d), `d:${d}`));
  }
  const rows = [];
  for (let i = 0; i < btns.length; i += 3) rows.push(btns.slice(i, i + 3));
  rows.push([Markup.button.callback('✍️ Boshqa sanani yozish', 'dm')]);
  rows.push([Markup.button.callback('❌ Bekor qilish', 'cancel')]);
  return Markup.inlineKeyboard(rows);
};

const optionKeyboard = (prefix, list, anyLabel) => {
  const rows = [[Markup.button.callback(anyLabel, `${prefix}:A`)]];
  for (let i = 0; i < list.length; i += 2) {
    rows.push(list.slice(i, i + 2).map((t, j) => Markup.button.callback(t, `${prefix}:${i + j}`)));
  }
  rows.push([Markup.button.callback('❌ Bekor qilish', 'cancel')]);
  return Markup.inlineKeyboard(rows);
};

async function safeEdit(ctx, text, extra = {}) {
  try {
    await ctx.editMessageText(text, { parse_mode: 'HTML', ...extra });
  } catch (e) {
    await ctx.reply(text, { parse_mode: 'HTML', ...extra });
  }
}

// ───────────── Buyruqlar ─────────────

async function start(ctx) {
  await User.upsertFromCtx(ctx.from);
  drafts.delete(ctx.from.id);
  await ctx.reply(
    `Assalomu alaykum, ${esc(ctx.from.first_name || '')}! 👋\n\n`
    + 'Men <b>O\'zbekiston temir yo\'llari</b> chiptalarini siz uchun kuzatib turaman.\n\n'
    + 'Yo\'nalish, sana va poyezd turini tanlang — o\'sha poyezdda bo\'sh joy paydo bo\'lishi bilan sizga darhol xabar beraman. 🚆',
    { parse_mode: 'HTML', ...mainMenu() },
  );
}

async function help(ctx) {
  await ctx.reply(
    '<b>Qanday ishlaydi?</b>\n\n'
    + `1️⃣ «${BTN_NEW}» tugmasini bosing.\n`
    + '2️⃣ Qayerdan, qayerga, qaysi sana, qaysi poyezd va vagon turini tanlang.\n'
    + `3️⃣ Bot har ${config.CHECK_INTERVAL_MIN} daqiqada eticket.uzrailpass.uz saytini tekshiradi.\n`
    + '4️⃣ Mos poyezdda bo\'sh joy paydo bo\'lsa — darhol xabar keladi.\n\n'
    + `«${BTN_LIST}» bo'limida kuzatuvlarni ko'rish, hozir tekshirish yoki o'chirish mumkin.\n\n`
    + '<i>Bot chiptani o\'zi sotib olmaydi — xabar kelgach, saytdan o\'zingiz xarid qilasiz.</i>',
    { parse_mode: 'HTML', ...mainMenu() },
  );
}

async function newWatch(ctx) {
  const user = await User.upsertFromCtx(ctx.from);
  const n = await Watch.countActiveByUser(user.id);
  if (n >= config.MAX_WATCHES_PER_USER) {
    return ctx.reply(`Sizda allaqachon ${n} ta faol kuzatuv bor (maksimum ${config.MAX_WATCHES_PER_USER}). Avval keraksizini o'chiring.`);
  }
  drafts.set(ctx.from.id, { userId: user.id, step: 'from' });
  return ctx.reply('📍 <b>Qayerdan</b> ketasiz?', { parse_mode: 'HTML', ...cityKeyboard('f') });
}

async function listWatches(ctx) {
  const user = await User.upsertFromCtx(ctx.from);
  const list = await Watch.listActiveByUser(user.id);
  if (!list.length) {
    return ctx.reply(`Hozircha faol kuzatuvlar yo'q. «${BTN_NEW}» tugmasini bosing.`, mainMenu());
  }
  for (const w of list) {
    const checked = w.lastCheckedAt
      ? `\n🕒 Oxirgi tekshiruv: ${new Date(w.lastCheckedAt).toLocaleTimeString('uz-UZ', { timeZone: config.TZ, hour: '2-digit', minute: '2-digit' })}`
      : '\n🕒 Hali tekshirilmagan';
    // eslint-disable-next-line no-await-in-loop
    await ctx.reply(`#${w.id}\n${watchTitle(w)}${checked}`, {
      parse_mode: 'HTML',
      ...Markup.inlineKeyboard([[
        Markup.button.callback('🔍 Hozir tekshirish', `chk:${w.id}`),
        Markup.button.callback('🗑 O\'chirish', `del:${w.id}`),
      ]]),
    });
  }
  return null;
}

async function stats(ctx) {
  if (config.ADMIN_ID && String(ctx.from.id) !== config.ADMIN_ID) return;
  const [users, watches] = await Promise.all([User.count(), Watch.countActive()]);
  const tailscale = require('../services/tailscale');
  let phone = 'ishlatilmaydi';
  if (tailscale.enabled()) {
    const st = await tailscale.ensureExitNode();
    phone = st.ok ? `✅ ulangan (${st.name})` : `❌ ${st.error}`;
  }
  await ctx.reply(`👥 Foydalanuvchilar: ${users}\n👀 Faol kuzatuvlar: ${watches}\n📱 Uydagi telefon: ${phone}`);
}

// ───────────── Yaratish bosqichlari ─────────────

function getDraft(ctx) {
  return drafts.get(ctx.from.id);
}

async function onFrom(ctx) {
  const dr = getDraft(ctx);
  if (!dr) return ctx.answerCbQuery('Qaytadan boshlang');
  dr.fromCity = config.CITIES[Number(ctx.match[1])];
  dr.step = 'to';
  await ctx.answerCbQuery();
  return safeEdit(ctx, `📍 Qayerdan: <b>${esc(dr.fromCity)}</b>\n\n🏁 <b>Qayerga</b> borasiz?`, cityKeyboard('t', dr.fromCity));
}

async function onTo(ctx) {
  const dr = getDraft(ctx);
  if (!dr || !dr.fromCity) return ctx.answerCbQuery('Qaytadan boshlang');
  dr.toCity = config.CITIES[Number(ctx.match[1])];
  dr.step = 'date';
  await ctx.answerCbQuery();
  return safeEdit(ctx, `🚆 <b>${esc(dr.fromCity)} → ${esc(dr.toCity)}</b>\n\n📅 Qaysi <b>sana</b>?`, dateKeyboard());
}

async function askTrainType(ctx, dr) {
  dr.step = 'type';
  const text = `🚆 <b>${esc(dr.fromCity)} → ${esc(dr.toCity)}</b>, ${human(dr.date)}\n\n🚄 Qaysi <b>poyezd turi</b>?`;
  const kb = optionKeyboard('tt', config.TRAIN_TYPES, '✅ Har qanday poyezd');
  if (ctx.callbackQuery) return safeEdit(ctx, text, kb);
  return ctx.reply(text, { parse_mode: 'HTML', ...kb });
}

function validateDate(d) {
  const today = todayStr();
  if (d < today) return 'Bu sana o\'tib ketgan.';
  if (d > addDays(today, config.MAX_DAYS_AHEAD)) return `Ko'pi bilan ${config.MAX_DAYS_AHEAD} kun oldinga kuzatish mumkin.`;
  return null;
}

async function onDate(ctx) {
  const dr = getDraft(ctx);
  if (!dr || !dr.toCity) return ctx.answerCbQuery('Qaytadan boshlang');
  const err = validateDate(ctx.match[1]);
  if (err) return ctx.answerCbQuery(err, { show_alert: true });
  dr.date = ctx.match[1];
  await ctx.answerCbQuery();
  return askTrainType(ctx, dr);
}

async function onDateManual(ctx) {
  const dr = getDraft(ctx);
  if (!dr || !dr.toCity) return ctx.answerCbQuery('Qaytadan boshlang');
  dr.step = 'date_text';
  await ctx.answerCbQuery();
  return safeEdit(ctx, '✍️ Sanani yozing, masalan: <code>25.01</code> yoki <code>25.01.2027</code>');
}

async function onText(ctx, next) {
  const dr = getDraft(ctx);
  if (!dr || dr.step !== 'date_text') return next();
  const d = parseUserDate(ctx.message.text);
  if (!d) return ctx.reply('Sanani tushunmadim. Masalan: 25.01 yoki 25.01.2027');
  const err = validateDate(d);
  if (err) return ctx.reply(err);
  dr.date = d;
  return askTrainType(ctx, dr);
}

async function onTrainType(ctx) {
  const dr = getDraft(ctx);
  if (!dr || !dr.date) return ctx.answerCbQuery('Qaytadan boshlang');
  dr.trainType = ctx.match[1] === 'A' ? 'ANY' : config.TRAIN_TYPES[Number(ctx.match[1])];
  dr.step = 'class';
  await ctx.answerCbQuery();
  dr.classes = [];
  return safeEdit(ctx, classText(dr), classKeyboard(dr.classes));
}

function classKeyboard(selected) {
  const rows = [];
  for (let i = 0; i < config.CAR_CLASSES.length; i += 2) {
    rows.push(config.CAR_CLASSES.slice(i, i + 2).map((t, j) => Markup.button.callback(
      `${selected.includes(t) ? '✅' : '▫️'} ${t}`,
      `cc:${i + j}`,
    )));
  }
  rows.push([Markup.button.callback('🔄 Har qanday vagon', 'cc:A')]);
  rows.push([Markup.button.callback(selected.length ? `➡️ Davom etish (${selected.length} ta tanlandi)` : '➡️ Davom etish (har qanday)', 'ccdone')]);
  rows.push([Markup.button.callback('❌ Bekor qilish', 'cancel')]);
  return Markup.inlineKeyboard(rows);
}

function classText(dr) {
  return `🚆 <b>${esc(dr.fromCity)} → ${esc(dr.toCity)}</b>, ${human(dr.date)}\n`
    + `🚄 ${dr.trainType === 'ANY' ? 'Har qanday poyezd' : esc(dr.trainType)}\n\n`
    + '💺 Qaysi <b>vagon turlari</b>? Bir nechtasini belgilashingiz mumkin, keyin «Davom etish» ni bosing.';
}

async function onCarClass(ctx) {
  const dr = getDraft(ctx);
  if (!dr || !dr.trainType) return ctx.answerCbQuery('Qaytadan boshlang');
  dr.classes = dr.classes || [];
  if (ctx.match[1] === 'A') {
    dr.classes = [];
  } else {
    const name = config.CAR_CLASSES[Number(ctx.match[1])];
    dr.classes = dr.classes.includes(name) ? dr.classes.filter((x) => x !== name) : [...dr.classes, name];
  }
  await ctx.answerCbQuery();
  return safeEdit(ctx, classText(dr), classKeyboard(dr.classes));
}

function passengerCountKeyboard() {
  const nums = [1, 2, 3, 4, 5, 6].map((n) => Markup.button.callback(String(n), `pc:${n}`));
  return Markup.inlineKeyboard([
    nums.slice(0, 3), nums.slice(3),
    [Markup.button.callback('❌ Bekor qilish', 'cancel')],
  ]);
}
const COUNT_TEXT = '🎫 Nechta <b>chipta</b> kerak? (bir vagon turida shuncha bo\'sh joy bo\'lsa xabar beraman)';

async function onClassesDone(ctx) {
  const dr = getDraft(ctx);
  if (!dr || !dr.trainType) return ctx.answerCbQuery('Qaytadan boshlang');
  dr.carClass = dr.classes && dr.classes.length ? dr.classes.join(',') : 'ANY';
  await ctx.answerCbQuery();
  const acc = process.env.AUTOBUY_ENABLED === '1' ? await Account.get(dr.userId) : null;
  if (Account.ready(acc)) {
    dr.step = 'autobuy';
    dr.savedPassengers = acc.passengers;
    return safeEdit(ctx, '🤖 Mos joy chiqqanda <b>avtomatik sotib olaymi?</b>\n\nBot bron qiladi, kartangiz bilan to\'lovni boshlaydi va SMS-kodni sizdan so\'raydi.', Markup.inlineKeyboard([
      [Markup.button.callback('✅ Ha, avtomatik sotib ol', 'ab:1')],
      [Markup.button.callback('🔔 Yo\'q, faqat xabar ber', 'ab:0')],
      [Markup.button.callback('❌ Bekor qilish', 'cancel')],
    ]));
  }
  dr.step = 'passengers';
  return safeEdit(ctx, COUNT_TEXT, passengerCountKeyboard());
}

function buyForKeyboard(dr) {
  const rows = dr.savedPassengers.slice(0, 20).map((p, i) => [Markup.button.callback(
    `${dr.buyFor.includes(p.fio) ? '✅' : '▫️'} ${p.fio}`.slice(0, 60),
    `bf:${i}`,
  )]);
  rows.push([Markup.button.callback(dr.buyFor.length ? `➡️ Davom etish (${dr.buyFor.length} ta yo'lovchi)` : '➡️ Davom etish', 'bfdone')]);
  rows.push([Markup.button.callback('❌ Bekor qilish', 'cancel')]);
  return Markup.inlineKeyboard(rows);
}
const BUYFOR_TEXT = '👥 Kimlarga chipta olinsin? Saytdagi saqlangan yo\'lovchilardan belgilang (1–4 ta). Belgilanganlar soni = chiptalar soni.';

async function onAutoBuyChoice(ctx) {
  const dr = getDraft(ctx);
  if (!dr || !dr.carClass) return ctx.answerCbQuery('Qaytadan boshlang');
  await ctx.answerCbQuery();
  if (ctx.match[1] === '0') {
    dr.autoBuy = false;
    dr.step = 'passengers';
    return safeEdit(ctx, COUNT_TEXT, passengerCountKeyboard());
  }
  dr.autoBuy = true;
  dr.buyFor = [];
  dr.step = 'buyfor';
  return safeEdit(ctx, BUYFOR_TEXT, buyForKeyboard(dr));
}

async function onBuyForToggle(ctx) {
  const dr = getDraft(ctx);
  if (!dr || !dr.autoBuy) return ctx.answerCbQuery('Qaytadan boshlang');
  const p = dr.savedPassengers[Number(ctx.match[1])];
  if (!p) return ctx.answerCbQuery();
  if (dr.buyFor.includes(p.fio)) dr.buyFor = dr.buyFor.filter((x) => x !== p.fio);
  else if (dr.buyFor.length >= 4) return ctx.answerCbQuery('Bitta buyurtmada ko\'pi bilan 4 ta chipta', { show_alert: true });
  else dr.buyFor.push(p.fio);
  await ctx.answerCbQuery();
  return safeEdit(ctx, BUYFOR_TEXT, buyForKeyboard(dr));
}

async function onBuyForDone(ctx) {
  const dr = getDraft(ctx);
  if (!dr || !dr.autoBuy) return ctx.answerCbQuery('Qaytadan boshlang');
  if (!dr.buyFor.length) return ctx.answerCbQuery('Kamida bitta yo\'lovchini belgilang', { show_alert: true });
  dr.passengers = dr.buyFor.length;
  dr.step = 'confirm';
  await ctx.answerCbQuery();
  return safeEdit(ctx, `Tekshiring:\n\n${watchTitle(dr)}\n🤖 <b>Avtomatik sotib olish</b>: ${dr.buyFor.map(esc).join(', ')}\n\nKuzatuvni boshlaymizmi?`, Markup.inlineKeyboard([
    [Markup.button.callback('✅ Ha, kuzatishni boshlash', 'ok')],
    [Markup.button.callback('❌ Bekor qilish', 'cancel')],
  ]));
}

async function onPassengers(ctx) {
  const dr = getDraft(ctx);
  if (!dr || !dr.carClass) return ctx.answerCbQuery('Qaytadan boshlang');
  dr.passengers = Number(ctx.match[1]);
  dr.step = 'confirm';
  await ctx.answerCbQuery();
  return safeEdit(ctx, `Tekshiring:\n\n${watchTitle(dr)}\n\nKuzatuvni boshlaymizmi?`, Markup.inlineKeyboard([
    [Markup.button.callback('✅ Ha, kuzatishni boshlash', 'ok')],
    [Markup.button.callback('❌ Bekor qilish', 'cancel')],
  ]));
}

async function onConfirm(ctx) {
  const dr = getDraft(ctx);
  if (!dr || !dr.passengers) return ctx.answerCbQuery('Qaytadan boshlang');
  drafts.delete(ctx.from.id);
  await ctx.answerCbQuery('Saqlandi');

  const n = await Watch.countActiveByUser(dr.userId);
  if (n >= config.MAX_WATCHES_PER_USER) return safeEdit(ctx, 'Kuzatuvlar soni limitga yetdi.');

  const watch = await Watch.create({
    userId: dr.userId,
    fromCity: dr.fromCity,
    toCity: dr.toCity,
    date: dr.date,
    trainType: dr.trainType,
    carClass: dr.carClass,
    passengers: dr.passengers,
    autoBuy: !!dr.autoBuy,
    buyFor: dr.autoBuy ? dr.buyFor : undefined,
  });
  await safeEdit(ctx, `✅ Kuzatuv #${watch.id} saqlandi!\n\n${watchTitle(watch)}\n\n⏳ Hozirgi holatni tekshiryapman…`);

  // Darhol bir marta tekshirib, hozirgi holatni aytamiz
  const res = await searchTrains(watch.fromCity, watch.toCity, watch.date, { priority: true });
  if (!res.ok) {
    return ctx.reply(`Hozir saytdan javob olinmadi, lekin kuzatuv ishlayapti — har ${config.CHECK_INTERVAL_MIN} daqiqada qayta urinaman.`, mainMenu());
  }
  const matched = matchTrains(watch, res.trains);
  await Watch.update(watch.id, { lastCheckedAt: new Date(), lastSignature: signature(matched) });
  if (matched.length) {
    await ctx.reply(
      `✅ Hozirning o'zida mos bo'sh joylar bor:\n\n${trainsBlock(matched)}\n\n${watch.autoBuy ? '🤖 Avtomatik sotib olishni boshlayapman…' : 'Kuzatishda davom etaman — yangi joylar paydo bo\'lsa yana xabar beraman.'}`,
      { parse_mode: 'HTML', ...buyKeyboard() },
    );
    if (watch.autoBuy) {
      const full = await require('../database/connection').watch.findUnique({ where: { id: watch.id }, include: { user: true } });
      require('../services/autoBuy').maybeBuy(ctx.telegram ? { telegram: ctx.telegram } : null, full, matched)
        .catch((e) => console.error('[autobuy]', e));
    }
    return null;
  }
  const total = res.trains.length;
  return ctx.reply(
    `Hozircha mos bo'sh joy yo'q${total ? ` (shu kuni ${total} ta poyezd bor, joylar tugagan)` : ''}.\n\n👀 Kuzatyapman — joy paydo bo'lishi bilan xabar beraman!`,
    mainMenu(),
  );
}

async function onCancel(ctx) {
  drafts.delete(ctx.from.id);
  await ctx.answerCbQuery('Bekor qilindi');
  return safeEdit(ctx, 'Bekor qilindi.');
}

// ───────────── Ro'yxatdagi tugmalar ─────────────

async function onDelete(ctx) {
  const user = await User.upsertFromCtx(ctx.from);
  const w = await Watch.findOwned(Number(ctx.match[1]), user.id);
  if (!w || !w.active) return ctx.answerCbQuery('Topilmadi');
  await Watch.deactivate(w.id);
  await ctx.answerCbQuery('O\'chirildi');
  return safeEdit(ctx, `🗑 Kuzatuv #${w.id} o'chirildi.\n${watchTitle(w)}`);
}

async function onCheckNow(ctx) {
  const user = await User.upsertFromCtx(ctx.from);
  const w = await Watch.findOwned(Number(ctx.match[1]), user.id);
  if (!w || !w.active) return ctx.answerCbQuery('Topilmadi');
  await ctx.answerCbQuery('Tekshiryapman…');
  const wait = await ctx.reply('⏳ Saytni tekshiryapman, biroz kuting…');
  const res = await searchTrains(w.fromCity, w.toCity, w.date, { priority: true });
  await ctx.telegram.deleteMessage(ctx.chat.id, wait.message_id).catch(() => {});
  if (!res.ok) return ctx.reply(res.offline ? 'Hozir tekshirib bo\'lmadi: bot ulanadigan uydagi telefon oflayn. Ulanishi bilan kuzatuv davom etadi.' : 'Sayt hozir javob bermadi. Birozdan keyin qayta urinib ko\'ring.');
  const matched = matchTrains(w, res.trains);
  await Watch.update(w.id, { lastCheckedAt: new Date(), lastSignature: signature(matched) });
  if (matched.length) {
    return ctx.reply(`✅ Bo'sh joylar bor:\n\n${watchTitle(w)}\n\n${trainsBlock(matched)}`, { parse_mode: 'HTML', ...buyKeyboard() });
  }
  return ctx.reply(`❌ Hozircha mos bo'sh joy yo'q.\n\n${watchTitle(w)}\n\nShu kuni topilgan poyezdlar: ${res.trains.length} ta. Kuzatishda davom etyapman.`, { parse_mode: 'HTML' });
}

module.exports = {
  BTN_NEW, BTN_LIST, BTN_HELP,
  start, help, newWatch, listWatches, stats,
  onFrom, onTo, onDate, onDateManual, onText, onTrainType, onCarClass, onClassesDone, onPassengers, onConfirm, onCancel,
  onAutoBuyChoice, onBuyForToggle, onBuyForDone, BTN_AUTO,
  onDelete, onCheckNow,
};
