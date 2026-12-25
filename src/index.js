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
  const url = process.env.RENDER_EXTERNAL_URL || process.env.PUBLIC_URL || 'https://poyezd-kuzatuv-bot.onrender.com';
  setInterval(() => {
    fetch(`${url}/health`, { signal: AbortSignal.timeout(20_000) })
      .catch((e) => console.error('[keepalive]', e.message));
  }, 4 * 60_000);
}

async function main() {
  startHttp();
  await prisma.$connect();
  // Faqat egasi(lar) foydalana oladi: OWNER_IDS="123,456". Boshqalarga hech qanday javob berilmaydi.
  const owners = (process.env.OWNER_IDS || '').split(',').map((x) => x.trim()).filter(Boolean);
  if (owners.length) {
    bot.use((ctx, next) => {
      const id = ctx.from && String(ctx.from.id);
      if (!id || !owners.includes(id)) return undefined;
      return next();
    });
  }
  const users = await prisma.user.findMany({ orderBy: { id: 'asc' } });
  console.log(`[users] ${users.map((u) => `${u.telegramId}:${u.firstName || ''}:@${u.username || ''}`).join(' | ')}`);
  console.log(`[access] ${owners.length ? `faqat ${owners.join(',')}` : 'hamma uchun ochiq'}`);
  // Chipta Radar ilovasiga bitta sinov qo'ng'irog'i (faqat egasi uchun, yuqoridagi filtr orqali)
  bot.command('sinov_qongiroq', async (ctx) => {
    const { sendPhoneAlert } = require('./services/phoneAlert');
    const code = await sendPhoneAlert({ user: { telegramId: ctx.from.id } }, "Sinov qo'ng'irog'i Render botidan", 'Sinov: Toshkent → Urganch, 28.12.2026');
    const why = { 200: 'navbatga qo\'yildi, bir daqiqa ichida telefon jiringlashi kerak', 404: 'bu Telegram hisobiga ulangan telefon topilmadi', 401: 'maxfiy kalit mos emas', 429: 'juda ko\'p so\'rov, birozdan keyin', 0: 'ilova manzili sozlanmagan', '-1': 'serverga ulanib bo\'lmadi' };
    return ctx.reply(`📞 Sinov signali: ${code > 0 ? `HTTP ${code}` : 'yuborilmadi'} — ${why[code] || 'kutilmagan javob'}`);
  });
  registerBotRoutes(bot);

  await bot.telegram.setMyCommands([
    { command: 'start', description: 'Botni ishga tushirish' },
    { command: 'yangi', description: 'Yangi kuzatuv qo\'shish' },
    { command: 'royxat', description: 'Mening kuzatuvlarim' },
    { command: 'help', description: 'Yordam' },
  ]).catch((e) => console.error('setMyCommands xato:', e.message));
  // Eski loyihadan qolgan Mini App ("Buyurtma berish") tugmasini olib tashlash
  await bot.telegram.setChatMenuButton({ menuButton: { type: 'commands' } })
    .catch((e) => console.error('menu button xato:', e.message));

  monitor.start(bot);
  require('./services/autoBuy').startKeepalive(bot);
  require('./services/autoBuy').recoverInterrupted(bot).catch(() => {});
  require('./services/aiAgent').init().catch(() => {});

  // Ishga tushganda bir marta sinov qidiruvi — saytdan o'qish ishlayotganini logda ko'rsatadi
  const me = await bot.telegram.getMe().catch(() => null);
  if (me) console.log(`Bot: @${me.username}`);
  setTimeout(async () => {
    const { addDays, todayStr } = require('./utils/date');
    // SELFTEST="Toshkent|Urganch|2026-12-28,2026-12-29" — ixtiyoriy sinov qidiruvi
    const spec = (process.env.SELFTEST || `Toshkent|Samarqand|${addDays(todayStr(), 3)}`).split('|');
    for (const d of spec[2].split(',')) {
      const t0 = Date.now();
      // eslint-disable-next-line no-await-in-loop
      const r = await scraper.searchTrains(spec[0], spec[1], d);
      if (r.ok) {
        console.log(`[self-test] OK ${spec[0]}→${spec[1]} ${d}: ${r.trains.length} ta poyezd (${Math.round((Date.now() - t0) / 1000)}s)`);
        for (const t of r.trains) {
          console.log(`[self-test] ${d} ${t.depTime}→${t.arrTime} ${t.brand} ${t.number} | ${t.soldOut ? 'joy yo\'q' : t.classes.map((c) => `${c.name}:${c.seats}:${c.price}`).join(', ')}`);
        }
      } else {
        console.log(`[self-test] XATO ${d}: ${r.error}`);
      }
    }
  }, 20_000);
  // Telegram vaqtincha javob bermasa — qayta urinib ko'ramiz, bot o'chib qolmaydi
  for (let attempt = 1; ; attempt += 1) {
    try {
      // eslint-disable-next-line no-await-in-loop
      await bot.launch({ dropPendingUpdates: true }, () => console.log('🤖 Bot ishga tushdi'));
      break;
    } catch (e) {
      console.error(`bot.launch xato (${attempt}): ${e.message}`);
      // eslint-disable-next-line no-await-in-loop
      await new Promise((r) => setTimeout(r, Math.min(60_000, 5_000 * attempt)));
    }
  }
}

async function shutdown(signal) {
  console.log(`${signal} — to'xtatilmoqda`);
  bot.stop(signal);
  await scraper.close();
  await prisma.$disconnect();
  process.exit(0);
}

// Kutilmagan xato butun botni to'xtatib qo'ymasin
process.on('unhandledRejection', (e) => console.error('[unhandledRejection]', e && e.message ? e.message.split('\n')[0] : e));
process.on('uncaughtException', (e) => console.error('[uncaughtException]', e && e.message ? e.message.split('\n')[0] : e));
setInterval(() => {
  const m = process.memoryUsage();
  const total = scraper.containerMemMB();
  console.log(`[mem] node ${Math.round(m.rss / 1048576)} MB${total != null ? `, jami ${total} MB` : ''}`);
}, 15 * 60_000);

process.once('SIGINT', () => shutdown('SIGINT'));
process.once('SIGTERM', () => shutdown('SIGTERM'));

main().catch((e) => {
  console.error('Ishga tushishda xato:', e);
  process.exit(1);
});
