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
