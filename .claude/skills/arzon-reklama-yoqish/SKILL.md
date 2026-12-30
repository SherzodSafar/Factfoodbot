---
name: arzon-reklama-yoqish
description: Arzon Market mahsuloti uchun Meta reklamasini yoqish, yangi kreativ qo'shish, byudjetni o'zgartirish yoki to'xtatishdan oldin o'qiladi — rozilik, forma/Targenix, sayt belgisi (ref), izohlar, muqova va yoqilgandan keyingi tekshiruv ro'yxati.
---
# Reklama yoqish ro'yxati

## Oldin
1. **Rozilik.** Pul sarflaydigan har ish (yoqish, byudjet oshirish) faqat egasining aniq «ha»sidan keyin.
2. Mahsulot omborda bormi, narxi, komissiyasi va Sybozor ID'si to'g'rimi.
3. Zararsiz lid narxi hisoblandimi (`arzon-hisob`): yangi mahsulotda taxmin ekanini aytish.
4. Video va **alohida muqova** tayyormi (`arzon-video`).
5. Narx va shartlar matn, video va saytda bir xilmi.

## Forma reklamasi
- Avval ulangan eski forma ishlatiladi. Yangi forma bo'lsa — egasi Targenix'ga ulaguncha **yoqilmaydi**. Eslatmani bot o'zi yuboradi.

## Sayt reklamasi
- Havola: mahsulot sahifasi + `ref`. `ref` «fb» bilan boshlanadi, faqat kichik lotin harflari, **8 harfdan oshmaydi** (ortig'i kesiladi, hisob yo'qoladi).
- `att_ads` sozlamasiga aynan shu 8 harfli `ref`, mahsulot va kampaniya yoziladi.

## Yoqish
- Yangi reklama guruhi va kampaniya nomi aniq: mahsulot, SAYT yoki forma, sana.
- Yaxshi ishlayotgan reklamaning rasmi, muqovasi va guruhi o'zgartirilmaydi.
- Meta MCP qoralama rejimida: o'zgarish `ads_activate_entity` bilan e'lon qilinmaguncha kuchga kirmaydi.

## Yoqilgandan keyin (albatta)
1. Holati qayta o'qib tekshiriladi: tasdiqlandimi, byudjet to'g'rimi.
2. **Instagram izohlari ochiqmi** (`is_comment_enabled`) — doim ochiq bo'lishi shart.
3. Sayt havolasi ochiladimi, sinov tashrifida `ref` to'g'ri yozildimi.
4. `docs/ARZON_MARKET.md` ga ID, `ref`, byudjet va sana yoziladi. Maxfiy qiymat, referal havola va odamlar ismi yozilmaydi (repo ochiq).
5. Tekshirish vaqti belgilanadi va to'xtatish chegarasi aytiladi.

Natija keyingi kunlarda `arzon-hisob` bo'yicha hisoblanadi: forma va sayt alohida.
