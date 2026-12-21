/**
 * eticket.uzrailpass.uz saytida oddiy foydalanuvchi kabi qidiruv qiladi
 * (shahar tanlash → sana tanlash → "Izlash") va natijalar sahifasidagi
 * poyezdlar ro'yxatini o'qiydi. Sayt o'zi ishlatadigan himoya (XSRF, reCAPTCHA)
 * haqiqiy brauzer ichida o'z-o'zidan ishlaydi.
 */
const { chromium } = require('playwright');
const config = require('../config/default');
const { MONTHS_UZ, parts } = require('../utils/date');
const tailscale = require('./tailscale');

let context = null; // doimiy brauzer profili (sayt fayllari keshda saqlanadi → trafik kam)

function proxyOption() {
  if (!config.PROXY_URL) return undefined;
  const u = new URL(config.PROXY_URL);
  return {
    server: `${u.protocol}//${u.hostname}:${u.port}`,
    username: u.username ? decodeURIComponent(u.username) : undefined,
    password: u.password ? decodeURIComponent(u.password) : undefined,
  };
}

let launching = null;
let recycling = null; // brauzer xotirani bo'shatish uchun yopilayotgan payt
let contextStartedAt = 0;
async function getContext() {
  if (recycling) await recycling;
  if (context) return context;
  if (launching) return launching;
  launching = launchContext().finally(() => { launching = null; });
  return launching;
}

async function launchContext() {
  context = await chromium.launchPersistentContext('/tmp/pw-profile', {
    headless: true,
    executablePath: process.env.CHROME_PATH || undefined,
    proxy: proxyOption(),
    locale: 'uz-UZ',
    timezoneId: config.TZ,
    viewport: { width: 1366, height: 900 },
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    args: [
      '--no-sandbox', '--disable-dev-shm-usage', '--disable-blink-features=AutomationControlled',
      '--disable-gpu', '--no-zygote', '--disable-extensions', '--js-flags=--max-old-space-size=160',
      '--renderer-process-limit=2', '--disable-site-isolation-trials', '--disable-features=site-per-process,Translate,BackForwardCache',
      '--disable-background-networking', '--disable-component-update', '--mute-audio',
    ],
  });
  contextStartedAt = Date.now();
  const ctx = context;
  ctx.on('close', () => { if (context === ctx) context = null; });
  await context.addInitScript(() => {
    try { localStorage.setItem('cookie_consent_accepted', 'true'); } catch (e) { /* */ }
  });
  // Xotira va trafikni tejash: rasm, shrift, video va reklama/analitika yuklanmaydi
  await context.route('**/*', (route) => {
    const req = route.request();
    const type = req.resourceType();
    // reCAPTCHA (google.com/recaptcha, gstatic) to'liq ishlashi uchun uning fayllari bloklanmaydi
    if (/recaptcha|gstatic\.com/.test(req.url())) return route.continue();
    if (['image', 'font', 'media'].includes(type)) return route.abort();
    if (/google-analytics|googletagmanager|facebook|doubleclick|stripe|gsi\/client/.test(req.url())) return route.abort();
    return route.continue();
  });
  return context;
}

const norm = (s) => String(s || '')
  .toLowerCase()
  .replace(/[‘’ʻʼ`´]/g, "'")
  .replace(/\s+/g, ' ')
  .trim();

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function clickCity(page, city) {
  // Bosh sahifadagi tezkor shahar tugmalari ("Toshkent", "Samarqand", ...)
  const ok = await page.evaluate((target) => {
    const n = (s) => String(s || '').toLowerCase().replace(/[‘’ʻʼ`´]/g, "'").replace(/\s+/g, ' ').trim();
    const btns = [...document.querySelectorAll('button')]
      .filter((b) => b.offsetParent !== null && n(b.innerText) === n(target));
    if (!btns.length) return false;
    btns[btns.length - 1].click();
    return true;
  }, city);
  if (!ok) throw new Error(`Saytda "${city}" shahar tugmasi topilmadi`);
  await sleep(250);
}

