/**
 * eticket.uzrailpass.uz da foydalanuvchi hisobidan bron qilish va to'lov qilish.
 * Qadamlar (saytda qo'lda sinab ko'rilgan tartib):
 *  kirish → qidiruv → "Poyezdni tanlash" → vagon turi → vagon → joy(lar) → "Davom etish"
 *  → saqlangan yo'lovchilar → "Joylarni band qilish" → "Tasdiqlash" → Shaxsiy + oferta
 *  → "... so'm to'lash" → karta raqami + muddat → "To'lash" → SMS kodi → "To'lash" → chipta
 * Sayt kirishni har bir tab (sahifa) uchun alohida eslaydi, shuning uchun hamma qadam bitta sahifada.
 */
const config = require('../config/default');
const scraper = require('./railwayScraper');
const ai = require('./aiAgent');

const { norm, sleep } = scraper;
const BASE = new URL(config.SITE_URL).origin;

/**
 * Sahifa manzilining faqat yo'li (pathname) bo'yicha tekshiruv. Muhim: sayt hisobdan chiqarganda
 * manzil "/auth/login?redirectURL=/pages/confirm-page" bo'ladi — to'liq URL bo'yicha tekshirilsa,
 * kod buni "tasdiqlash sahifasi ochildi" deb xato tushunardi.
 */
const pathOf = (u) => { try { return new URL(String(u)).pathname; } catch (e) { return String(u); } };
const atPath = (re) => (u) => re.test(pathOf(u));
const onLogin = (page) => /\/auth\/login/.test(pathOf(page.url()));

/** Sayt hisobdan chiqarib yuborgan (bron saqlanmaydi) — xaridni boshidan qayta boshlash kerak */
class RelogRestart extends Error {}

/** Kirish: pochta yoki telefon raqam (+998...) va parol */
async function login(page, loginId, password) {
  // Diagnostika: kirish paytidagi sayt API javoblari (token chiqmasligi uchun faqat xatolar matni)
  const apiLog = [];
  const onResp = async (r) => {
    const u = r.url();
    if (!/\/api\//.test(u) || /handbook|line-runner|time$/.test(u)) return;
    let body = '';
    if (r.status() >= 400) { try { body = (await r.text()).slice(0, 160); } catch (e) { /* */ } }
    apiLog.push(`${r.request().method()} ${u.replace(/^https?:\/\/[^/]+/, '')} → ${r.status()}${body ? ` ${body}` : ''}`);
  };
  page.on('response', onResp);
  await page.goto(`${BASE}/uz/auth/login`, { waitUntil: 'domcontentloaded', timeout: 45_000 });
  await page.locator('input[type="password"]').first().waitFor({ state: 'attached', timeout: 30_000 });
  await sleep(1200);
  const digits = String(loginId).replace(/\D/g, '');
  const isPhone = !/@/.test(loginId) && digits.length >= 9;
  const tab = isPhone ? 'telefon' : 'pochta';
  await page.evaluate((t) => {
    const re = new RegExp(`^\\s*${t}\\s*$`, 'i');
    const els = [...document.querySelectorAll('button, a, li, span, div')]
      .filter((x) => x.offsetParent !== null && re.test(x.innerText || ''))
      .sort((a, b) => a.querySelectorAll('*').length - b.querySelectorAll('*').length);
    if (els[0]) (els[0].closest('button, a, li') || els[0]).click();
  }, tab);
  await sleep(800);
  if (isPhone) {
    const ph = page.locator('input[formcontrolname="phone"]').first();
    await ph.click();
    await ph.fill('');
    // maska "+998 (00) 00-00-0000": oxirgi 9 ta raqam
    await page.keyboard.type(digits.slice(-9), { delay: 50 });
  } else {
    const em = page.locator('input[formcontrolname="email"], input[type="email"], input:not([type=password]):not([type=hidden]):not([type=checkbox]):visible').first();
    await em.click();
    await em.fill('');
    await page.keyboard.type(loginId, { delay: 30 });
  }
  const pw = page.locator('input[type="password"]').first();
  await pw.click();
  await pw.fill('');
  await page.keyboard.type(password, { delay: 30 });
  await sleep(500);
  // "KIRISH" faollashishini kutish
  await page.waitForFunction(() => {
    const b = [...document.querySelectorAll('button[type=submit], button')]
      .find((x) => /^\s*kirish\s*$/i.test(x.innerText || '') && x.offsetParent !== null);
    return b && !b.disabled;
  }, null, { timeout: 10_000 }).catch(() => {});
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('button[type=submit], button')]
      .find((x) => /^\s*kirish\s*$/i.test(x.innerText || '') && x.offsetParent !== null);
    if (b) b.click();
  });
  const ok = await page.waitForURL((u) => !/\/auth\/login/.test(String(u)), { timeout: 20_000 }).then(() => true).catch(() => false);
  page.off('response', onResp);
  try {
    if (!ok) throw new Error('login-timeout');
  } catch (e) {
    const msg = await page.evaluate(() => {
      const el = [...document.querySelectorAll('.toast, .error, .invalid-feedback, [class*="error"], [class*="alert"], [class*="toast"]')]
        .find((x) => x.offsetParent !== null && x.innerText.trim() && !/himoya qilish/i.test(x.innerText));
      return el ? el.innerText.trim() : '';
    }).catch(() => '');
    const err = new Error(`Saytga kirib bo'lmadi${msg ? `: ${msg}` : ''}`);
    err.apiLog = apiLog.slice(-8).join('\n') || 'sayt API ga hech qanday so\'rov yuborilmadi';
    console.error('[login api]', err.apiLog);
    try { err.screenshot = await page.screenshot({ type: 'jpeg', quality: 60 }); } catch (x) { /* */ }
    throw err;
  }
  await sleep(1000);
}

/** Sahifada hisobga kirilganmi va qaysi hisob (sarlavhadagi nom/pochta) */
async function accountLabel(p) {
  if (!p || p.isClosed()) return null;
  return p.evaluate(() => {
    const b = document.querySelector('button.account-menu__trigger');
    if (!b || b.offsetParent === null) return null;
    return b.innerText.replace(/\s+\d+\s*$/, '').replace(/\s+/g, ' ').trim() || 'hisob';
  }).catch(() => null);
}

/**
 * Telegram orqali kirish: saytdagi "Telegram bilan kirish" tugmasi → oauth.telegram.org oynasi
 * → telefon raqam → foydalanuvchi Telegram ilovasida so'rovni O'ZI tasdiqlaydi.
 */
