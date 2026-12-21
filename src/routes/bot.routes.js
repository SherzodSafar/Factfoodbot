const c = require('../controllers/botController');
const a = require('../controllers/autoBuyController');
const autoBuy = require('../services/autoBuy');

module.exports = function registerBotRoutes(bot) {
  bot.start(c.start);
  bot.help(c.help);
  bot.command('yangi', c.newWatch);
  bot.command('royxat', c.listWatches);
  bot.command('stats', c.stats);

  bot.hears(c.BTN_NEW, c.newWatch);
  bot.hears(c.BTN_LIST, c.listWatches);
  bot.hears(c.BTN_HELP, c.help);
  bot.hears(a.BTN_AUTO, a.show);
  bot.command('avto', a.show);
  bot.action('ab_login', a.onLogin);
  bot.action('ab_login_tg', a.onLoginTg);
  bot.action('ab_login_pw', a.onLoginPw);
  bot.action('ab_card', a.onCard);
  bot.action('ab_pass', a.onPassengers);
  bot.action('ab_del', a.onDelete);
  bot.action('ab_stop', (ctx) => require('../services/autoBuy').onStop(ctx));
  bot.action(/^ab_on:(\d+)$/, (ctx) => require('../services/autoBuy').onEnable(ctx));
  bot.action(/^ab:([01])$/, c.onAutoBuyChoice);
  bot.action(/^bf:(\d+)$/, c.onBuyForToggle);
  bot.action('bfdone', c.onBuyForDone);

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

  bot.on('text', autoBuy.handleSms, a.onText, c.onText, (ctx) => ctx.reply('Menyudan tanlang 👇'));

  bot.catch((err, ctx) => {
    console.error('[bot] xato:', err);
    ctx.reply('Kechirasiz, xatolik yuz berdi. Qaytadan urinib ko\'ring.').catch(() => {});
  });
};