async function pickDate(page, dateStr) {
  const { y, m, d } = parts(dateStr);
  const borish = page.getByRole('button', { name: /Borish/i }).first();
  await borish.click();
  await page.getByText(/sanani tanlang/i).last().waitFor({ state: 'visible', timeout: 10_000 });
  await sleep(400);

  // Kerakli oyga o'tish
  for (let i = 0; i < 14; i += 1) {
    const state = await page.evaluate((months) => {
      const re = new RegExp(`^(${months.join('|')})\\s+(\\d{4})$`, 'i');
      const el = [...document.querySelectorAll('body *')]
        .find((e) => e.children.length === 0 && e.offsetParent !== null && re.test(e.textContent.trim()));
      if (!el) return null;
      const mt = el.textContent.trim().match(re);
      const mIdx = months.findIndex((x) => x.toLowerCase() === mt[1].toLowerCase());
      return { month: mIdx + 1, year: Number(mt[2]) };
    }, MONTHS_UZ);
    if (!state) throw new Error('Kalendar oyi o\'qilmadi');
    const diff = (y - state.year) * 12 + (m - state.month);
    if (diff === 0) break;
    const moved = await page.evaluate((forward) => {
      const months = /^(yanvar|fevral|mart|aprel|may|iyun|iyul|avgust|sentabr|oktabr|noyabr|dekabr)\s+\d{4}$/i;
      const header = [...document.querySelectorAll('body *')]
        .find((e) => e.children.length === 0 && e.offsetParent !== null && months.test(e.textContent.trim()));
      let box = header;
      for (let k = 0; k < 5 && box; k += 1) {
        const btns = [...box.querySelectorAll('button')].filter((b) => b.offsetParent !== null && !b.innerText.trim());
        if (btns.length >= 2) {
          (forward ? btns[btns.length - 1] : btns[0]).click();
          return true;
        }
        box = box.parentElement;
      }
      return false;
    }, diff > 0);
    if (!moved) throw new Error('Kalendarda oy almashtirish tugmasi topilmadi');
    await sleep(400);
  }

  // Kunni bosish
  const clicked = await page.evaluate((day) => {
    const months = /^(yanvar|fevral|mart|aprel|may|iyun|iyul|avgust|sentabr|oktabr|noyabr|dekabr)\s+\d{4}$/i;
    const header = [...document.querySelectorAll('body *')]
      .find((e) => e.children.length === 0 && e.offsetParent !== null && months.test(e.textContent.trim()));
    let root = header;
    const numLeaves = (el) => [...el.querySelectorAll('*')]
      .filter((e) => e.children.length === 0 && /^\d{1,2}$/.test(e.textContent.trim())).length;
    while (root && numLeaves(root) < 28) root = root.parentElement;
    if (!root) return 'no-root';
    const cells = [...root.querySelectorAll('*')]
      .filter((e) => e.children.length === 0 && e.offsetParent !== null && e.textContent.trim() === String(day))
      // qo'shni oylarning kunlarini (ngb "outside") hisobga olmaymiz
      .filter((e) => !/outside/i.test(`${e.className} ${e.parentElement ? e.parentElement.className : ''}`));
    if (!cells.length) return 'no-cell';
    const cell = cells[0];
    const cls = `${cell.className} ${cell.parentElement ? cell.parentElement.className : ''}`;
    if (/disabled|inactive|past/i.test(cls) || cell.closest('[disabled]')) return 'disabled';
    (cell.closest('button,td,[role="gridcell"]') || cell).click();
    return 'ok';
  }, d);
  if (clicked === 'disabled') throw new Error('Bu sana saytda hali ochilmagan yoki o\'tib ketgan');
  if (clicked !== 'ok') throw new Error(`Kalendarda kun tanlanmadi (${clicked})`);
  await sleep(600);
}