/**
 * Tashxis: Telegram orqali kirish paytida saytning ko'rinmas robot tekshiruvi (reCAPTCHA)
 * nima qilayotganini logga yozadi — so'rovlar, vaqt, tarmoq xatolari, konsol xabarlari.
 * Hech narsaga aralashmaydi va tokenlarni yozmaydi; faqat sababni aniqlash uchun.
 */
function startRecaptchaDiag(page) {
  const t0 = Date.now();
  const ev = [];
  const ctx = page.context();
  const short = (u) => { try { const x = new URL(u); return `${x.host}${x.pathname}`.slice(0, 80); } catch (e) { return String(u).slice(0, 80); } };
  const isRc = (u) => /recaptcha|gstatic\.com\/recaptcha/.test(u);
  const at = () => `${((Date.now() - t0) / 1000).toFixed(1)}s`;
  const onReq = (r) => { if (isRc(r.url())) ev.push(`${at()} → ${r.method()} ${short(r.url())}`); };
  const onRes = (r) => { if (isRc(r.url())) ev.push(`${at()} ← ${r.status()} ${short(r.url())}`); };
  const onFail = (r) => { if (isRc(r.url())) ev.push(`${at()} ✗ ${short(r.url())} ${(r.failure() && r.failure().errorText) || ''}`); };
  const onCon = (m) => { const t = m.text(); if (/captcha|recaptcha|timed out|robot/i.test(t)) ev.push(`${at()} konsol: ${t.replace(/\s+/g, ' ').slice(0, 140)}`); };
  ctx.on('request', onReq);
  ctx.on('response', onRes);
  ctx.on('requestfailed', onFail);
  page.on('console', onCon);
  return {
    async dump(label) {
      ctx.off('request', onReq);
      ctx.off('response', onRes);
      ctx.off('requestfailed', onFail);
      page.off('console', onCon);
      let state = '';
      try {
        state = await page.evaluate(() => {
          const frames = [...document.querySelectorAll('iframe')].map((f) => f.getAttribute('src') || '').filter((u) => /recaptcha/.test(u));
          const kinds = frames.map((u) => (/bframe/.test(u) ? 'bframe(topishmoq)' : (/anchor/.test(u) ? 'anchor' : 'boshqa')));
          return `grecaptcha=${typeof window.grecaptcha} iframes=[${kinds.join(',')}]`;
        });
      } catch (e) { state = `sahifa holati olinmadi: ${e.message.split('\n')[0]}`; }
      console.log(`[recaptcha] ${label}: ${state}; ${ev.length} ta hodisa, ${((Date.now() - t0) / 1000).toFixed(0)}s`);
      for (const line of ev.slice(-40)) console.log(`[recaptcha] ${line}`);
    },
  };
}

