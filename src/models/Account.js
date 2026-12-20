const prisma = require('../database/connection');
const { encrypt, decrypt } = require('../utils/crypto');

function get(userId) {
  return prisma.account.findUnique({ where: { userId } });
}

function upsert(userId, data) {
  return prisma.account.upsert({ where: { userId }, update: data, create: { userId, ...data } });
}

async function setLogin(userId, email, password, passengers) {
  return upsert(userId, { email, passwordEnc: encrypt(password), passengers });
}

async function setTelegramLogin(userId, phone, passengers) {
  return upsert(userId, { tgPhoneEnc: encrypt(phone), email: null, passwordEnc: null, passengers });
}

async function setCard(userId, number, expiry) {
  const mask = `${number.slice(0, 4)} **** **** ${number.slice(-4)}`;
  return upsert(userId, { cardEnc: encrypt(`${number}|${expiry}`), cardMask: mask });
}

function setPassengers(userId, passengers) {
  return upsert(userId, { passengers });
}

function setSession(userId, snapshot) {
  return upsert(userId, { sessionEnc: snapshot ? encrypt(JSON.stringify(snapshot)) : null });
}

function remove(userId) {
  return prisma.account.deleteMany({ where: { userId } });
}

/** Shifrlangan ma'lumotlarni ochib beradi (faqat xarid paytida) */
function secrets(acc) {
  if (!acc) return null;
  const [card, expiry] = (decrypt(acc.cardEnc) || '|').split('|');
  return {
    email: acc.email,
    password: decrypt(acc.passwordEnc),
    tgPhone: decrypt(acc.tgPhoneEnc),
    session: (() => { try { return JSON.parse(decrypt(acc.sessionEnc) || 'null'); } catch (e) { return null; } })(),
    card,
    expiry,
  };
}

const ready = (acc) => !!(acc && ((acc.email && acc.passwordEnc) || acc.tgPhoneEnc) && acc.cardEnc
  && Array.isArray(acc.passengers) && acc.passengers.length);

module.exports = { get, setLogin, setTelegramLogin, setSession, setCard, setPassengers, remove, secrets, ready };
