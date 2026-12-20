const { Telegraf } = require('telegraf');
const config = require('../config/default');

if (!config.BOT_TOKEN) {
  console.error('BOT_TOKEN o\'rnatilmagan. Railway > Variables bo\'limiga BOT_TOKEN qo\'shing.');
  process.exit(1);
}

const bot = new Telegraf(config.BOT_TOKEN, { handlerTimeout: 600_000 });

module.exports = bot;
