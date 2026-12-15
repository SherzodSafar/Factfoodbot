# Arzon Market — loyiha xotirasi (Claude uchun)

Yangi sessiyada shu faylni o'qib, ishni davom ettiring. Bu faylga **hech qanday maxfiy qiymat yozilmaydi** (kalit, token, parol, cookie, session, webhook k=).

## Egasi va uslub
- Sherzod — Sybozor CPA hamkori (hamkor ID 102732 «Ayolimning oqimi», 47911). Telefondan ishlaydi, o'zbek lotinida yozadi.
- Javoblar QISQA bo'lsin; ishni o'zim (Claude) bajaraman, foydalanuvchiga qo'l mehnati qoldirmayman.
- Commit xabarlarida model nomi yozilmaydi.

## Qat'iy qoidalar (buzilmaydi)
- Maxfiy qiymatlar hech qayerga yozilmaydi: faylga, commitga, chatga.
- Bot PHP kodi GitHub repoga commit qilinmaydi (faqat serverda).
- Panel paroli mantiqiga tegilmaydi. Serverdagi `messages/` va `logs/` ga hech qachon tegilmaydi.
- Sybozor userbot — FAQAT O'QISH, Sybozor guruhiga yozilmaydi.
- Boshqa loyihalarga (chipta2 va b.) so'ralmasa tegilmaydi; boshqa botlar to'xtatilmaydi.
- Server boshqa bloklangan saytlarga proksi qilinmaydi; PO-token / bot-check aylanib o'tilmaydi.
- Pul sarflaydigan yangi narsa (reklama yoqish, byudjet oshirish) — foydalanuvchi roziligi bilan.
- Chatga yuborilgan kalit ishlatilmaydi — Environment → Сетевые секреты orqali saqlanadi.

