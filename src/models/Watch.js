const prisma = require('../database/connection');

function create(data) {
  return prisma.watch.create({ data });
}

function listActiveByUser(userId) {
  return prisma.watch.findMany({
    where: { userId, active: true },
    orderBy: [{ date: 'asc' }, { id: 'asc' }],
  });
}

function countActiveByUser(userId) {
  return prisma.watch.count({ where: { userId, active: true } });
}

function findOwned(id, userId) {
  return prisma.watch.findFirst({ where: { id, userId } });
}

function deactivate(id) {
  return prisma.watch.update({ where: { id }, data: { active: false } });
}

function listAllActive() {
  return prisma.watch.findMany({ where: { active: true }, include: { user: true } });
}

function update(id, data) {
  return prisma.watch.update({ where: { id }, data });
}

// Sanasi o'tib ketgan kuzatuvlarni o'chiradi
function expireBefore(dateStr) {
  return prisma.watch.updateMany({
    where: { active: true, date: { lt: dateStr } },
    data: { active: false },
  });
}

function countActive() {
  return prisma.watch.count({ where: { active: true } });
}

module.exports = {
  create, listActiveByUser, countActiveByUser, findOwned, deactivate,
  listAllActive, update, expireBefore, countActive,
};