async function readTrains(page) {
  return page.evaluate(() => {
    const lines = (el) => (el ? el.innerText.split('\n').map((s) => s.trim()).filter(Boolean) : []);
    const box = document.querySelector('.trains__direction--forward') || document;
    return [...box.querySelectorAll('li.direction__item')].map((li) => {
      const first = lines(li.querySelector('.info__part--first'));
      const second = lines(li.querySelector('.info__part--second'));
      const infoItems = [...li.querySelectorAll(':scope > .info__item')]
        .filter((e) => !/tanlash/i.test(e.innerText));
      const info = lines(infoItems[0]);
      const third = lines(li.querySelector('.info__part--third'));
      const soldOut = li.classList.contains('direction__item--disabled') || !!li.querySelector('.train-sold');
      // "Faqat kassada sotiladi" — internetdan sotib bo'lmaydi
      const kassaOnly = !!li.querySelector('.train-old') || /kassada sotiladi/i.test(li.innerText);

      const classes = [];
      let cur = null;
      for (const l of third.filter((x) => !/kassada/i.test(x))) {
        if (/so.?m/i.test(l) || /^\d[\d\s]*\d\s*(so|сум|sum)/i.test(l)) {
          if (cur) cur.price = Number(l.replace(/[^\d]/g, '')) || null;
        } else if (/^\d+$/.test(l)) {
          if (cur) cur.seats = Number(l);
        } else {
          cur = { name: l, seats: 0, price: null };
          classes.push(cur);
        }
      }
      return {
        depTime: first[0] || '',
        duration: second.length >= 3 ? second[0] : '',
        arrTime: second.length >= 3 ? second[1] : (second[0] || ''),
        brand: info[0] || '',
        number: info[1] || '',
        route: info[2] || '',
        soldOut: soldOut || kassaOnly,
        kassaOnly,
        classes: soldOut || kassaOnly ? [] : classes.filter((c) => c.seats > 0),
      };
    });
  });
}

async function routeLabels(page) {
  return page.evaluate(() => {
    const get = (re) => {
      const b = [...document.querySelectorAll('button')].find((x) => re.test(x.innerText.trim()) && x.offsetParent !== null);
      return b ? b.innerText.replace(re, '').replace(/\s+/g, ' ').trim() : '';
    };
    return { from: get(/^Qayerdan/i), to: get(/^Qayerga/i) };
  });
}

/** Ochiq sahifada (bosh sahifa) qidiruv qiladi va natijalar sahifasida to'xtaydi */
async function searchOnPage(page, from, to, dateStr) {
  await page.goto(config.SITE_URL, { waitUntil: 'domcontentloaded', timeout: 45_000 });
  await page.getByRole('button', { name: /^Izlash$/i }).first().waitFor({ state: 'visible', timeout: 30_000 });
  await sleep(500);

  // Sayt shahar tugmalarini navbat bilan "Qayerdan" va "Qayerga" ga qo'yadi
  await clickCity(page, from);
  await clickCity(page, to);
  let lab = await routeLabels(page);
  if (norm(lab.from) === norm(to) && norm(lab.to) === norm(from)) {
    await page.getByRole('button', { name: /Swap departure/i }).first().click().catch(() => {});
    await sleep(400);
    lab = await routeLabels(page);
  }
  if (lab.from && lab.to && (norm(lab.from) !== norm(from) || norm(lab.to) !== norm(to))) {
    throw new Error(`Yo'nalish noto'g'ri tanlandi: ${lab.from} → ${lab.to}`);
  }
  await pickDate(page, dateStr);

  const respPromise = page.waitForResponse(
    (r) => /handbook\/trains\/list/.test(r.url()) && r.request().method() === 'POST',
    { timeout: 40_000 },
  );
  respPromise.catch(() => {});
  await page.getByRole('button', { name: /^Izlash$/i }).first().click();
  const resp = await respPromise;
  if (resp.status() >= 400) throw new Error(`Sayt javobi: HTTP ${resp.status()}`);

  await Promise.race([
    page.locator('li.direction__item').first().waitFor({ state: 'attached', timeout: 15_000 }),
    page.getByText(/topilmadi|mavjud emas|poyezdlar yo.q/i).first().waitFor({ timeout: 15_000 }),
  ]).catch(() => {});
  await sleep(600);
  return readTrains(page);
}

/**
 * Natijalar sahifasi ochiq va yo'nalish bir xil bo'lsa — saytni qayta ochmasdan,
 * sahifadagi sana tugmasini ("Chor 23 dek") bosib, faqat yangi ro'yxatni olamiz.
 */
