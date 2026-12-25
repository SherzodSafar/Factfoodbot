const { Markup } = require('telegraf');
const config = require('../config/default');
const Watch = require('../models/Watch');
const { searchTrains } = require('./railwayScraper');
const { matchTrains, signature, newItems } = require('./matcher');
const { watchTitle, trainsBlock } = require('../utils/format');
const { todayStr } = require('../utils/date');
const { sendPhoneAlert } = require('./phoneAlert');

let running = false;
let failStreak = 0;
let lastAdminAlert = 0;

const BUY_URL = 'https://eticket.uzrailpass.uz/uz/home';
const buyKeyboard = () => Markup.inlineKeyboard([[Markup.button.url('🎫 Chipta sotib olish', BUY_URL)]]);

const prisma = require('../database/connection');

// ADMIN_ID berilmagan bo'lsa — botdan birinchi foydalangan odam admin hisoblanadi
async function adminChatId() {
  if (config.ADMIN_ID) return config.ADMIN_ID;
  const owners = (process.env.OWNER_IDS || '').split(',').map((x) => x.trim()).filter(Boolean);
  if (owners.length) return owners[0];
  const first = await prisma.user.findFirst({ orderBy: { id: 'asc' } }).catch(() => null);
  return first ? String(first.telegramId) : null;
}

async function sendAdmin(bot, text, screenshot) {
  const id = await adminChatId();
  if (!id) return;
  try {
    if (screenshot) await bot.telegram.sendPhoto(id, { source: screenshot }, { caption: text.slice(0, 1000) });
    else await bot.telegram.sendMessage(id, text);
  } catch (e) { /* */ }
}

async function notifyAdmin(bot, text, screenshot) {
  if (Date.now() - lastAdminAlert < 30 * 60_000) return; // 30 daqiqada ko'pi bilan 1 marta
  lastAdminAlert = Date.now();
  await sendAdmin(bot, text, screenshot);
}

// Telefon (proksi) holati o'zgarganda adminga xabar
let phoneOffline = false;
async function phoneState(bot, offline, error) {
  if (offline && !phoneOffline) {
    phoneOffline = true;
    await sendAdmin(bot, `📵 Uydagi telefon orqali saytga ulanib bo'lmayapti — kuzatuv vaqtincha to'xtadi.\nSabab: ${error}\n\nTekshiring: telefon uyda Wi-Fi'ga ulanganmi (mobil internetda sekin/uzilib qoladi), Tailscale ilovasi ochiqmi va «Run as exit node» yoqilganmi. Aloqa tiklanishi bilan kuzatuv o'zi davom etadi va sizga xabar beraman.`);
  } else if (!offline && phoneOffline) {
    phoneOffline = false;
    await sendAdmin(bot, '✅ Telefon bilan aloqa tiklandi — kuzatuv davom etmoqda.');
  }
}

async function sendFound(bot, watch, matched, fresh) {
  const header = fresh
    ? '🎉 <b>Chipta paydo bo\'ldi!</b>'
    : '✅ <b>Hozir bo\'sh joylar bor:</b>';
  const text = `${header}\n\n${watchTitle(watch)}\n\n${trainsBlock(matched)}\n\n⚡️ Tezroq oling — joylar tez tugaydi.`;
  try {
    await bot.telegram.sendMessage(String(watch.user.telegramId), text, { parse_mode: 'HTML', ...buyKeyboard() });
    if (fresh) sendPhoneAlert(watch, text).catch(() => {});
    return true;
  } catch (e) {
    // Foydalanuvchi botni bloklagan bo'lsa — kuzatuvni to'xtatamiz
    if (e && e.response && e.response.error_code === 403) await Watch.deactivate(watch.id).catch(() => {});
    return false;
  }
}

/** Bitta yo'nalish+sana bo'yicha barcha kuzatuvlarni tekshiradi */
async function checkGroup(bot, watches) {
  const { fromCity, toCity, date } = watches[0];
  const res = await searchTrains(fromCity, toCity, date);
  await phoneState(bot, !!res.offline, res.error);
  if (res.offline) return;
  if (!res.ok) {
    failStreak += 1;
    console.error(`[monitor] ${fromCity}→${toCity} ${date}: ${res.error}`);
    if (failStreak >= 3) {
      await notifyAdmin(bot, `⚠️ Saytdan ma'lumot olinmayapti (${failStreak} marta ketma-ket).\n${fromCity}→${toCity} ${date}\nXato: ${res.error}`, res.screenshot);
    }
    return;
  }
  failStreak = 0;

  for (const w of watches) {
    const matched = matchTrains(w, res.trains);
    const sig = signature(matched);
    const added = newItems(w.lastSignature, sig);
    const data = { lastCheckedAt: new Date(), lastSignature: sig };
    if (added.length) {
      const sent = await sendFound(bot, w, matched, true);
      if (sent) data.lastNotifiedAt = new Date();
    }
    if (w.autoBuy && matched.length) {
      // eslint-disable-next-line global-require
      require('./autoBuy').maybeBuy(bot, w, matched).catch((e) => console.error('[autobuy]', e));
    }
    await Watch.update(w.id, data).catch(() => {});
  }
}

async function runCycle(bot) {
  if (running) return;
  running = true;
  try {
    await Watch.expireBefore(todayStr());
    const owners = (process.env.OWNER_IDS || '').split(',').map((x) => x.trim()).filter(Boolean);
    const all = (await Watch.listAllActive())
      .filter((w) => !owners.length || owners.includes(String(w.user.telegramId)));
    const groups = new Map();
    for (const w of all) {
      const key = `${w.fromCity}|${w.toCity}|${w.date}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(w);
    }
    // Bir yo'nalishdagi sanalar ketma-ket (sana almashtirish tez), guruhlar parallel
    const ordered = [...groups.values()].sort((x, y) => `${x[0].fromCity}|${x[0].toCity}|${x[0].date}`.localeCompare(`${y[0].fromCity}|${y[0].toCity}|${y[0].date}`));
    const t0 = Date.now();
    await Promise.all(ordered.map((list) => checkGroup(bot, list).catch((e) => console.error('[monitor] group error', e))));
    if (ordered.length) console.log(`[monitor] ${ordered.length} ta yo'nalish/sana ${Math.round((Date.now() - t0) / 1000)}s da tekshirildi`);
  } catch (e) {
    console.error('[monitor] cycle error', e);
  } finally {
    running = false;
  }
}

function start(bot) {
  const ms = config.CHECK_INTERVAL_MIN * 60_000;
  setTimeout(() => runCycle(bot), 20_000);
  setInterval(() => runCycle(bot), ms);
  console.log(`[monitor] har ${config.CHECK_INTERVAL_MIN} daqiqada tekshiradi`);
}

module.exports = { start, runCycle, sendFound, buyKeyboard, sendAdmin };
