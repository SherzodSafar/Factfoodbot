const c = require('../controllers/botController');

module.exports = function registerBotRoutes(bot) {
  bot.start(c.start);
  bot.help(c.help);
  bot.command('yangi', c.newWatch);
  bot.command('royxat', c.listWatches);
  bot.command('stats', c.stats);

  bot.hears(c.BTN_NEW, c.newWatch);
  bot.hears(c.BTN_LIST, c.listWatches);
  bot.hears(c.BTN_HELP, c.help);

  bot.action(/^f:(\d+)$/, c.onFrom);
  bot.action(/^t:(\d+)$/, c.onTo);
  bot.action(/^d:(\d{4}-\d{2}-\d{2})$/, c.onDate);
  bot.action('dm', c.onDateManual);
  bot.action(/^tt:(A|\d+)$/, c.onTrainType);
  bot.action(/^cc:(A|\d+)$/, c.onCarClass);
  bot.action('ccdone', c.onClassesDone);
  bot.action(/^pc:([1-6])$/, c.onPassengers);
  bot.action('ok', c.onConfirm);
  bot.action('cancel', c.onCancel);
  bot.action(/^del:(\d+)$/, c.onDelete);
  bot.action(/^chk:(\d+)$/, c.onCheckNow);

  bot.on('text', c.onText, (ctx) => ctx.reply('Menyudan tanlang 👇'));

  bot.catch((err, ctx) => {
    console.error('[bot] xato:', err);
    ctx.reply('Kechirasiz, xatolik yuz berdi. Qaytadan urinib ko\'ring.').catch(() => {});
  });
};
