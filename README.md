# 🚆 Poyezd chiptasi kuzatuvchi bot

O'zbekiston temir yo'llari (eticket.uzrailpass.uz) saytidagi mahalliy poyezdlarni kuzatadi.
Foydalanuvchi yo'nalish, sana, poyezd turi va vagon turini tanlaydi. Mos poyezdda bo'sh joy
paydo bo'lishi bilan bot Telegramda xabar yuboradi.

## Railway'ga joylash (qadam-baqadam)

1. **GitHub'ga yuklash**
   - github.com → **New repository** → nom: `poyezd-bot` → **Private** → *Create*.
   - "uploading an existing file" havolasini bosing va zip ichidagi barcha fayl/papkalarni
     sudrab tashlang → **Commit changes**.
   - ⚠️ Tokenni hech qachon faylga yozmang.

2. **Railway loyihasi**
   - railway.com → **New Project** → **Deploy from GitHub repo** → `poyezd-bot` ni tanlang.
   - Loyiha ichida **+ New → Database → PostgreSQL** qo'shing.

3. **O'zgaruvchilar (Variables)** — bot servisini oching → **Variables**:
   - `BOT_TOKEN` = BotFather bergan token
   - `DATABASE_URL` = `${{Postgres.DATABASE_URL}}` (Railway "Add reference" orqali tanlaydi)
   - `ADMIN_ID` = sizning Telegram ID (ixtiyoriy, @userinfobot dan bilib olasiz)
   - `CHECK_INTERVAL_MIN` = `3` (ixtiyoriy)

4. **Deploy** avtomatik boshlanadi (5–8 daqiqa). **Deployments → View logs** da
   `🤖 Bot ishga tushdi` yozuvi chiqsa — tayyor. Telegramda botga `/start` yozing.

## Buyruqlar
- `/start` — boshlash, `/yangi` — yangi kuzatuv, `/royxat` — kuzatuvlarim, `/help` — yordam
- `/stats` — faqat ADMIN_ID uchun statistika

## Tuzilishi
```
src/
├── config/default.js          # Sozlamalar (shaharlar, poyezd/vagon turlari, interval)
├── core/bot.js                # Telegraf bot
├── database/connection.js     # Prisma ulanishi
├── models/User.js, Watch.js   # Baza bilan ishlash
├── controllers/botController.js  # Bot dialoglari
├── routes/bot.routes.js       # Buyruq va tugmalar
├── services/railwayScraper.js # Saytda qidiruv (Playwright, haqiqiy brauzer)
├── services/matcher.js        # Sozlamaga mos joylarni ajratish
├── services/monitor.js        # Davriy tekshiruv va xabar yuborish
└── index.js
prisma/schema.prisma
```
