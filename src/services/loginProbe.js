/**
 * Bir martalik tashxis: saytning kirish sahifasini ochib, unda qanday kirish usullari
 * (tugmalar, bo'limlar, maydonlar) borligini logga yozadi. Hech narsa bosilmaydi,
 * hech narsa yozilmaydi, hisobga kirilmaydi va SMS yuborilmaydi.
 */
const config = require('../config/default');
const scraper = require('./railwayScraper');

async function probeLoginPage() {
  const BASE = new URL(config.SITE_URL).origin;
  return scraper.runExclusive(async () => {
    const page = await scraper.newPage();
    try {
      await page.goto(`${BASE}/uz/auth/login`, { waitUntil: 'domcontentloaded', timeout: 45_000 });
      await page.locator('input').first().waitFor({ state: 'attached', timeout: 30_000 }).catch(() => {});
      await scraper.sleep(4000);
      const info = await page.evaluate(() => {
        const vis = (el) => el.offsetParent !== null;
        const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 60);
        const clickables = [...document.querySelectorAll('button, a, [role=tab], [role=button], li')]
          .filter(vis).map((el) => clean(el.innerText || el.getAttribute('aria-label') || el.getAttribute('title')))
          .filter(Boolean);
        const inputs = [...document.querySelectorAll('input')].filter(vis)
          .map((i) => `${i.type}:${clean(i.getAttribute('formcontrolname') || i.name || '')}:${clean(i.placeholder)}`);
        const imgs = [...document.querySelectorAll('img[alt], svg[aria-label]')].filter(vis)
          .map((x) => clean(x.getAttribute('alt') || x.getAttribute('aria-label'))).filter(Boolean);
        const text = clean(document.body.innerText).slice(0, 0);
        const bodyText = String(document.body.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 900);
        return { url: location.pathname, clickables: [...new Set(clickables)].slice(0, 60), inputs, imgs: [...new Set(imgs)].slice(0, 20), bodyText, text };
      });
      console.log(`[login-page] manzil: ${info.url}`);
      console.log(`[login-page] tugmalar/havolalar: ${info.clickables.join(' | ')}`);
      console.log(`[login-page] maydonlar: ${info.inputs.join(' | ')}`);
      console.log(`[login-page] rasmlar: ${info.imgs.join(' | ')}`);
      console.log(`[login-page] matn: ${info.bodyText}`);
      const sms = /sms|kod|код|one.?time|bir martalik/i.test(`${info.clickables.join(' ')} ${info.bodyText}`);
      console.log(`[login-page] SMS/kod so'zi sahifada: ${sms ? 'bor' : 'yo\'q'}`);
    } catch (e) {
      console.log('[login-page] xato:', e.message.split('\n')[0]);
    } finally {
      await page.close().catch(() => {});
    }
  }, { light: true });
}

module.exports = { probeLoginPage };
