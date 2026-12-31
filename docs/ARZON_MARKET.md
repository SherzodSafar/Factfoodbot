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
- `att_lib` — **Kuzatish (atributsiya)** (15.12): reklama ref'i (fbsayt…) bilan kelgan odamni telefon (oxirgi 9 raqam) bo'yicha 7 kun kuzatadi: asosiy / cross (boshqa mahsulot) / qaytgan buyurtmalar, ikki xil CPL (asosiy vs hammasi), Sybozor statuslari. Har kuni 00:xx da botga 7 kunlik hisobot. Xarita: `tgt_cfg('att_ads')`, standart `fbsayt → 6×7`. `post_data/att_people.json` (60 kun).
- Data kanal kreativlari: `post_data/raw.json` → `st_get($y['tg'], $file)` (store_lib).
- Musiqa: serverda `post_data/music/m1–m4.m4a`; Freesound API (CC0 filtri bilan) — kalit Environment'da saqlangan.

### Targenix (yangi reklama yoqilganda — DOIM)
- Yangi forma bilan reklama tayyorlanganda, yoqishdan OLDIN botga `ad_tgx_msg($fid,$key)` xabarini yuborish (botdagi bilan bir xil: forma nomi, mahsulot, oqim kodi `102732.2.<sybozor_id>.1.1`, «🔗 Targenix'ni ochish» va «✅ Targenix'ga uladim» tugmalari). Foydalanuvchi o'zi ulaydi.
- Targenix formaga to'g'ridan-to'g'ri ulanadi (Facebook Lead Ads) — mahsulot webhook'i shart emas. Ulanmagan formali kampaniya yoqilmaydi (lidlar Sybozor'ga bormaydi).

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
| Aqlli inkubator, sid 86, pid 1790000086 (599k, kom. 80k) | 120258034779870012 (guruh 120258034847450012; reklamalar A 120258034921570012, B 120258034921560012; forma 960130250386988) | $5/kun | 3 kun; CPL > $0.40 → yomon videoni/testni to'xtatish (BE ≈ $0.39) |
| 6×7 sayt sinovi (sayt formasi, piksel LEAD) | «Brezent 6x7 — SAYT sinovi» | — | CAPI qo'shildi 15.12; 1–2 haftada CPL ni forma bilan solishtirish |
| 6×7 «narxli video v2 (alohida)» | 120257973719020012 | $10 | dizayn 1–4 qo'shilgan; «montaj v2 (forma)» o'chirilmasin (foydalanuvchi so'rovi) |
| Shaffof yomg'ir brezent 3×5, sid 121, pid 1797404769 (199k, kom. 40k) | 120258050989340012 (guruh 120258050991310012; reklama 120258050999820012 — video tg153; 16.12 dan 2-reklama 120258060521800012 — Sybozor guruhi 45441-video, ikkala o'lcham narxi ekranda (eski 120258060163160012 to'xtatilgan); 19.12 dan 3-reklama 120258108982290012 — guruh 45475-video, narx tepada butun video + oxirida banner (kreativ 1154587474036562); forma 1199668872526244; ikkalasida bot belgisi) | $5/kun | 3 kun; CPL > $0.36 → to'xtatish (bot BE $0.356) |
| Uzum karta referal (traffic, havola bosish, moliyaviy toifa) | 120258051558680012 (guruh 120258051562400012; 16.12 dan faol: 120258060163060012 (tg155) va 120258060163090012 (tg154) — o'z profil, strelkalar «yana 1» va «Uzum karta» havolasiga; to'xtatilgan: 120258051583870012, 120258059805970012, 120258059805960012) | $10/kun (20.12) | 1 karta = 20 000 so'm (BE $1.62/karta, ~$0.020/bosish). 16–20.12: $16.42 → 23 karta (475k−15k=460k), bosish→karta 1.23%. Karta > 14k so'm → byudjet pasaytirish, > 20k → to'xtatish. Limit tugasa oila havolalari bilan davom (foydalanuvchi qarori) |
| Quyoshli tashqi kamera (WiFi), sid 123, pid 1797584770 (369k, kom. 40k) | 120258106859920012 (guruh 120258106860050012; reklama 120258106860320012 — Sybozor guruhi 45474-video + doimiy narx; forma 1534160825484624) — 19.12 yoqildi (webhook'lar ulangan) | $5/kun | 3 kun; CPL > $0.41 → to'xtatish (bot BE $0.413) |
| Chexol 3×5 v6 (chizma + real, 16.12) | «Chexol» 120256435677820012, guruh 120256435677830012; reklama 120258049786460012, video 2682593035538800, forma 3914956861979965 | kampaniya byudjeti | eski «26.11 12:30» (CPL $0.33, BE ~$0.34) bilan solishtirish; 3–4 kunda yaxshirog'i qoladi |

## Rejalashtirilgan tekshiruvlar
- 16.12 — avto zaryadlovchi tekshiruvi (BE $0.43, bot hisobi).
- 19.12 — sayt formasi vs Meta formasi solishtirish.

## Javob kutilayotgan savollar
- 17.12 da ikkita 6×7 kampaniyani birlashtirish.
- 5×8 (sotuvda yo'q) ni sayt/Mini App'dan yashirish.
- Ko'rpacha 399k kampaniyasini (120257652369840012, PAUSED) yoqish.

## AI sotuvchi personaj (reja, yangi sessiyada)
- Bosh sahifada (buyurtmadan keyingi redirect bilan ham) paydo bo'ladigan «Malika»: rasm almashtirish animatsiyasi (nafas, ko'z yumish, audio bo'yicha og'iz, pozalar), Gemini chat, mahsulot slaydlari, A/B (ref=ai).
- Ovoz: serverda edge-tts ishlamaydi (Python 3.6) → salomlashuv va mahsulot pitchlari oldindan ovozlanadi; dinamik javoblar matn.
- Personaj rasmlari data kanalda tg135–tg149 (15.12 yuklangan).

## Video uslubi
- Suzuvchi belgi: Telegram ko'k doira + «@ArzonMarketim_bot» (oq/qora chiziq yoki och fonda to'q yozuv), ekran bo'ylab sin-harakat. Yashil logo EMAS.
- (Eski, 15.12: edge-tts Sardor. Hozirgi ovoz, muqova va majburiy gaplar: `.claude/skills/arzon-video`.) Orqa musiqa ovoz paytida pasayadi (sidechain), loudnorm -14 LUFS.
- Faqat CC0 musiqa (reklama uchun).
- Doimiy narx yozuvi (tepada qizil «599 000 so'm») + oxirida qizil narx banneri; aytilayotgan gaplar yozuv bo'lib chiqadi.
- Buyurtma CTA ovozi kerak bo'lsa: saytdagi mahsulot videolaridan olish. Ovoz jinsini F0 bilan emas, QULOQ/ishonchli usul bilan tekshirish — 15.12 da 6×7 videosidagi (ed/in/a.mp4) ovoz «ayol» deb olingan, aslida ERKAK chiqdi. Keyingi safar ayol ovozi talab qilinsa, aniq tasdiqlash kerak.

## Sessiyalardan foydalanish
- Har yirik ish uchun yangi sessiya; boshida «docs/ARZON_MARKET.md ni o'qi» deyiladi.
- Ish tugagach shu fayl yangilanadi (yangi ID'lar, qoidalar, natijalar).

## Saytda bir raqamdan bir necha mahsulot
- webhook.php har mahsulotni o'z Sybozor webhook'iga alohida yuboradi (ism + to'liq telefon). 25.11–15.12: 17 ta ko'p mahsulotli tashrif, 2-3-mahsulotlarning 17/24 tasi komissiyali tushgan, 2 tasi «Amount 0» (o'xshash mahsulot: chexol 5×8→6×10, ko'rpacha 1→2 kishilik — Sybozor takror deb hisoblaydi), 5 tasi kanalda topilmadi.

## Reja: Instagram aktuallari (Chrome kengaytmasi orqali, keyinroq)
- Har kategoriya uchun bitta aktual, nomi saytdagi kategoriya bilan bir xil: Avto tovarlar (15), Elektronika va gadjetlar (7), Oshxona anjomlari (7), Uy-ro'zg'or (8), Hovli va dam olish (14), Asboblar (11), Yoritish (3), Salomatlik va massaj (3), Kiyim va aksessuarlar (3), Bolalar uchun (1), Oziq-ovqat (1) — 16.12 holatiga 77 ta sotuvdagi mahsulot.
- Ichida: har mahsulot uchun 1 istoriya — rasm + narx + mahsulot sahifasiga havola stikeri (havola stikeri API'da yo'q → Chrome kengaytmasi / qo'lda).
- Alohida aktual: «Uzum karta» (https://b.2u.uz/ref?c=50&a=Vvsv9b87RR).
- Biz tayyorlaydiganlar: istoriya kadrlari (1080×1920) va bir xil uslubdagi muqovalar.
- Uzum reklamalari: Instagram izohlari API orqali o'chirildi (16.12, uchala reklama); Facebook izohlarini API orqali o'chirib bo'lmaydi.

## 17.12 yangilanishlar
- Elektr ko'rpacha: Sybozor guruhidagi yangi kreativga (17.12) ikkala narx (1 kishilik 150×70 — 199 000; 2 kishilik 180×150 — 399 000) butun video davomida yozildi. Kampaniya «Elektr Ko'rpacha - ayol» (120257337677130012), ad set 120257337678320012 ga yangi reklama 120258072710210012 qo'shildi (forma 1129692386111846). IG izohlari reklama tasdiqlangach o'chiriladi.
- Yordamchi (Mini App AI): Gemini band bo'lsa keyingi modelga o'tadi — flash-lite-latest → 3.5-flash-lite → 3.1-flash-lite → flash-latest (ai_lib, ig_lib, malika_lib).
- ChiptaRadar: temir yo'l sayti yangi anti-bot tekshiruvi (RISK_FLOW_REQUIRED) qo'ydi; aylanib o'tilmaydi. Bot 30 daqiqa kutib qayta urinadi, foydalanuvchiga tushunarli matn ko'rsatadi, KZ yo'nalishlari ishlayveradi.

### 24.12 — kreativlar va guruh postlari
- **Suv belgisi qoidasi:** @ArzonMarketim_bot yozuvi videoning butun yuzasi bo'ylab yuradi (tepadan pastgacha, chapdan o'ngga); faqat bir chetda turmasin.
- Yangi videolar (ElevenLabs ovozi, yangi muqova) mavjud kampaniyalarga qo'shildi: kamera 120258173789260012, chexol 3×5 120258173790560012, brezent 6×7 120258173791580012. Byudjet o'zgarmagan, formalar eski.
- `kr_lib.php`: `kr_ins()` — reklama bo'yicha oxirgi 14 to'liq kun sarfi/lidi (4 soatda bir); `kr_rank($pid)` — mahsulotning faol reklama videolari, eng arzon lid birinchi (kamida `KR_MIN`=20 lid); `kr_pick()` — navbat: eng yaxshisi ↔ qolganlari.
- Guruhga mahsulot posti va jamlanma shu videoni oladi (`pst_ad_video`); mahsulotning faol reklamasi bo'lmasa — odatdagi media.
- Botda «🎬 Kreativlar»: avval kampaniya tanlanadi, keyin Data kanaldagi postlarga havolalar; fayl faqat «📥 chatga yuborish» bosilganda keladi.

### 25.12 — yechish jarayoni va karta solishtiruvi
- **Muammo:** Sybozor ba'zan to'langan summani «yechish jarayonida»dan olib tashlamaydi, bot kutilayotgan pulni ortiqcha ko'rsatardi.
- **QOIDA (25.12 kechqurun, egasining talabi):** pul faqat KARTAGA tushganda «yechilgan» bo'ladi va Moliyaga kirim yoziladi. Sybozor «to'landi» deb yopishi kirim emas.
- `sc_lib.php` holati `sy_card.json`: `wait` (kartaga tushishi kutilayotganlar), `stuck` (kartaga tushgan, Sybozor hali «jarayonda» deydi), `free` (mos kelmagan kirimlar). Kirim kutilayotgan summalar yig'indisiga teng bo'lsa (±1 500), yopiladi; bo'lingan to'lovlar qo'shib solishtiriladi; xabari kelmagan kirim karta qoldig'idan topiladi.
- Ogohlantirish: Sybozor yopganidan 1 soat keyin kartada kirim bo'lmasa — 🚨; ish kunlari 18:00 dan keyin kutilayotgan pul uchun kunlik ⏰; karta 3 soat o'qilmasa — ⚠️. «✅ Bu pul menga tushgan» tugmasi (`tgt:scpaid`) qo'lda yopadi.
- **Tarix 13.11–25.12:** 11.12 to'lovining xabari kelmagan, lekin qoldiq oshgan (tushgan). Sybozorning yechish ro'yxati bilan solishtirildi: 15.12 da +92 000, 16.12 da +2 424 000 ko'p tushgan (14.12 to'lovi takror yuborilgan ko'rinadi, 136 000 so'rov esa tushmagan ko'rinadi — taxmin). 25.12 da 1 271 000 tushmagan. Moliyaga `sy-fix-*` yozuvlari kiritildi: takrorlar chiqarildi, ortiqcha pul «Sybozor ortiqcha to'lovi» toifasida. Admin javobi kutilmoqda.
- **24.12 da tushmagan 1 271 000 so'm (29.12 egasi so'rovi):** 102732 — 1 119 000, 47911 — 152 000. Sybozor «to'landi» degan, kartada kirim yo'q. Egasi kutilayotgan ro'yxatdan olib tashlashni so'radi: botda (Balans, Umumiy hisob, eslatmalar) KO'RSATILMAYDI, `sy_card.json` ichida `arx` da turadi, tushgan pul deb ham hisoblanmaydi. Egasi so'rasa yoki shu masala ochilsa, eslatish kerak.
- Tekshirish: ochiq so'rov bor paytda 13:00–18:00 da har 10 daqiqa, 8:00–22:59 ning qolgan qismida soatiga bir marta. Karta xabarlari faqat o'qiladi. Holat: `tgt_data/sy_card.json`; `sy_balance.json` xom holicha qoladi, ko'rsatishda `sc_fix()`.
- Uzum: yangi havolalar bitta kampaniyada (120258051558680012) parallel yoqiladi, har havolaga alohida sarf chegarasi va klik chegarasi (2 sent).
- Kamera: 2 turi bor — Wi-Fi va SIM-karta (4G), narxi bir xil; 28.12 gacha reklamada ikkalasi aytilardi.

### 26.12 — Uzum reklamasi to'xtatildi
- Uzum taklif havolalarini reklama qilish, guruh yoki ochiq sahifaga qo'yish aksiya ofertasida taqiqlangan (2.12, 2.17-band). Reklama, guruh avtoposti va izoh yordamchisi o'chirilgan. Bankning yozma ruxsatisiz qayta yoqilmaydi; yuqoridagi «yangi havolalar parallel yoqiladi» qoidasi bekor.

### Foydali saytlar
- https://promokodlar24.uz/ — Uzum Market promokodlari va chegirma kodlari (foydalanuvchi tavsiyasi; kodlar ishlashi tekshirilmagan). Uzum Market'dan xarid oldidan qaraladi.

### Reklama izohlari
- Uzum izoh yordamchisi 29.12 da egasi so'rovi bilan QAYTA YOQILDI (`tgt_data/uzk.json` on=true, auto=true: yoniq Uzum reklamalari o'zi qo'shiladi, 3 daqiqada bir tekshiradi, Targenix'ning noto'g'ri «Directga yozdik» javobini o'chiradi). 6 ta e'tirozli izoh yashirilgan, id lari `uzk_hid.json` da (qaytarsa bo'ladi).
- Uzum reklama matnini rasmiy tarifga moslash 30.12 ga qoldirilgan: naqd 10 mln (Uzum bankomati) + 2 mln (boshqa, shart bilan); Humo/Uzcard'ga 2 mln gacha bepul, keyin 0,2–0,9%; mikroqarzni kartaga o'tkazish 5%.
- Tunda reklama o'chirilmaydi: 15–28.12 da 00–06 lid $0.36 (o'rtacha $0.34), yetkazilish 13,6% (o'rtacha 12,4%).
- Mahsulot reklamalarida Instagram izohlari DOIM OCHIQ turadi (foydalanuvchi, 26.12). Yangi reklama yoqilganda izoh yopilmaydi; `is_comment_enabled` tekshiriladi.

### 27.12 — sayt reklamasini toza hisoblash
- Sayt reklamasi buyurtmalari `leads.json` dagi `ref` bo'yicha ajratiladi: `fbsayt` (6×7), `fbchexol`, `fbakkum` — pullik; bo'sh yoki `ig` — bepul. Telefon + vaqt orqali Sybozor buyurtmasiga ulanadi. Bepul manba qo'shilmaydi.
- 6×7, 19–22.12: sayt 83 lid, 11 yetkazilgan; Meta forma 251 lid, 13 yetkazilgan (27.12 holati).
- 27.12: 6×7 qiziqish sinovi va arra to'xtatildi, akkumulyator $12 → $14.
- **Hamma mahsulot uchun:** yetkazilish ulushi uch manbada ALOHIDA hisoblanadi — Meta forma · sayt reklamasi (pullik) · bepul; aniqlanmagani «manbasi noaniq». Aralashtirilmaydi. Kod: `att_lib.php` → `att_split()`, `att_split_text()`; har kecha botga yuboriladi (oxirgi 5 kun olinmaydi).
- Kamera WiFi sayt sinovi 27.12 yoqildi: kampaniya 120258213748410012, `ref=fbkamera`, $10/kun.
- **Muqova qoidasi:** har bir yangi reklama alohida ishlangan, e'tibor tortadigan muqova rasmi bilan yuklanadi. Ishlab turgan reklamaning rasmi almashtirilmaydi va o'sha guruhga yangi reklama qo'shilmaydi (o'rganish qaytadan boshlanadi) — yangi muqova yangi reklama ochilganda qo'yiladi.
- Uzum sahifasi (mini app): botdagi jami bonus karta soni × 20 000 dan farq qilsa, farqi «do'stlar va boshqa» (q) ga yoziladi, jami botdagi bilan bir xil bo'lishi shart.
- 28.12: Wi-Fi 4 kamerali videoregistrator (sid 129, pid 1798437909, 269k, kom. 40k) sayt sinovi: kampaniya 120258223577440012, guruh 120258223579280012, reklama 120258223593610012, `ref=fbreg`, $5/kun, Sybozor guruhi 45542-video montajsiz + alohida muqova («AYB KIMDA? KAMERA ISBOTLAYDI!»).
- 28.12: akkumulyatorga hikoyachi ovozli yangi video qo'shildi (ElevenLabs, 39 s): reklama 120258227971400012, mavjud guruh 120257123922320012, forma 1765721445565127, byudjet $14 o'zgarmagan, muqova «O'T OLMAYAPTIMI? USTA CHAQIRMANG!». Eski reklama 120258018941330012 yonida ishlaydi (oldingi 7 kun CPL $0.32).
- **Video uslubi (egasining talabi, 28.12):** qahramonlar ekranda gapirmaydi, faqat hikoyachi ovozi; Gemini ovozi ishlatilmaydi.
- Kamera 28.12: egasi SIM (4G) turi omborda tugaganini aytdi, reklama faqat Wi-Fi'ga o'tkazildi. Yangi reklamalar: forma 120258228457170012, sayt 120258228457180012 (byudjetlar $12 va $10 o'zgarmagan, muqova «HOVLIDA KIM BOR? TELEFON AYTADI!»). SIM aytilgan 120258173789260012, 120258106860320012, 120258213768790012 pauzada. Lidlar sid 123 (Wi-Fi) ga boradi; 4G mahsulot sid 124, pid 1797584768. 24.12-28.12 da yetkazilgan/jo'natilgan/yo'lda: Wi-Fi 26, 4G 20.
- Chexol 3×5 va brezent 6×7 (28.12): ElevenLabs ovozli hikoyachi videolar yangi reklama qilib qo'shildi. Chexol: forma 120258229108690012, sayt 120258229108680012; brezent: forma 120258229109250012, sayt 120258229109260012. Byudjetlar o'zgarmagan, eski reklamalar ishlab turadi. Admin (egasi orqali, 28.12): katta chexol tugagan (egasi taxminan 6×10 dedi), 3×5 va 6×7 ko'p.
- ElevenLabs bepul tarif: bir vaqtda bitta ovoz; «busy» chiqsa bir necha daqiqadan keyin bittadan yuboriladi. 28.12 da ~314 kredit qoldi.
- 30.12: Teleskop (sid 131, pid 1798607172, 269k, kom. 40k) sayt sinovi: kampaniya 120258264697060012, guruh 120258264703890012, `ref=fbtelesk`, $5/kun, 53 s ovozli video (pullik ElevenLabs, Dilzoda), muqova «TELEFONNI O‘ZI QO‘YADI!».
- Lid sanash: Meta `lead` maydoni forma kampaniyalarida CAPI signalini ham qo'shib, ikki barobar ko'rsatadi. Forma uchun `onsite_conversion.lead_grouped`, sayt uchun `leads.json` dagi `ref` olinadi.
- **Doimiy skilllar (30.12):** `.claude/skills/arzon-hisob` (raqam aytishdan oldin), `arzon-video` (mahsulot videosi va muqova), `arzon-reklama-yoqish` (yoqish ro'yxati).
- **Manbalar (30.12):** yagona ro'yxat `sy_lib.php` → `SRC_ALL`; har buyurtma manbasi `sy_src_map()[id]['r']`. Oldin sayt/Direct buyurtmalari webhook nomi bilan kelsa (masalan «Kamera WIFI») formaga qo'shilib ketardi — tuzatildi. Direct lidi reklama izohi, istoriya, Aktual, post yoki o'zi yozganini `igx_orig()` aniqlaydi (`ig_orders.orig`).
- `tgt_leads()` sayt kampaniyasida adashgan bitta forma lidi tushsa ham pixel sonini oladi; akkaunt jamida sayt lidlari `tgt_site_leads()` dan qo'shiladi.
- 31.12 09:20 **Bayram rejimi** (Sybozor admini reklamani 30–40% kamaytirishni so'radi, egasi roziligi bilan). To'xtatildi: Chexol forma 120256435677820012, Registrator sayt 120258223577440012, Teleskop sayt 120258264697060012, Kamera Wi-Fi forma 120258106859920012, 6x7 forma 120257806333600012. Bepul reklama ham o'chiq: guruh avtoposti va to'plam (`schedule.settings.on`), bot shaxsiy xabari (`bc.set.on`), IG/FB istoriya (`ig_cfg.story`). Qolgan byudjet $63.5/kun. Bayramdan keyin egasidan so'rab qaytariladi: Chexol zararda edi ($0.47, zararsizi $0.36).
