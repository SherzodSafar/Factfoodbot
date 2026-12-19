const prisma = require('../database/connection');

async function upsertFromCtx(from) {
  return prisma.user.upsert({
    where: { telegramId: BigInt(from.id) },
    update: { firstName: from.first_name || null, username: from.username || null },
    create: {
      telegramId: BigInt(from.id),
      firstName: from.first_name || null,
      username: from.username || null,
    },
  });
}

async function count() {
  return prisma.user.count();
}

module.exports = { upsertFromCtx, count };
