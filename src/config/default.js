require('dotenv').config();

const num = (v, d) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : d);

module.exports = {
  BOT_TOKEN: process.env.BOT_TOKEN,
  DATABASE_URL: process.env.DATABASE_URL,
  // Bot egasi (ixtiyoriy): xatoliklar haqida shu Telegram ID ga xabar boradi
  ADMIN_ID: process.env.ADMIN_ID ? String(process.env.ADMIN_ID) : null,

  // Kuzatuv oralig'i (daqiqa). Saytni ortiqcha yuklamaslik uchun 2 dan kam qilmang.
  CHECK_INTERVAL_MIN: Math.max(2, num(process.env.CHECK_INTERVAL_MIN, 3)),
  // Bitta foydalanuvchi uchun maksimal faol kuzatuvlar soni
  MAX_WATCHES_PER_USER: num(process.env.MAX_WATCHES_PER_USER, 10),
  // Necha kun oldinga chipta qidirish mumkin
  MAX_DAYS_AHEAD: num(process.env.MAX_DAYS_AHEAD, 60),

  // O'zbekiston IP'li proksi: http://login:parol@host:port (yoki socks5://...)
  PROXY_URL: process.env.PROXY_URL || null,

  SITE_URL: process.env.SITE_URL || 'https://eticket.uzrailpass.uz/uz/home',
  TZ: 'Asia/Tashkent',

  // Saytning bosh sahifasidagi shahar tugmalari (aynan shu nomlar bilan)
  CITIES: [
    'Toshkent', 'Samarqand', 'Buxoro', 'Xiva', 'Urganch', 'Nukus',
    'Navoiy', 'Andijon', 'Qarshi', 'Jizzax', 'Termiz', 'Guliston',
    "Qo'qon", "Marg'ilon", 'Pop', 'Namangan',
  ],

  // Poyezd turlari (saytda ko'rsatiladigan nomlar)
  TRAIN_TYPES: [
    'Afrosiyob', 'Sharq', 'Nasaf', 'Tezyurar', 'Jaloliddin Manguberdi', "Yo'lovchi",
  ],

  // Vagon turlari (saytda ko'rsatiladigan nomlar)
  CAR_CLASSES: ['Plaskartli', 'Kupe', "O'rindiqli", 'Biznes', 'Ekonom', 'VIP', 'SV'],
};
