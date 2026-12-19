const bot = require('./core/bot');
const prisma = require('./database/connection');
const registerBotRoutes = require('./routes/bot.routes');
const monitor = require('./services/monitor');
const scraper = require('./services/railwayScraper');

const http = require('http');

// Render web servisi port kutadi; /health — holatni tekshirish uchun
function startHttp() {
  const port = Number(process.env.PORT) || 3000;
  http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('ok');
  }).listen(port, () => console.log(`HTTP ${port}-portda`));

  // Bepul tarifda servis 15 daqiqa so'rovsiz qolsa uxlab qoladi — o'zimizni uyg'oq ushlaymiz
  const url = process.env.RENDER_EXTERNAL_URL || process.env.PUBLIC_URL;
  if (url) {
    setInterval(() => {
      fetch(`${url}/health`).catch(() => {});
    }, 10 * 60_000);
  }
}

async function main() {
  startHttp();
  await prisma.$connect();
  registerBotRoutes(bot);

  await bot.telegram.setMyCommands([
    { command: 'start', description: 'Botni ishga tushirish' },
    { command: 'yangi', description: 'Yangi kuzatuv qo\'shish' },
    { command: 'royxat', description: 'Mening kuzatuvlarim' },
    { command: 'help', description: 'Yordam' },
  ]);

  monitor.start(bot);

  // Ishga tushganda bir marta sinov qidiruvi — saytdan o'qish ishlayotganini logda ko'rsatadi
  const me = await bot.telegram.getMe().catch(() => null);
  if (me) console.log(`Bot: @${me.username}`);
  // Tarmoq diagnostikasi: sayt serverdan ochiladimi?
  for (const u of ['https://eticket.uzrailpass.uz/uz/home', 'https://eticket.railway.uz/', 'https://railway.uz/']) {
    const t = Date.now();
    try {
      const r = await fetch(u, { signal: AbortSignal.timeout(20_000), redirect: 'manual' });
      console.log(`[net] ${u} -> HTTP ${r.status} (${Date.now() - t}ms)`);
    } catch (e) {
      console.log(`[net] ${u} -> XATO ${e.cause ? e.cause.code || e.cause.message : e.message} (${Date.now() - t}ms)`);
    }
  }
  setTimeout(async () => {
    const { addDays, todayStr } = require('./utils/date');
    const d = addDays(todayStr(), 3);
    const t0 = Date.now();
    const r = await scraper.searchTrains('Toshkent', 'Samarqand', d);
    if (r.ok) {
      const free = r.trains.filter((t) => !t.soldOut).length;
      console.log(`[self-test] OK ${d}: ${r.trains.length} ta poyezd, ${free} tasida joy bor (${Math.round((Date.now() - t0) / 1000)}s)`);
      if (r.trains[0]) console.log('[self-test] namuna:', JSON.stringify(r.trains.find((t) => !t.soldOut) || r.trains[0]));
    } else {
      console.log(`[self-test] XATO: ${r.error}`);
    }
  }, 5_000);
  await bot.launch({ dropPendingUpdates: true }, () => console.log('🤖 Bot ishga tushdi'));
}

async function shutdown(signal) {
  console.log(`${signal} — to'xtatilmoqda`);
  bot.stop(signal);
  await scraper.close();
  await prisma.$disconnect();
  process.exit(0);
}

process.once('SIGINT', () => shutdown('SIGINT'));
process.once('SIGTERM', () => shutdown('SIGTERM'));

main().catch((e) => {
  console.error('Ishga tushishda xato:', e);
  process.exit(1);
});