async function telegramLogin(page, phone, notify, signal, opts = {}) {
  const stopIf = () => { if (signal && signal.cancelled) throw new Error('to\'xtatildi'); };
  const apiLog = [];
  const onResp = async (r) => {
    const u = r.url();
    if (!/\/api\//.test(u) || /handbook|line-runner|time$/.test(u)) return;
    let body = '';
    if (r.status() >= 400) { try { body = (await r.text()).slice(0, 160); } catch (e) { /* */ } }
    apiLog.push(`${r.request().method()} ${u.replace(/^https?:\/\/[^/]+/, '')} → ${r.status()}${body ? ` ${body}` : ''}`);
  };
  page.on('response', onResp);
  const rcDiag = startRecaptchaDiag(page);
  const fail = async (msg) => {
    page.off('response', onResp);
    await rcDiag.dump('kirish muvaffaqiyatsiz').catch(() => {});
    const err = new Error(msg);
    err.apiLog = apiLog.slice(-8).join('\n');
    try { err.screenshot = await page.screenshot({ type: 'jpeg', quality: 60 }); } catch (x) { /* */ }
    console.error('[tg-login]', msg, err.apiLog);
    return err;
  };

  // opts.stay — sayt o'zi kirish sahifasiga otgan bo'lsa (redirectURL saqlanishi uchun) qayta ochmaymiz
  if (!(opts.stay && /\/auth\/login/.test(page.url()))) {
    await page.goto(`${BASE}/uz/auth/login`, { waitUntil: 'domcontentloaded', timeout: 45_000 });
  }
  const frameEl = page.locator('iframe[src*="oauth.telegram.org"]').first();
  await frameEl.waitFor({ state: 'attached', timeout: 45_000 });
  await sleep(1500);
  const frame = page.frameLocator('iframe[src*="oauth.telegram.org"]');
  const popupPromise = page.context().waitForEvent('page', { timeout: 60_000 });
  popupPromise.catch(() => {});
  await frame.locator('button, a, .tgme_widget_login_button').first().click({ timeout: 45_000 });
  let popup;
  try { popup = await popupPromise; } catch (e) { throw await fail('Telegram kirish oynasi ochilmadi (tugma bosilmadi)'); }
  const early = [];
  popup.on('framenavigated', (f) => { if (f === popup.mainFrame()) early.push(f.url().split('?')[0]); });
  popup.on('close', () => early.push('(yopildi)'));
  await popup.waitForLoadState('domcontentloaded').catch(() => {});
  let earlyText = '';
  let earlyShot = null;
  try {
    earlyText = (await popup.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ').slice(0, 200);
    earlyShot = await popup.screenshot({ type: 'jpeg', quality: 60 });
  } catch (e) { /* */ }
  console.log('[tg-login] popup:', popup.isClosed() ? 'closed' : popup.url().split('?')[0], '|', earlyText);
  if (popup.isClosed()) {
    // Telegram avvalgi tasdiqni eslab qolgan bo'lsa, oyna darhol yopiladi va kirish asosiy sahifada yakunlanadi
    for (let k = 0; k < 6; k += 1) {
      await sleep(2000);
      if (await accountLabel(page)) break;
      if (k === 2 && /\/auth\/login/.test(page.url())) {
        await page.goto(`${BASE}/uz/home`, { waitUntil: 'domcontentloaded', timeout: 45_000 }).catch(() => {});
      }
    }
    if (await accountLabel(page)) {
      page.off('response', onResp);
      page.accountLabel = await accountLabel(page);
      console.log('[tg-login] OK (avtomatik tasdiq), hisob:', page.accountLabel);
      return page;
    }
    const err = await fail('Telegram kirish oynasi ochilishi bilan yopildi');
    err.apiLog = `${err.apiLog ? `${err.apiLog}\n` : ''}Oyna: ${early.join(' → ') || '—'}\nMatn: ${earlyText || '—'}`;
    if (earlyShot) err.screenshot2 = earlyShot;
    throw err;
  }
  await sleep(1500);

  const digits = String(phone).replace(/\D/g, '');
  const phoneInput = popup.locator('#login-phone');
  if (await phoneInput.isVisible().catch(() => false)) {
    const code = popup.locator('#login-phone-code');
    const hasCode = await code.isVisible().catch(() => false);
    const cc = digits.slice(0, digits.length - 9) || '998';
    const local = digits.slice(-9);
    // Maska kursorni siljitib raqamlarni aralashtirib yubormasligi uchun
    // qiymatni bir yo'la qo'yamiz va natijani tekshiramiz.
    const readBack = async () => {
      const c = hasCode ? (await code.inputValue().catch(() => '')) : '';
      const p = await phoneInput.inputValue().catch(() => '');
      return (c + p).replace(/\D/g, '');
    };
    let ok = false;
    for (let attempt = 0; attempt < 3 && !ok; attempt += 1) {
      if (hasCode) {
        await code.fill(`+${cc}`);
        await sleep(300);
      }
      await phoneInput.click().catch(() => {});
      await phoneInput.fill('');
      if (attempt === 0) await phoneInput.fill(local);
      else {
        // zaxira: har bir raqamni oxiriga yozish
        for (const ch of local) {
          await phoneInput.press('End').catch(() => {});
          await phoneInput.press(ch);
          await sleep(120);
        }
      }
      await sleep(500);
      const got = await readBack();
      ok = got === digits || got.endsWith(local) && (!hasCode || got.startsWith(cc));
      console.log('[tg-login] raqam tekshiruvi', ok ? 'to\'g\'ri' : `noto'g'ri (${got.slice(-4)})`);
    }
    if (!ok) {
      const err = await fail('Telefon raqamini saytga to\'g\'ri kiritib bo\'lmadi — so\'rov yuborilmadi');
      throw err;
    }
    await sleep(400);
    // Faqat "Davom etish / Next" — "Bekor qilish" ni bosmaslik kerak
    const nextBtn = popup.locator('button, a, .button-item').filter({ hasText: /davom etish|^next$|далее|продолжить/i }).first();
    if (await nextBtn.isVisible().catch(() => false)) {
      await nextBtn.click().catch(() => {});
    } else {
      await phoneInput.press('Enter').catch(() => {});
    }
    await sleep(2000);
    try {
      earlyText = (await popup.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ').slice(0, 200);
    } catch (e) { /* */ }
    console.log('[tg-login] after phone:', earlyText);
  }
  if (notify) await notify();

  // Foydalanuvchi Telegramda tasdiqlashini kutamiz (2 daqiqagacha).
  // return_to rejimida Telegram oynasi saytga qaytadi va kirish o'sha oynada yakunlanadi.
  const urls = [];
  const until = Date.now() + 120_000;
  let loggedPage = null;
  while (Date.now() < until) {
    stopIf();
    if (!popup.isClosed()) {
      const pu = popup.url();
      if (!urls.length || urls[urls.length - 1] !== pu.split('?')[0]) urls.push(pu.split('?')[0]);
      const acceptBtn = popup.locator('button, a, .button-item').filter({ hasText: /^\s*(accept|qabul qilish|принять|log in|kirish)\s*$/i }).first();
      if (/oauth\.telegram\.org/.test(pu) && await acceptBtn.isVisible().catch(() => false)) await acceptBtn.click().catch(() => {});
    }
    // Qaysi oynada kirish bajarilganini tekshiramiz
    if (await accountLabel(page)) { loggedPage = page; break; }
    if (!popup.isClosed() && /uzrailpass\.uz/.test(popup.url()) && await accountLabel(popup)) { loggedPage = popup; break; }
    const authOk = /auth\/register\/telegram → 2|users\/get → 2/.test(apiLog.join('\n'));
    if (popup.isClosed() || authOk) {
      // Sayt tokenni oldi yoki oyna yopildi — sahifa to'liq yuklanguncha (30 s gacha) kutamiz
      for (let k = 0; k < 15 && !loggedPage; k += 1) {
        await sleep(2000);
        if (await accountLabel(page)) { loggedPage = page; break; }
        if (k === 2 || k === 8) {
          await page.goto(`${BASE}/uz/home`, { waitUntil: 'domcontentloaded', timeout: 45_000 }).catch(() => {});
        }
      }
      if (loggedPage || popup.isClosed()) break;
    }
    await sleep(2000);
  }
  if (!loggedPage) {
    let shot = null;
    if (!popup.isClosed()) { try { shot = await popup.screenshot({ type: 'jpeg', quality: 60 }); } catch (e) { /* */ } }
    const err = await fail(Date.now() >= until ? 'Telegramda tasdiqlash 2 daqiqa ichida kelmadi' : 'Telegram orqali saytga kirib bo\'lmadi');
    err.apiLog = `${err.apiLog ? `${err.apiLog}\n` : ''}Telegram oynasi: ${[...early, ...urls].join(' → ') || '—'}\nMatn: ${earlyText || '—'}`;
    err.screenshot2 = shot || earlyShot;
    if (!popup.isClosed()) await popup.close().catch(() => {});
    throw err;
  }
  page.off('response', onResp);
  if (loggedPage !== page) {
    await page.close().catch(() => {});
  } else if (!popup.isClosed()) {
    await popup.close().catch(() => {});
  }
  await rcDiag.dump('kirish muvaffaqiyatli').catch(() => {});
  loggedPage.accountLabel = await accountLabel(loggedPage);
  console.log('[tg-login] OK, hisob:', loggedPage.accountLabel);
  await sleep(1000);
  return loggedPage;
}

/** Kirish; kirilgan sahifani qaytaradi (Telegram rejimida bu boshqa oyna bo'lishi mumkin) */
/** Kirilgan sahifadan kirish holatini olish (keyin Telegram tasdig'isiz tiklash uchun) */
async function snapshotSession(page) {
  const storage = await page.evaluate(() => {
    const pick = (st) => {
      const o = {};
      for (let i = 0; i < st.length; i += 1) {
        const k = st.key(i);
        const v = st.getItem(k);
        if (v && v.length < 20000 && !/trainsList|foundTrains|savedData/i.test(k)) o[k] = v;
      }
      return o;
    };
    return { ss: pick(sessionStorage), ls: pick(localStorage) };
  });
  const cookies = await page.context().cookies(BASE);
  return { ...storage, cookies, savedAt: Date.now() };
}

/** Saqlangan kirish holatini yangi sahifaga tiklash; muvaffaqiyatli bo'lsa true */
async function restoreSession(page, snap) {
  if (!snap || !snap.ss) return false;
  if (snap.cookies && snap.cookies.length) await page.context().addCookies(snap.cookies).catch(() => {});
  await page.addInitScript(({ ss, ls, origin }) => {
    if (location.origin !== origin) return;
    try {
      if (!sessionStorage.getItem('__restored')) {
        Object.entries(ss || {}).forEach(([k, v]) => sessionStorage.setItem(k, v));
        Object.entries(ls || {}).forEach(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); });
        sessionStorage.setItem('__restored', '1');
      }
    } catch (e) { /* */ }
  }, { ss: snap.ss, ls: snap.ls, origin: BASE });
  await page.goto(`${BASE}/uz/home`, { waitUntil: 'domcontentloaded', timeout: 45_000 });
  let labeled = false;
  for (let k = 0; k < 8; k += 1) {
    await sleep(1500);
    if (await accountLabel(page)) { labeled = true; break; }
  }
  if (!labeled) return false;
  // Sarlavhadagi nom eski ma'lumotdan ham chiqishi mumkin. Haqiqiy tekshiruv: faqat kirilgan
  // foydalanuvchi ochadigan sahifa (yo'lovchilar) ochilsin va sayt kirish sahifasiga otmasin.
  return verifyAuthed(page);
}

async function verifyAuthed(page) {
  await page.evaluate(() => {
    const a = [...document.querySelectorAll('a')].find((x) => /cabinet\/passengers/.test(x.getAttribute('href') || ''));
    if (a) a.click();
  }).catch(() => {});
  const moved = await page.waitForURL(atPath(/cabinet\/passengers|auth\/login/), { timeout: 8_000 }).then(() => true).catch(() => false);
  if (!moved) {
    await page.goto(`${BASE}/uz/cabinet/passengers`, { waitUntil: 'domcontentloaded', timeout: 45_000 }).catch(() => {});
  }
  await sleep(3000);
  if (onLogin(page)) return false;
  if (!(await accountLabel(page))) return false;
  await page.goto(`${BASE}/uz/home`, { waitUntil: 'domcontentloaded', timeout: 45_000 }).catch(() => {});
  await sleep(1200);
  return !onLogin(page);
}

async function doLogin(page, auth, notify) {
  // 1) Saqlangan sessiya — Telegram tasdig'i kerak emas
  if (auth.session) {
    const ok = await restoreSession(page, auth.session).catch(() => false);
    console.log('[session] saqlangan kirish holati', ok ? 'ishladi' : 'eskirgan');
    if (ok) {
      page.accountLabel = await accountLabel(page);
      // tokenlar yangilangan bo'lishi mumkin — yangi holatni saqlaymiz
      if (auth.onSession) {
        const snap = await snapshotSession(page).catch(() => null);
        if (snap) await auth.onSession(snap).catch(() => {});
      }
      return page;
    }
    if (auth.onSession) await auth.onSession(null).catch(() => {});
  }
  // 2) To'liq kirish
  let logged;
  if (auth.tgPhone) logged = await telegramLogin(page, auth.tgPhone, notify, auth.signal);
  else {
    await login(page, auth.email, auth.password);
    logged = page;
  }
  if (auth.onSession) {
    const snap = await snapshotSession(logged).catch(() => null);
    if (snap) await auth.onSession(snap).catch(() => {});
  }
  return logged;
}

/** Saqlangan yo'lovchilar ("Mening sayohatdagi hamrohlarim") ro'yxati */
async function fetchPassengers(auth, notify) {
  return scraper.runExclusive(async () => {
    let page = await scraper.newPage();
    try {
      page = await doLogin(page, auth, notify);
      const label = page.accountLabel || await accountLabel(page);
      // SPA ichida o'tish (sahifani qayta yuklamasdan) — kirish holati saqlanadi
      await page.evaluate(() => {
        const a = [...document.querySelectorAll('a')].find((x) => /cabinet\/passengers/.test(x.getAttribute('href') || ''));
        if (a) a.click();
      });
      await page.waitForURL(/cabinet\/passengers/, { timeout: 8_000 }).catch(async () => {
        await page.goto(`${BASE}/uz/cabinet/passengers`, { waitUntil: 'domcontentloaded', timeout: 45_000 });
      });
      await page.locator('table tbody tr').first().waitFor({ state: 'attached', timeout: 20_000 }).catch(() => {});
      await sleep(800);
      const list = await page.evaluate(() => [...document.querySelectorAll('table tbody tr')].map((tr) => {
        const td = [...tr.querySelectorAll('td')].map((x) => x.innerText.trim());
        return { fio: td[0] || '', birth: td[1] || '', doc: (td[3] || '').replace(/^.*?:\s*/, '') };
      }).filter((p) => p.fio));
      list.account = label;
      if (!label) throw new Error('Kirish holati saqlanmadi (sahifa hisobni tanimadi)');
      return list;
    } finally {
      await page.close().catch(() => {});
    }
  });
}

async function clickText(page, re, scopeSel) {
  const ok = await page.evaluate(({ src, flags, scopeSel: sc }) => {
    const r = new RegExp(src, flags);
    const root = sc ? document.querySelector(sc) || document : document;
    const el = [...root.querySelectorAll('button, a, div, span')]
      .filter((x) => x.offsetParent !== null && x.children.length < 4 && r.test((x.innerText || '').trim()))
      .sort((a, b) => a.innerText.length - b.innerText.length)[0];
    if (!el) return false;
    (el.closest('button, a') || el).click();
    return true;
  }, { src: re.source, flags: re.flags, scopeSel });
  if (!ok) throw new Error(`Saytda "${re.source}" tugmasi topilmadi`);
}

/** Vagonlar bo'ylab yurib, kerakli miqdorda bo'sh joy tanlaydi */
/** "Davom etish" tugmasi faolmi (joy tanlangani belgisi) */
async function continueEnabled(page) {
  return page.evaluate(() => {
    const btn = [...document.querySelectorAll('button')].filter((x) => /Davom etish/i.test(x.innerText) && x.offsetParent !== null).pop();
    if (!btn) return false;
    if (btn.disabled || btn.getAttribute('aria-disabled') === 'true' || /disabled/.test(btn.className)) return false;
    return Number(getComputedStyle(btn).opacity) > 0.7;
  }).catch(() => false);
}

/** Sxema (chizma) ko'rinishidagi joylarni tanlash: raqamli, bosiladigan elementlarni bosib, "Davom etish" faollashishini tekshiradi */
async function pickSeatsScheme(page, count) {
  const sx = page.getByText(/^\s*Sxema\s*$/i).first();
  if (await sx.isVisible().catch(() => false)) await sx.click({ timeout: 4000 }).catch(() => {});
  await sleep(700);
  // Bo'sh joy elementlarini belgilab olamiz (data-pw-seat). Koordinata emas, element o'zi saqlanadi:
  // sxema odatda ekrandan pastda turadi, shuning uchun bosishdan oldin uni ko'rinadigan joyga suramiz.
  const cands = await page.evaluate(() => {
    const bad = /disabled|busy|occupied|sold|reserved|inactive|unavailable|taken|band|selected/i;
    document.querySelectorAll('[data-pw-seat]').forEach((x) => x.removeAttribute('data-pw-seat'));
    const out = [];
    const seenNum = new Set();
    let i = 0;
    for (const el of document.querySelectorAll('[class*=seat], [class*=place], svg g, svg text, button, [role=button]')) {
      const txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
      if (!/^\d{1,3}$/.test(txt)) continue;
      // SVG matn bo'lsa, bosiladigan ota elementni (g) olamiz
      const target = el.tagName.toLowerCase() === 'text' && el.parentElement ? el.parentElement : el;
      const cls = (target.getAttribute('class') || '') + ' ' + ((target.parentElement && target.parentElement.getAttribute('class')) || '');
      const own = target.getAttribute('class') || '';
      if (bad.test(own) || target.getAttribute('aria-disabled') === 'true' || target.disabled) continue;
      if (bad.test(cls) && !/free|available|bo.sh/i.test(own)) continue;
      const r = target.getBoundingClientRect();
      if (r.width < 4 || r.height < 4) continue;
      const st = getComputedStyle(target);
      if (st.pointerEvents === 'none' || Number(st.opacity) < 0.5) continue;
      if (seenNum.has(txt)) continue;
      seenNum.add(txt);
      target.setAttribute('data-pw-seat', String(i));
      out.push({ i, num: txt, cls: cls.trim().slice(0, 60), free: /free|available/i.test(own), pointer: st.cursor === 'pointer' });
      i += 1;
    }
    // avval aniq "free" belgili, keyin "pointer" kursorlilar
    return out.sort((a, b) => (Number(b.free) - Number(a.free)) || (Number(b.pointer) - Number(a.pointer)));
  }).catch(() => []);
  console.log('[purchase] sxemada nomzod joylar:', cands.length, cands.slice(0, 12).map((c) => `${c.num}:${c.cls || '-'}${c.free ? ':free' : ''}${c.pointer ? ':p' : ''}`).join(' '));

  const isSelected = (i) => page.evaluate((k) => {
    const el = document.querySelector(`[data-pw-seat="${k}"]`);
    if (!el) return false;
    const all = [el, ...el.querySelectorAll('*')];
    return all.some((x) => /selected|active|chosen|checked/i.test(x.getAttribute('class') || ''));
  }, i).catch(() => false);
  const accepted = async (i, before) => (await continueEnabled(page)) || (await isSelected(i)) || (await selectedCount(page)) > before;

  const picked = [];
  for (const c of cands.slice(0, 25)) {
    if (picked.length >= count) break;
    const loc = page.locator(`[data-pw-seat="${c.i}"]`).first();
    const before = await selectedCount(page);
    let ok = false;
    // 1) haqiqiy sichqoncha bosishi — element ko'rinadigan joyga surilgandan keyin
    await loc.scrollIntoViewIfNeeded({ timeout: 5000 }).catch(() => {});
    await sleep(300);
    const box = await loc.boundingBox().catch(() => null);
    if (box) {
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      await sleep(600);
      ok = await accepted(c.i, before);
    }
    // 2) Playwright'ning o'z bosishi (ustida boshqa element bo'lsa ham)
    if (!ok) {
      await loc.click({ timeout: 4000, force: true }).catch(() => {});
      await sleep(600);
      ok = await accepted(c.i, before);
    }
    // 3) brauzer hodisasi elementning o'ziga va ichidagi shaklga (SVG <g> da .click() yo'q)
    if (!ok) {
      await page.evaluate((k) => {
        const el = document.querySelector(`[data-pw-seat="${k}"]`);
        if (!el) return;
        const shape = el.querySelector('rect, path, circle, polygon, use') || el;
        for (const t of [shape, el]) {
          const r = t.getBoundingClientRect();
          const o = { bubbles: true, cancelable: true, view: window, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2 };
          for (const type of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) {
            const Ev = type.startsWith('pointer') && window.PointerEvent ? PointerEvent : MouseEvent;
            t.dispatchEvent(new Ev(type, o));
          }
        }
      }, c.i).catch(() => {});
      await sleep(700);
      ok = await accepted(c.i, before);
    }
    console.log(`[purchase] sxemada ${c.num}-joy bosildi: ${ok ? 'qabul qilindi' : 'qabul qilinmadi'}`);
    if (ok) picked.push(c.num);
  }
  if (picked.length >= count) return { wagon: '', seats: picked };
  return null;
}

/** Sahifada tanlangan joylar soni (sxemada "selected" belgililar) */
function selectedCount(page) {
  return page.evaluate(() => document.querySelectorAll('svg [class*=selected], svg [class*=chosen], [class*=seat][class*=selected], [class*=place][class*=selected]').length).catch(() => 0);
}

async function pickSeats(page, count) {
  const isFree = `(b) => {
    const n = (b.innerText || '').trim();
    if (!/^\\d+$/.test(n)) return false;
    if (b.disabled || b.getAttribute('aria-disabled') === 'true' || b.offsetParent === null) return false;
    if (/disabled|inactive|busy|occupied|sold|band|selected/i.test(b.className)) return false;
    return Number(getComputedStyle(b).opacity) > 0.6;
  }`;
  // "Ro'yxat" ko'rinishiga haqiqiy bosish bilan o'tamiz
  const toList = async () => {
    const t = page.getByText(/^\s*Ro.yxat\s*$/i).first();
    if (await t.isVisible().catch(() => false)) await t.click({ timeout: 5000 }).catch(() => {});
    await page.locator('button.seat-list__item').first().waitFor({ timeout: 6000 }).catch(() => {});
    await sleep(500);
  };
  const wagons = await page.locator('.cars__card').count();
  for (let w = 0; w < Math.max(1, wagons); w += 1) {
    if (wagons) {
      await page.locator('.cars__card').nth(w).click({ timeout: 8000 }).catch(() => {});
      await sleep(1000);
    }
    await toList();
    const picked = [];
    for (let k = 0; k < count; k += 1) {
      // eslint-disable-next-line no-new-func
      const found = await page.evaluate(({ already, fn }) => {
        const free = new Function(`return ${fn}`)();
        const all = [...document.querySelectorAll('button.seat-list__item')];
        const idx = all.findIndex((b) => !already.includes(b.innerText.trim()) && free(b));
        return idx < 0 ? null : { idx, num: all[idx].innerText.trim() };
      }, { already: picked, fn: isFree });
      if (!found) break;
      await page.locator('button.seat-list__item').nth(found.idx).click({ timeout: 8000 });
      await sleep(600);
      // tanlov qabul qilinganini tekshirish: tugma "tanlangan" holatga o'tishi kerak
      const ok = await page.evaluate((i) => {
        const b = document.querySelectorAll('button.seat-list__item')[i];
        return !!b && (/selected|active|checked|chosen/i.test(b.className) || b.getAttribute('aria-pressed') === 'true');
      }, found.idx).catch(() => true);
      if (!ok) console.log('[purchase] joy bosildi, lekin tanlangan belgisi ko\'rinmadi', found.num);
      picked.push(found.num);
    }
    if (picked.length === count) {
      const wagon = wagons ? await page.locator('.cars__card').nth(w).innerText().then((t) => (t.match(/\d+\s*vagon/i) || [''])[0]).catch(() => '') : '';
      return { wagon, seats: picked };
    }
    // tashxis uchun: joy tugmalarining sinflari (shaxsiy ma'lumot yo'q)
    const diag = await page.evaluate(() => {
      const all = [...document.querySelectorAll('button.seat-list__item')];
      const sample = all.slice(0, 60).map((b) => `${b.innerText.trim()}:${b.className.replace(/seat-list__item/g, '').trim() || '-'}${b.disabled ? ':dis' : ''}`);
      const other = [...document.querySelectorAll('[class*=seat], [class*=place], svg g[class]')].slice(0, 25).map((x) => `${x.tagName}.${(x.getAttribute('class') || '').slice(0, 50)}:${(x.textContent || '').trim().slice(0, 6)}`);
      return `list=${all.length} [${sample.join(' ')}] other=[${other.join(' | ')}]`;
    }).catch(() => '');
    console.log(`[purchase] ${w + 1}-vagonda ro'yxatda joy topilmadi:`, diag.slice(0, 2500));
    for (const n of picked) {
      await page.evaluate((nn) => {
        const b = [...document.querySelectorAll('button.seat-list__item')].find((x) => x.innerText.trim() === nn);
        if (b) b.click();
      }, n);
      await sleep(300);
    }
  }
  // Ro'yxat ishlamadi — sxemadan tanlab ko'ramiz (har bir vagon)
  for (let w = 0; w < Math.max(1, wagons); w += 1) {
    if (wagons) {
      await page.locator('.cars__card').nth(w).click({ timeout: 8000 }).catch(() => {});
      await sleep(900);
    }
    const r = await pickSeatsScheme(page, count);
    if (r) {
      r.wagon = wagons ? await page.locator('.cars__card').nth(w).innerText().then((t) => (t.match(/\d+\s*vagon/i) || [''])[0]).catch(() => '') : '';
      console.log('[purchase] sxemadan tanlandi:', r.seats.join(','));
      return r;
    }
  }
  throw new Error(`Bitta vagonda ${count} ta bo'sh joy topilmadi`);
}

async function choosePassenger(page, index, fio) {
  const words = norm(fio).split(' ');
  const selects = page.locator('ng-select');
  await selects.nth(index).scrollIntoViewIfNeeded();
  await selects.nth(index).locator('.ng-select-container').dispatchEvent('mousedown');
  await sleep(700);
  const ok = await page.evaluate((w) => {
    const n = (s) => String(s || '').toLowerCase().replace(/[‘’ʻʼ`´]/g, "'").replace(/\s+/g, ' ').trim();
    const opt = [...document.querySelectorAll('.ng-option')].find((o) => {
      const lw = n(o.innerText).split(' ').filter(Boolean);
      return lw.length && lw.every((x) => w.includes(x));
    });
    if (!opt) return false;
    opt.click();
    return true;
  }, words);
  if (!ok) throw new Error(`Saqlangan yo'lovchilar ichida "${fio}" topilmadi`);
  await sleep(700);
}

/**
 * 1-bosqich: kirish → bron → to'lov sahifasi → karta → "To'lash" → SMS kutish.
 * Natija: { page, orderId, expiresAt, summary } — SMS kodi confirmSms() ga beriladi.
 */
async function startPurchase({ auth, notify, card, expiry, watch, train, className, passengers, signal, onAi, onStep }) {
  return scraper.runExclusive(async () => {
    if (signal && signal.cancelled) throw new Error('to\'xtatildi');
    let page = await scraper.newPage();
    if (signal) signal.page = page;
    scraper.hold();
    let step = 'saytga kirish';
    let orderId = '';
    let wagon = '';
    let seats = [];
    const stopIf = () => { if (signal && signal.cancelled) throw new Error('to\'xtatildi'); };
    const aiLog = [];

    /** Bosqich: avval kod bajaradi, eplay olmasa — sun'iy intellekt (Gemini) davom ettiradi */
    const stage = async (name, scripted, goal, check, maxSteps = 12) => {
      step = name;
      if (onStep) onStep(name);
      stopIf();
      try {
        await scripted();
        return;
      } catch (e) {
        stopIf();
        const first = String(e.message || e).split('\n')[0];
        if (onLogin(page)) {
          console.log(`[purchase] ${name}: sayt hisobdan chiqardi — qayta kirib, xaridni boshidan boshlayman`);
          throw new RelogRestart(first);
        }
        if (!ai.enabled()) throw e;
        console.log(`[purchase] ${name}: kod eplay olmadi (${first}) — sun'iy intellektga o'tyapman`);
        // Sayt hisobdan chiqarib yuborgan bo'lsa, tanlangan joy va bron saqlanmaydi. Shuning uchun
        // qayta kiramiz va xaridni qidiruvdan boshlab qaytadan boshlaymiz (eski sahifada davom etmaymiz).
        if (onLogin(page)) {
          console.log(`[purchase] ${name}: sayt hisobdan chiqardi — qayta kirib, xaridni boshidan boshlayman`);
          throw new RelogRestart(first);
        }
        if (onAi) await onAi(name).catch(() => {});
        if (await check().catch(() => false)) return;
        const r = await ai.assist(page, goal, check, { maxSteps, signal, log: (m) => { aiLog.push(m); console.log(m); } });
        if (!r.ok) throw new Error(`${first}; sun'iy intellekt ham eplay olmadi: ${r.reason}`);
        console.log(`[purchase] ${name}: sun'iy intellekt bajardi (${r.steps} qadam)`);
      }
    };

    const onResp = async (r) => {
      if (/universal-orders\/reserve/.test(r.url()) && r.status() < 400) {
        try { orderId = (JSON.stringify(await r.json()).match(/UO[0-9A-Z]{8,}/) || [orderId])[0]; } catch (e) { /* */ }
      }
    };
    try {
      if (onStep) onStep('saytga kirish');
      page = await doLogin(page, auth, notify);
      if (signal) signal.page = page;
      stopIf();
      page.on('response', onResp);
      page.setDefaultTimeout(20_000);
      let expiresAt = null;
      // Sayt xarid o'rtasida hisobdan chiqarsa: qayta kirib, bir marta boshidan boshlaymiz
      for (let attempt = 0; ; attempt += 1) {
        try {
          step = 'poyezdlarni qidirish';
          if (onStep) onStep(step);
          await scraper.searchOnPage(page, watch.fromCity, watch.toCity, watch.date);

          const onCars = async () => /cars-page/.test(pathOf(page.url())) && (await page.locator('.car-types__card').count()) > 0;
          await stage('poyezdni tanlash', async () => {
            const clicked = await page.evaluate(({ number, dep }) => {
              const li = [...document.querySelectorAll('.trains__direction--forward li.direction__item')]
                .find((l) => l.innerText.includes(number) && l.innerText.includes(dep));
              if (!li) return false;
              const b = [...li.querySelectorAll('button, a, div')]
                .find((x) => /Poyezdni tanlash/i.test(x.innerText) && x.children.length < 3);
              if (!b) return false;
              b.click();
              return true;
            }, { number: train.number, dep: train.depTime });
            if (!clicked) throw new Error('Poyezd ro\'yxatda topilmadi (joylar tugagan bo\'lishi mumkin)');
            let ok = await page.waitForURL(atPath(/cars-page/), { timeout: 12_000 }).then(() => true).catch(() => false);
            if (!ok) {
              const li = page.locator('.trains__direction--forward li.direction__item')
                .filter({ hasText: train.number }).filter({ hasText: train.depTime }).first();
              await li.getByText(/Poyezdni tanlash/i).first().click({ timeout: 10_000 }).catch(() => {});
              ok = await page.waitForURL(atPath(/cars-page/), { timeout: 20_000 }).then(() => true).catch(() => false);
            }
            if (!ok) throw new Error('vagonlar sahifasi ochilmadi');
            await page.locator('.car-types__card').first().waitFor({ timeout: 20_000 });
          }, `"${train.brand} ${train.number}" poyezdini (jo'nash ${train.depTime}) topib, uning "Poyezdni tanlash" tugmasini bos. Maqsad — vagonlar sahifasi ochilishi.`, onCars);
          await sleep(800);

          const onForm = async () => (await page.locator('ng-select').count()) > 0 && await page.locator('ng-select').first().isVisible();
          await stage('vagon va joy tanlash', async () => {
            const typeOk = await page.evaluate((want) => {
              const n = (s) => String(s || '').toLowerCase().replace(/[‘’ʻʼ`´]/g, "'").replace(/[^a-zа-я'0-9 ]/gi, ' ').replace(/\s+/g, ' ').trim();
              const c = [...document.querySelectorAll('.car-types__card')]
                .find((x) => n((x.querySelector('.car-type') || x).innerText).includes(n(want)));
              if (!c) return false;
              c.click();
              return true;
            }, className);
            if (!typeOk) throw new Error(`"${className}" vagon turi topilmadi`);
            await sleep(1200);
            ({ wagon, seats } = await pickSeats(page, passengers.length));
            console.log('[purchase] tanlangan joylar', wagon, seats.join(','));
            const contBtn = page.getByRole('button', { name: /^\s*Davom etish\s*$/i }).last();
            if (await contBtn.isVisible().catch(() => false)) await contBtn.click({ timeout: 10_000 });
            else await clickText(page, /^Davom etish$/i);
            const ok = await page.locator('ng-select').first().waitFor({ timeout: 15_000 }).then(() => true).catch(() => false);
            if (!ok) throw new Error('yo\'lovchi formasi ochilmadi');
          }, `"${className}" vagon turini tanla, bitta vagonda ${passengers.length} ta BO'SH joy (o'rindiq) tanla, so'ng "Davom etish" tugmasini bos. Maqsad — yo'lovchi ma'lumotlari formasi ochilishi.`, onForm, 16);
          await sleep(1000);

          const onConfirm = async () => /confirm-page/.test(pathOf(page.url()));
          await stage('joylarni band qilish', async () => {
            for (let i = 0; i < passengers.length; i += 1) {
              // eslint-disable-next-line no-await-in-loop
              await choosePassenger(page, i, passengers[i]);
            }
            stopIf();
            const reserveResp = page.waitForResponse((r) => /universal-orders\/reserve/.test(r.url()), { timeout: 40_000 });
            reserveResp.catch(() => {});
            const resBtn = page.getByRole('button', { name: /Joylarni band qilish/i }).last();
            if (await resBtn.isVisible().catch(() => false)) await resBtn.click({ timeout: 10_000 });
            else await clickText(page, /^Joylarni band qilish$/i);
            const rr = await reserveResp.catch(() => null);
            if (rr && rr.status() >= 400) throw new Error(`Bron qilinmadi (HTTP ${rr.status()})`);
            const ok = await page.waitForURL(atPath(/confirm-page|auth\/login/), { timeout: 40_000 }).then(() => true).catch(() => false);
            if (onLogin(page)) throw new Error('sayt bron paytida hisobdan chiqardi');
            if (!ok) throw new Error(rr ? 'tasdiqlash sahifasi ochilmadi' : 'sayt bronni qabul qilmadi');
          }, `Har bir yo'lovchi uchun "saqlangan yo'lovchilar" ro'yxatidan tanla: ${passengers.join('; ')}. Keyin "Joylarni band qilish" tugmasini bos. Maqsad — buyurtmani tasdiqlash sahifasi (12 daqiqalik taymer) ochilishi.`, onConfirm, 16);
          expiresAt = new Date(Date.now() + 11 * 60_000);
          await sleep(1200);

          const onPayment = async () => /pages\/payment/.test(pathOf(page.url()));
          await stage('to\'lov usulini tanlash', async () => {
            await clickText(page, /^Tasdiqlash$/i);
            await page.getByRole('radio', { name: /Shaxsiy/i }).first().click({ timeout: 15_000 });
            await sleep(400);
            await page.evaluate(() => {
              const cb = [...document.querySelectorAll('input[type=checkbox]')]
                .find((c) => /oferta/i.test((c.closest('label, div') || {}).innerText || ''));
              if (cb && !cb.checked) (cb.closest('label') || cb).click();
            });
            await sleep(500);
            await clickText(page, /so.m to.lash/i);
            await page.waitForURL(atPath(/pages\/payment/), { timeout: 40_000 });
          }, '"Tasdiqlash" tugmasini bos, ochilgan oynada "Shaxsiy UZCARD HUMO" to\'lov usulini tanla, ommaviy oferta bilan roziligini belgila va "... so\'m to\'lash" tugmasini bos. Maqsad — karta kiritish sahifasi ochilishi. Karta maydonlariga yozma.', onPayment);

          break;
        } catch (e) {
          if (!(e instanceof RelogRestart) || attempt >= 1) throw e;
          step = 'saytga qayta kirish';
          if (onStep) onStep(step);
          stopIf();
          if (auth.tgPhone) await telegramLogin(page, auth.tgPhone, notify, signal, { stay: true });
          else await login(page, auth.email, auth.password);
          await page.waitForURL((u) => !/\/auth\/login/.test(pathOf(u)), { timeout: 20_000 }).catch(() => {});
          if (onLogin(page)) throw new Error(`${e.message}; qayta kirib bo'lmadi`);
          if (auth.onSession) { const snap = await snapshotSession(page).catch(() => null); if (snap) await auth.onSession(snap).catch(() => {}); }
          wagon = ''; seats = []; orderId = '';
          console.log('[purchase] qayta kirildi — xarid boshidan boshlanmoqda');
        }
      }

      // Karta — faqat kod kiritadi (sun'iy intellektga ko'rsatilmaydi)
      step = 'kartani kiritish';
      if (onStep) onStep(step);
      await sleep(1200);
      const cardInput = page.locator('input[placeholder*="____"]').first();
      await cardInput.click();
      await page.keyboard.type(card, { delay: 40 });
      const expInput = page.locator('input[placeholder*="/"]').first();
      await expInput.click();
      await page.keyboard.type(expiry.replace(/\D/g, ''), { delay: 60 });
      await sleep(500);
      const createCard = page.waitForResponse((r) => /payme\/create-card/.test(r.url()), { timeout: 30_000 });
      createCard.catch(() => {});
      const payBtn = page.getByRole('button', { name: /^\s*To.lash\s*$/i }).last();
      if (await payBtn.isVisible().catch(() => false)) await payBtn.click({ timeout: 10_000 });
      else await clickText(page, /^To.lash$/i);
      const cc = await createCard.catch(() => null);
      const smsBox = page.getByRole('textbox', { name: /SMS/i }).first();
      const smsOk = await smsBox.waitFor({ state: 'visible', timeout: 20_000 }).then(() => true).catch(() => false);
      if (!smsOk) {
        let detail = '';
        try { detail = cc ? JSON.stringify(await cc.json()).slice(0, 200) : ''; } catch (e) { /* */ }
        throw new Error(`Karta qabul qilinmadi${detail ? ` (${detail})` : ''}`);
      }
      page.off('response', onResp);

      const price = train.classes.find((c) => norm(c.name).includes(norm(className)));
      return {
        page,
        orderId,
        expiresAt,
        summary: {
          train: `${train.brand} ${train.number}`,
          dep: train.depTime,
          arr: train.arrTime,
          className,
          wagon: wagon || '—',
          seats: seats.length ? seats : ['(sun\'iy intellekt tanladi)'],
          passengers,
          total: price && price.price ? price.price * passengers.length : null,
        },
      };
    } catch (e) {
      const err = new Error(`${step}: ${String(e.message || e).split('\n')[0].replace(/=+.*$/, '').trim()}`);
      try { err.screenshot = await page.screenshot({ type: 'jpeg', quality: 60 }); } catch (x) { /* */ }
      err.url = page.url();
      err.aiLog = aiLog.slice(-6).join('\n');
      console.error('[purchase] xato', err.message, err.url);
      await page.close().catch(() => {});
      scraper.release();
      throw err;
    }
  });
}

/** 2-bosqich: SMS kodini kiritib, to'lovni tasdiqlaydi. Natija: { ok, ticket, error, retry } */
async function confirmSms(session, code) {
  const { page } = session;
  const smsBox = page.getByRole('textbox', { name: /SMS/i }).first();
  await smsBox.click();
  await smsBox.fill('');
  await page.keyboard.type(String(code).replace(/\D/g, ''), { delay: 60 });
  await sleep(400);
  await clickText(page, /^To.lash$/i);
  const done = await page.waitForURL(/current-order/, { timeout: 40_000 }).then(() => true).catch(() => false);
  if (!done) {
    const msg = await page.evaluate(() => {
      const el = [...document.querySelectorAll('.toast, [class*="error"], [class*="alert"], .invalid-feedback')]
        .find((x) => x.offsetParent !== null && x.innerText.trim());
      return el ? el.innerText.trim() : '';
    }).catch(() => '');
    const stillSms = await smsBox.isVisible().catch(() => false);
    return { ok: false, retry: stillSms, error: msg || 'To\'lov tasdiqlanmadi' };
  }
  await sleep(1500);
  const text = await page.evaluate(() => document.body.innerText).catch(() => '');
  const ticket = (page.url().match(/current-order\/([0-9A-Z]+)/) || [])[1] || session.orderId;
  return { ok: /muvaffaqiyatli/i.test(text) || true, ticket };
}

async function closeSession(session) {
  if (!session || session.closed) return;
  session.closed = true;
  await session.page.close().catch(() => {});
  scraper.release();
}

/** Saqlangan sessiyani tiriltirib turish (sayt tokenlari eskirmasligi uchun). true — hali kirilgan */
async function refreshSession(auth) {
  if (!auth || !auth.session) return false;
  return scraper.runExclusive(async () => {
    const page = await scraper.newPage();
    try {
      const ok = await restoreSession(page, auth.session).catch(() => false);
      if (ok && auth.onSession) {
        const snap = await snapshotSession(page).catch(() => null);
        if (snap) await auth.onSession(snap).catch(() => {});
      }
      return ok;
    } finally {
      await page.close().catch(() => {});
    }
  }, { light: true });
}

module.exports = { refreshSession, fetchPassengers, startPurchase, confirmSms, closeSession, _login: login, _pickSeats: pickSeats };