async function switchDateOnResults(page, dateStr) {
  if (!/trains-page/.test(page.url())) return null;
  const { d } = parts(dateStr);
  const idx = await page.evaluate((day) => {
    const tabs = [...document.querySelectorAll('li')]
      .filter((l) => l.offsetParent !== null && /^[A-Za-zʻ'‘’]+\s+\d{1,2}\s+[a-zʻ'‘’]+$/i.test(l.innerText.trim()));
    const i = tabs.findIndex((l) => Number((l.innerText.match(/\d{1,2}/) || [])[0]) === day);
    if (i < 0) return -1;
    tabs.forEach((t, k) => t.setAttribute('data-pw-tab', String(k)));
    return i;
  }, d);
  if (idx < 0) return null;
  const respPromise = page.waitForResponse(
    (r) => /handbook\/trains\/list/.test(r.url()) && r.request().method() === 'POST',
    { timeout: 30_000 },
  );
  respPromise.catch(() => {});
  await page.locator(`li[data-pw-tab="${idx}"]`).click();
  const resp = await respPromise;
  if (resp.status() >= 400) throw new Error(`Sayt javobi: HTTP ${resp.status()}`);
  await Promise.race([
    page.locator('li.direction__item').first().waitFor({ state: 'attached', timeout: 10_000 }),
    page.getByText(/topilmadi|mavjud emas|poyezdlar yo.q/i).first().waitFor({ timeout: 10_000 }),
  ]).catch(() => {});
  await sleep(600);
  return readTrains(page);
}

async function newPage() {
  const tsState = await tailscale.ensureExitNode();
  if (!tsState.ok) {
    const e = new Error(tsState.error);
    e.offline = true;
    throw e;
  }
  const ctx = await getContext();
  const page = await ctx.newPage();
  page.setDefaultTimeout(20_000);
  return page;
}

// Iliq sahifalar: har biri oxirgi yo'nalishni eslaydi (sana almashtirish tez)
const CONCURRENCY = Math.max(1, Number(process.env.SEARCH_CONCURRENCY) || 1);
const slots = Array.from({ length: CONCURRENCY }, () => ({ page: null, route: null, busy: false }));

function pickSlot(route) {
  const free = slots.filter((x) => !x.busy);
  return free.find((x) => x.route === route && x.page && !x.page.isClosed()) || free[0];
}

async function doSearch(slot, from, to, dateStr) {
  const route = `${from}|${to}`;
  try {
    if (!slot.page || slot.page.isClosed()) {
      slot.page = await newPage();
      slot.route = null;
    }
  } catch (e) {
    return { ok: false, offline: !!e.offline, error: e.message };
  }
  const page = slot.page;
  try {
    let trains = null;
    if (slot.route === route) trains = await switchDateOnResults(page, dateStr).catch(() => null);
    if (!trains) {
      slot.route = null;
      trains = await searchOnPage(page, from, to, dateStr);
      slot.route = route;
    }
    return { ok: true, trains };
  } catch (err) {
    slot.route = null;
    if (/ERR_SOCKS|ERR_PROXY|ERR_TUNNEL|ERR_CONNECTION_RESET|ERR_TIMED_OUT|ERR_NAME_NOT_RESOLVED/.test(err.message)) {
      tailscale.reselect().catch(() => {});
      await page.close().catch(() => {});
      slot.page = null;
      return { ok: false, offline: true, error: 'telefon orqali internetga ulanib bo\'lmadi' };
    }
    let screenshot = null;
    try { screenshot = await page.screenshot({ type: 'jpeg', quality: 60 }); } catch (e) { /* */ }
    await page.close().catch(() => {});
    slot.page = null;
    return { ok: false, error: err.message.split('\n')[0], screenshot };
  }
}

// Ustuvorlikli navbat: foydalanuvchi so'rovi (priority) oldinga o'tadi
const tasks = [];
let pending = 0;
let idleTimer = null;
let holds = 0; // ochiq turgan bron sahifalari (SMS kutilmoqda) — brauzerni yopmaslik uchun
let exclusive = Promise.resolve(); // bron/kirish kabi uzun ishlar uchun alohida navbat

function scheduleIdle() {
  if (idleTimer) { clearTimeout(idleTimer); idleTimer = null; }
  if (pending === 0 && holds === 0 && !tasks.length) {
    idleTimer = setTimeout(() => {
      if (pending === 0 && holds === 0 && !tasks.length) close();
    }, 10 * 60_000);
  }
}

/**
 * Server xotirasi (konteyner bo'yicha, MB). Chrome jarayonlari ham shunga kiradi.
 * Fayl keshi (inactive_file) hisobga olinmaydi, chunki u kerak bo'lsa o'zi bo'shaydi.
 */
