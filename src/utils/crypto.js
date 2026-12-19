/**
 * Maxfiy ma'lumotlarni (sayt paroli, karta) bazada shifrlab saqlash: AES-256-GCM.
 * Kalit SECRET_KEY muhit o'zgaruvchisida (64 ta hex belgi) turadi va kodda yo'q.
 */
const crypto = require('crypto');

function key() {
  const k = process.env.SECRET_KEY || '';
  if (!/^[0-9a-f]{64}$/i.test(k)) throw new Error('SECRET_KEY o\'rnatilmagan');
  return Buffer.from(k, 'hex');
}

function encrypt(text) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key(), iv);
  const enc = Buffer.concat([c.update(String(text), 'utf8'), c.final()]);
  return [iv.toString('base64'), c.getAuthTag().toString('base64'), enc.toString('base64')].join('.');
}

function decrypt(blob) {
  if (!blob) return null;
  const [iv, tag, data] = blob.split('.').map((x) => Buffer.from(x, 'base64'));
  const d = crypto.createDecipheriv('aes-256-gcm', key(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(data), d.final()]).toString('utf8');
}

const available = () => /^[0-9a-f]{64}$/i.test(process.env.SECRET_KEY || '');

module.exports = { encrypt, decrypt, available };