## Server (MyXvest)
- Deploy API: `deploy.php`, `X-Deploy-Key: x` sarlavhasi (haqiqiy kalitni proksi qo'yadi — hech qachon yozilmaydi).
  - O'rnatish: `-F action=install -F target=market -F note=… -F zip=@d.zip`
  - O'qish: `--data-urlencode action=read --data-urlencode target=market --data-urlencode path=FILE` → JSON (b64/data).
- Diagnostika: `market/claude_diag.php` (deploy_key.json hash tekshiruvi bilan). Ishdan keyin DOIM stub'ga qaytariladi: `<?php http_response_code(404);`
- Targetlar: `market/` (Arzon Market bot @ArzonMarketim_bot + Mini App + sayt), `chipta2/` (ChiptaRadar — tegilmaydi).
- Har daqiqalik `cron.php` → `tgt_cron()` (targetolog), avtopost, IG, Saytbot hisobot, CAPI.

### Asosiy kutubxonalar (market/)
- `tgt_lib` — Meta API (`tgt_meta`), `tgt_read/tgt_write` (tgt_data/*.json), `tgt_products()` = reklama reestri, `tgt_cfg()['usd_uzs']`.
- `sy_lib` — Sybozor buyurtmalari (`sy_orders`), `sy_econ`, `sy_sid_of`, CRM CAPI (`sy_capi_tick` → «Sybozor CRM» dataset).
- `ad_lib` — `ad_form($p,$n,'a')` lid forma yaratadi va xaritaga qo'shadi; `ad_build_new` — reestr yozuvi formati.
- `be_lib` — zararsizlik (`be_rate` → delivery eff). Zararsiz CPL = komissiya × delivery / usd_uzs.
- `act_lib` — Saytbot kunlik hisobot (Meta 💰 / Bepul 🆓 alohida).
- `tgt_plus` — tavsiyalar (`tp_candidates`, reestrdagi sybozor_id lar o'tkazib yuboriladi).
- `capi_lib` — **Sayt → Meta CAPI** (15.12 qo'shildi): buyurtmada server Lead (event_id brauzer bilan bir xil, sha256 telefon/ism, fbp/fbc, IP, UA); cron 15 daqiqada sayt lidlarini Sybozor buyurtmalari bilan bog'lab, «delivered» → Purchase. Log: `post_data/capi.log`.
- Data kanal kreativlari: `post_data/raw.json` → `st_get($y['tg'], $file)` (store_lib).
- Musiqa: serverda `post_data/music/m1–m4.m4a`; Freesound API (CC0 filtri bilan) — kalit Environment'da saqlangan.

### 👩‍💼 Malika — saytdagi AI sotuvchi (15.12)
- Fayllar (market/): `malika.js` (suzuvchi personaj + chat oynasi), `malika.php` (API: `?a=cfg`, POST `chat`/`ev`, `?a=stats` — faqat admin qurilmasi), `malika_lib.php`, `malika_tick.php` (cron.php fonda ishga tushiradi, lock bilan).
- Ulangan: `index.php` va `product.php` da track.js dan keyin `<script src="malika.js?v=1" defer>`. Yangi sahifaga ham shu qator qo'shilsa — u yerda ham suzadi.
- Rasmlar: data-kanal «🎞 Xom» tg135–tg148 (tg149 — poza varag'i). Server o'zi oladi (st_get), GD bilan fonini olib → `malika/f/<poza>.webp` (base, blink, talk, wave, wave_t, stop, stop_t, point, point_t, listen, think, thumb, laugh, sorry). Deploy API webp/png qabul qilmaydi — shuning uchun server yasaydi. Qayta yasash: `malika/f/*.webp` ni o'chirish.
- Ovoz: serverda edge-tts (`python311 -m pip install --user edge-tts`), uz-UZ-MadinaNeural. Iboralar (salom/tong/kech/qaytdi/rahmat/slaydlar) + har bir sotuvdagi mahsulot ta'rifi (Gemini 2–3 gap + aniq narx) → `malika/v/*.mp3`; indeks `post_data/malika_voice.json` (lab sinxroni uchun 50 ms balandlik konverti `e`). Mahsulot nomi/tavsifi/narxi o'zgarsa — qayta ovozlanadi.
- Suhbat: Gemini (flash-lite → flash), faqat katalogdagi mahsulotlar, JSON javob → slaydlar. IP ga soatiga 40 savol. Jurnal: `post_data/malika/chat-KUN.jsonl`, hodisalar `ev-KUN.jsonl`, xatolar `err-KUN.jsonl`.
- Xulq: ekran bo'ylab sekin suzadi (ko'proq chetlarda), tugma/forma/qidiruv ustiga tushmaydi, aylantirishda xiralashadi, maydonga yozilganda yashirinadi, sudrab qo'yish mumkin, «–» bilan chetga yig'iladi. Ovoz faqat bosilganda.
- A/B: `post_data/malika_cfg.json` → `{"ab":50,"on":true}` (ko'rinish ulushi %). Guruh localStorage `am_ml_g`; `?malika=1/0` majburlaydi. Malika bilan muloqot qilgan va boshqa ref'i yo'q bo'lsa → buyurtma `ref=ai`. Statistika: `malika.php?a=stats` (A/B: tashrif, ochdi, yozdi, buyurtma, Malika orqali).

### Reestrga mahsulot qo'shish (yangi reklama yoqilganda)
`$P['p'.$pid] = ['nomi','komissiya','delivery','campaign','sotuvda'=>true,'pid','adset','forms'=>[...],'ads'=>[...],'new'=>true,'aud','created','stream'=>'a']` + `be_rate` bilan delivery/del_info → `tgt_write('products',$P)`.

## Meta
- Reklama hisobi 1459228701242722; Page 1296090020256417; IG 17841434300629237.
- Datasetlar: «Arzon Market Sayt» piksel 29578751258461540 (sayt); «Sybozor CRM» 4590633811216075; «CRM (Targenix)» 1630192338547843.
- MCP: draft rejim → ads_activate_entity (publish_as_active). Video: create_upload_url → curl rupload → finalize → ready bo'lguncha kutish.
- Lid formasi kampaniyalari: OUTCOME_LEADS, LEAD_GENERATION, ON_AD, UZ, Advantage+ auditoriya.

## Faol testlar (15.12)
| Mahsulot | Kampaniya | Byudjet | Qoida |
|---|---|---|---|
| Old oyna soyabon (lobovoy), sid 93, pid 1790000093 | 120258024669900012 | $3/kun | ~$5 dan keyin CPL > $0.25 → to'xtatish (bot BE $0.23) |
| Chexol 6×10, sid 112, pid 1790000112 | 120258026598290012 | $5/kun | 3 kun ichida CPL > $0.25 → to'xtatish |
| 6×7 sayt sinovi (sayt formasi, piksel LEAD) | «Brezent 6x7 — SAYT sinovi» | — | CAPI qo'shildi 15.12; 1–2 haftada CPL ni forma bilan solishtirish |
| 6×7 «narxli video v2 (alohida)» | 120257973719020012 | $10 | dizayn 1–4 qo'shilgan; «montaj v2 (forma)» o'chirilmasin (foydalanuvchi so'rovi) |

## Rejalashtirilgan tekshiruvlar
- ~22.12 — Malika A/B natijasi (`malika.php?a=stats`): B guruh konversiyasi A dan yuqorimi; chat jurnalidan noto'g'ri javoblarni ko'rish.
- 16.12 — avto zaryadlovchi tekshiruvi (BE $0.43, bot hisobi).
- 19.12 — sayt formasi vs Meta formasi solishtirish.

## Javob kutilayotgan savollar
- 17.12 da ikkita 6×7 kampaniyani birlashtirish.
- 5×8 (sotuvda yo'q) ni sayt/Mini App'dan yashirish.
- Ko'rpacha 399k kampaniyasini (120257652369840012, PAUSED) yoqish.

## Video uslubi
- Suzuvchi belgi: Telegram ko'k doira + «@ArzonMarketim_bot» (oq/qora chiziq yoki och fonda to'q yozuv), ekran bo'ylab sin-harakat. Yashil logo EMAS.
- Ovoz: edge-tts uz-UZ-SardorNeural; orqa musiqa ovoz paytida pasayadi (sidechain), loudnorm -14 LUFS.
- Faqat CC0 musiqa (reklama uchun).

## Sessiyalardan foydalanish
- Har yirik ish uchun yangi sessiya; boshida «docs/ARZON_MARKET.md ni o'qi» deyiladi.
- Ish tugagach shu fayl yangilanadi (yangi ID'lar, qoidalar, natijalar).