const fs = require('fs');
function containerMemMB() {
  const read = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch (e) { return null; } };
  let used = read('/sys/fs/cgroup/memory.current');
  let stat = read('/sys/fs/cgroup/memory.stat');
  if (used == null) {
    used = read('/sys/fs/cgroup/memory/memory.usage_in_bytes');
    stat = read('/sys/fs/cgroup/memory/memory.stat');
  }
  if (used == null) return null;
  const m = stat && stat.match(/^(?:total_)?inactive_file (\d+)/m);
  return Math.round((Number(used) - (m ? Number(m[1]) : 0)) / 1048576);
}

// Uzoq ishlagan Chrome xotirani asta-sekin to'ldirib boradi va 512 MB serverni
// to'xtatib qo'yadi (OOM). Shuning uchun qidiruvlar oralig'ida, hech qanday bron yoki
// SMS kutish bo'lmaganda, brauzerni vaqti-vaqti bilan yopib, toza holda qayta ochamiz.
const RECYCLE_MB = Number(process.env.BROWSER_RECYCLE_MB) || 390;
const RECYCLE_MIN = Number(process.env.BROWSER_RECYCLE_MIN) || 30;
function maybeRecycle() {
  if (!context || recycling || launching) return;
  if (pending > 0 || holds > 0 || tasks.length || exclusiveActive) return;
  const mem = containerMemMB();
  const ageMin = (Date.now() - contextStartedAt) / 60_000;
  const tooBig = mem != null && mem >= RECYCLE_MB;
  if (!tooBig && ageMin < RECYCLE_MIN) return;
  console.log(`[mem] brauzer qayta ochiladi: ${mem == null ? '?' : mem} MB, ${Math.round(ageMin)} daqiqa ishladi`);
  recycling = close()
    .catch(() => {})
    .then(() => { if (global.gc) global.gc(); })
    .finally(() => { recycling = null; });
}

let exclusiveActive = false;
function pump() {
  while (tasks.length && !exclusiveActive) {
    const t = tasks[0];
    const slot = pickSlot(t.route);
    if (!slot) return;
    tasks.shift();
    slot.busy = true;
    pending += 1;
    if (idleTimer) { clearTimeout(idleTimer); idleTimer = null; }
    doSearch(slot, t.from, t.to, t.date)
      .then(t.resolve, (e) => t.resolve({ ok: false, error: e.message }))
      .finally(() => {
        slot.busy = false;
        pending -= 1;
        pump();
        scheduleIdle();
        maybeRecycle();
      });
  }
}

function searchTrains(from, to, dateStr, opts = {}) {
  return new Promise((resolve) => {
    const t = { from, to, date: dateStr, route: `${from}|${to}`, resolve };
    if (opts.priority) tasks.unshift(t); else tasks.push(t);
    pump();
  });
}

/** Bron/kirish kabi brauzer bilan ishlaydigan uzun vazifalar (qidiruvlar bilan parallel) */
async function waitSearchesIdle(maxMs = 120_000) {
  const until = Date.now() + maxMs;
  while (slots.some((x) => x.busy) && Date.now() < until) await sleep(500);
}

/**
 * Bron/kirish kabi uzun vazifalar. Server xotirasi kichik (512 MB), shuning uchun
 * bu vaqtda qidiruvlar to'xtatiladi, iliq sahifalar yopiladi va brauzer toza holda ishga tushadi.
 */
function runExclusive(fn, opts = {}) {
  pending += 1;
  if (idleTimer) { clearTimeout(idleTimer); idleTimer = null; }
  const run = exclusive.then(async () => {
    exclusiveActive = true;
    await waitSearchesIdle();
    for (const x of slots) {
      if (x.page) await x.page.close().catch(() => {});
      x.page = null;
      x.route = null;
    }
    // SMS kutilayotgan bron bo'lmasa — brauzerni qayta ishga tushirib, xotirani bo'shatamiz
    if (holds === 0 && !opts.light) await close();
    if (global.gc) global.gc();
    return fn();
  });
  exclusive = run.catch(() => {}).then(() => {
    exclusiveActive = false;
    pending -= 1;
    pump();
    scheduleIdle();
  });
  return run;
}

function hold() { holds += 1; }
function release() { holds = Math.max(0, holds - 1); scheduleIdle(); }

async function close() {
  for (const x of slots) {
    if (x.page) await x.page.close().catch(() => {});
    x.page = null;
    x.route = null;
  }
  const c = context;
  context = null;
  if (c) await c.close().catch(() => {});
}

module.exports = {
  searchTrains, close, norm, sleep, newPage, searchOnPage, runExclusive, hold, release,
  containerMemMB,
};
