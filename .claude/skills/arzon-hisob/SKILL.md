---
name: arzon-hisob
description: Arzon Market raqamlarini to'g'ri hisoblash — lidlar soni, lid narxi, manbalar (Meta forma, sayt reklamasi, istoriya, Aktual, Direct, guruh, bot), yetkazilish foizi, zararsiz narx, foyda va kartaga tushgan to'lovlar. Reklama holati, tahlil, hisobot, "qancha lid", "qaysi manbadan", "foyda qancha" kabi HAR QANDAY savolga raqam aytishdan OLDIN o'qiladi.
---
# Arzon Market: hisoblash qoidalari

Egasining asosiy talabi: **adashmasdan ma'lumot berish**. Tekshirilmagan raqam aytilmaydi, aytilsa «tekshirilmagan» deb yoziladi. Har raqam yonida sana va soat bo'ladi. Javob qisqa, o'zbekcha.

## 1. Lid soni: ikki marta sanalmasin
Serverimiz har forma lidini CAPI orqali Metaga qaytarib yuboradi. Shuning uchun Metaning umumiy `lead` maydonida bitta odam ikki marta turadi: forma lidi + pixel signali.

| Reklama turi | Qayerdan olinadi | Olinmaydi |
|---|---|---|
| Forma kampaniyasi | `onsite_conversion.lead_grouped` | `lead`, `offsite_conversion.fb_pixel_lead` |
| Sayt kampaniyasi | `leads.json` dagi `ref` bo'yicha son | `lead`, `lead_grouped` (adashgan 1 ta tushishi mumkin) |
| Butun akkaunt | forma (`tgt_leads`) + sayt (`tgt_site_leads`) | umumiy `lead` |

- Botda tayyor: `tgt_leads($actions)` kampaniya darajasida ikkala turni ham to'g'ri beradi.
- Sayt kampaniyasida Meta soni `leads.json` dan bir oz farq qiladi (atributsiya kuni boshqa). Asos — `leads.json`. Istisno: 28.12 soat 14:00 dan oldingi `leads.json` to'liq emas (quyida).
- Tezkor tekshiruv: forma kampaniyasida `lead` ≈ 2 × `lead_grouped` bo'lsa, `lead` ishlatilgan bo'lsa — xato.

## 2. Manbalar: har biri alohida
Yagona ro'yxat botda: `sy_lib.php` → `SRC_ALL`. Buyurtma manbasi: `sy_src_map()[order_id]['r']`. Yig'ma: `att_split($from,$to)`, matn: `att_split_text()`.

| Guruh | Kalit | Ma'nosi |
|---|---|---|
| Meta forma | `forma` | Meta ichidagi forma |
| Sayt reklamasi (pullik) | `sayt` | `ref` «fb» bilan boshlanadi |
| Reklama izidan (pullik reklama tufayli) | `ig_ad` | reklama ostidagi izohdan Direct'ga o'tgan |
| | `fk` | forma to'ldirib, 7 kun ichida saytdan ham olgan |
| | `mt` | Meta reklamasidan saytga o'tgan, belgisi yo'q |
| Bepul | `ig_st` / `ig_ak` | istoriya (24 soatgacha) / Aktual |
| | `ig_ps` / `ig_dm` | oddiy post yoki eski istoriya / Direct'ga o'zi yozgan |
| | `ig` / `igd` | profildagi havola / Direct'da yuborilgan havola |
| | `gr` / `bc` / `fw` | guruh posti / bot shaxsiy xabari / uzatilgan post |
| | `ai` / `bot` / `web` | sayt yordamchisi / botga o'zi kirgan / saytga o'zi kirgan |
| Noaniq | `ig_x`, `nomalum` | manbasi yozilmagan |

- «Reklama izidan» **bepulga qo'shilmaydi**.
- Forma va sayt natijasi hech qachon aralashtirilmaydi: yetkazilish foizi ancha farq qiladi (11–24.12: 6×7 forma 7,1%, sayt 18,9%).
- Noaniqlar o'z qatorida ko'rsatiladi, boshqa manbaga qo'shib yuborilmaydi.
- Ma'lumot chegarasi: Direct qaysi postdan kelgani 16.12.2026 dan, sayt belgilari 28.12.2026 soat 14:00 dan to'liq. Undan oldingi reklamasiz sayt lidlarining bir qismi `leads.json` da yo'q (sababi aniqlanmagan) — o'sha davr uchun «bepul» soni kam chiqadi, buni aytish kerak.
- Admin paneldan lid o'chirilsa, uning manbasi ham yo'qoladi.

## 3. Yetkazilish foizi va zararsiz lid narxi
- Buyurtma ~10 kunda yopiladi. Oxirgi 5–10 kun foizga kirmaydi.
- Zararsiz narx ($) = komissiya × **o'sha manbaning** yetkazilish foizi ÷ dollar kursi (Markaziy bank, o'sha kungi).
- Sayt reklamasi forma foizi bilan baholanmaydi va aksincha.
- 30 tadan kam buyurtma — «kam ma'lumot» deb yoziladi, xulosa qilinmaydi.
- Bugungi tugamagan kun bilan byudjet qarori qilinmaydi: ertalab lid qimmat, kechga arzonlashadi. Asos — oxirgi 3 to'liq kun.

## 4. Kartaga tushgan to'lovlar
- Sybozorda «yechildi» deb turgan summa kartaga tushmaguncha **tushdi deb hisoblanmaydi**. Uzcard botiga shu summaga teng kirim kelsa — tushgan.
- Kartaga tushgan har pul Sybozorniki emas: doimiy to'lovchi manba yoki summa tengligi bilan ajratiladi.
- Solishtirish asosi: Sybozor yechishlar tarixi va Uzcard botidagi kirimlar. Bizning bot ko'rsatkichi asos emas.

## 5. Uzum karta reklamasi
- Mahsulot reklamasidan butunlay alohida hisoblanadi.
- Bot skrinshotidagi raqam o'zining «yangilangan» vaqtiga tegishli. Mini App jami shu raqamga teng bo'lishi shart.

## Javobdan oldin tekshiruv
1. Lid soni qaysi maydondan? (1-jadval)
2. Manbalar aralashmaganmi? Noaniqlar alohidami?
3. Forma foizi saytga ishlatilmadimi?
4. Sana va soat yozildimi?
5. Oldingi aytilgan raqam bilan farq bo'lsa — sababi aytildimi?
