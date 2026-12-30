---
name: arzon-video
description: Arzon Market MAHSULOTI uchun o'zimiz reklama videosi, montaj yoki muqova (obloshka) tayyorlaganda ishlatiladi — hook, muqova, majburiy gaplar, Telegram belgili suzuvchi @ArzonMarketim_bot, ovoz, yozuvlar, musiqa va montaj usullari. Uzum karta reklamalariga va guruh logotipi videolariga TEGISHLI EMAS.
---
# Mahsulot videosi: majburiy ro'yxat

**Uzum karta reklamalariga tegishli emas.** «Gurlan E'lonlari» videolariga ham (belgi va ovoz qo'yilmaydi).

## A. Har safar bo'ladi (bittasi yo'q bo'lsa video tayyor emas)
1. **Hook** — birinchi 3 soniyada muammo yoki savol: ovozda ham, katta yozuvda ham.
2. **Muqova** — har video uchun alohida, bosishga undaydigan rasm: 2–5 so'zli yirik yozuv, bitta kuchli kadr. Videodan shunchaki kadr olinmaydi.
3. **«Uyingizgacha yetkazib beriladi»** — ovoz va yozuv.
4. **«Mahsulotni qo'lingizga olganda to'laysiz»** — ovoz va yozuv.
5. **CTA** — «Buyurtma uchun video ostidagi tugma orqali ism va raqamingizni qoldiring».
6. **Suzuvchi belgi** — oldida **Telegram belgisi**, keyin `@ArzonMarketim_bot`. Boshidan oxirigacha **butun ekran** bo'ylab suzadi, faqat pastda emas. Tayyor kod: `scripts/belgi.py`.
7. **Narx** — boshidan ko'rinib turadi (hook paytida yashirish mumkin). Eski narx va chegirma faqat haqiqiy bo'lsa.

## B. Ovoz
- Qahramonlar ekranda **gapirmaydi**, faqat hikoyachi.
- ElevenLabs, model `eleven_v4`, o'zbek ayol ovozi **Dilzoda**. Ovoz ID har safar `creative_list_voices` dan olinadi.
- **Ishlatilmaydi:** Microsoft Madina («robot kabi»), Gemini ovozi. vidIQ ovoziga pul to'lanmaydi.
- Ohang jo'shqin, tez; gaplar orasidagi bo'sh joylar kesiladi.
- Sonlar matnda so'z bilan yoziladi. Avval dialog egasiga ko'rsatiladi (o'zi «tayyorla va yoq» demagan bo'lsa).
- Berilgan videoda gapirayotgan odam bo'lsa va ovoz mos kelmasa — ovozi olinmaydi, faqat kadrlari.

## C. Montaj usullari
- 1080×1920, 30 kadr/s, 35–55 s. Kadr 1,5–3,5 soniyada almashadi.
- Yozuvlar ovozga so'zma-so'z mos (ElevenLabs qaytargan so'z vaqtlari): 2–3 so'zdan, aytilayotgan so'z sariq.
- Shriftlar: Unbounded (sarlavha), Manrope (matn). Yozuv ostiga yarim shaffof fon.
- Harakat: yengil zoom, kadr almashganda whoosh, narx/raqam chiqqanda pop yoki ding, sakrab chiquvchi (spring) yozuv.
- Musiqa ovoz paytida pasayadi (sidechain); jami taxminan −14…−15 LUFS, cho'qqi −1 dB dan past. Faqat reklama uchun ruxsatli musiqa.
- Mahsulot haqiqiy kadrlarda ko'rsatiladi. Bozor bergan videodagi begona logo va yozuvlar kesiladi yoki yopiladi. Mahsulotda yo'q xususiyat aytilmaydi.
- Kinetik uslub (egasiga yoqqan): neon nurli, qiya, «marmelad»dek bilqillaydigan 3D harflar; suzib yuruvchi yorug' nuqtadan yozuv paydo bo'ladi, harakat ovozdagi so'zga mos.
- Flow/Veo uchun prompt: qahramon gapirmaydi, ekranda yozuv yo'q, 8–15 soniyalik bo'laklar. Kelgan videoda noto'g'ri harakat qilingan kadr ishlatilmaydi.
- Ekran yozuvi/qo'llanma videosida strelka va ramka faqat kerakli tugmada bo'ladi.
- Namuna kodlar: `scripts/namuna_montaj.py` (kadrlar), `scripts/namuna_ovoz.py` (ovoz, musiqa, effekt). Yo'llar va vaqtlar har video uchun almashtiriladi.

## D. Yuborishdan oldin tekshiruv
1. `python3 scripts/tekshir.py video.mp4 varaq.jpg` — o'lcham, davomiylik, balandlik va kadrlar varag'i.
2. Varaqni **ko'zdan kechirish**: Telegram belgisi bormi, belgi turli joyda suzyaptimi, yozuv yozuvni yopmaganmi, imlo to'g'rimi.
3. A ro'yxatining 7 bandi bittalab belgilanadi va egasiga qisqa aytiladi.
4. Muqova alohida fayl qilib yuboriladi. Yoqish — `arzon-reklama-yoqish` bo'yicha.
