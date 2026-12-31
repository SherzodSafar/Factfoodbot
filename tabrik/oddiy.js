(() => {
'use strict';
const $ = id => document.getElementById(id);
const TURLAR = [
  ['Hammaga', 'Yangi yil xonadoningizga tinchlik, dasturxoningizga baraka, qalbingizga xotirjamlik olib kelsin. Boshlagan har bir ishingiz oxiriga yetsin!'],
  ['Ota-onaga', 'Duolaringiz bilan yuribmiz. Yangi yilda sog‘ligingiz mustahkam, ko‘nglingiz to‘q bo‘lsin. Baxtimizga doimo omon bo‘ling!'],
  ['Do‘stga', 'Yangi yilda ham kulgimiz ko‘p, suhbatimiz uzun bo‘lsin. Rejalaring amalga oshsin, omad doim yoningda yursin!'],
  ['Yorimga', 'Bu yilning eng yaxshi kunlari siz bilan o‘tgan kunlar bo‘ldi. Yangi yilni ham, undan keyingilarini ham siz bilan kutib olay!'],
  ['Hamkasbga', 'Birga qilgan mehnatimiz uchun rahmat. Yangi yil sizga yangi marralar, sihat-salomatlik va mo‘l daromad keltirsin!'],
  ['Ustozga', 'Bergan ilmingiz va sabringiz uchun rahmat. Yangi yilda umringiz uzoq, sog‘ligingiz mustahkam, shogirdlaringiz faxringiz bo‘lsin!'],
];
const YANGI_YIL = Date.parse('2027-01-01T00:00:00+05:00');
const kam = matchMedia('(prefers-reduced-motion:reduce)').matches;
const toza = s => [...(s || '').replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069<>]/g, '').replace(/\s+/g, ' ').trim()].slice(0, 24).join('').trim();
let H = {};
function oqi() {
  const p = hashOqi(), m = p.m;
  H = { k: toza(p.k), d: toza(p.d), m: TURLAR[m] ? m : 0 };
  $('kirishKimga').textContent = H.k ? H.k + ', sizga sovg‘a bor' : 'Sizga sovg‘a bor';
  $('murojaat').textContent = H.k ? H.k + ', Yangi yilingiz bilan!' : 'Yangi yilingiz bilan!';
  if (H.m === 2) { $('kirishKimga').textContent = H.k ? H.k + ', senga sovg‘a bor' : 'Senga sovg‘a bor'; $('murojaat').textContent = H.k ? H.k + ', Yangi yiling bilan!' : 'Yangi yiling bilan!'; }
  $('matn').textContent = TURLAR[H.m][1];
  $('kimdan').textContent = H.d ? 'Tabriklovchi: ' + H.d : ''; $('kimdan').hidden = !H.d;
}

/* ---------- Osmon: qor, salyut, salyutdan yozilgan ism ---------- */
const cv = $('c'), x = cv.getContext('2d'); let W, HH, D;
const RANG = ['#ffd27a', '#36c2c0', '#ff6b5e', '#eef5fb', '#8fd3ff'];
let zar = [], raketa = [], qor = [], navbat = 0, ochiq = false, oxir = 0;
function olcham() {
  D = Math.min(devicePixelRatio || 1, 2); W = innerWidth; HH = innerHeight; cv.width = W * D; cv.height = HH * D; x.setTransform(D, 0, 0, D, 0, 0);
  const sh = $('shahar'), en = sh.clientHeight * 400 / 150 - 2, kerak = Math.min(9, Math.max(1, Math.ceil((W / en - 1) / 2) * 2 + 1)); while (sh.children.length < kerak) sh.append(sh.children[0].cloneNode(true)); while (sh.children.length > kerak) sh.lastChild.remove();
  qor = Array.from({ length: kam ? 0 : Math.min(70, W / 7 | 0) }, () => ({ x: Math.random() * W, y: Math.random() * HH, r: .8 + Math.random() * 2, v: 14 + Math.random() * 26, f: Math.random() * 6 }));
}
function portla(px, py, n = 70, kuch = 190) {
  if (zar.length > 1500) return; const a = RANG[Math.random() * RANG.length | 0], b = RANG[Math.random() * RANG.length | 0];
  for (let i = 0; i < n; i++) { const u = Math.random() * 6.283, s = kuch * Math.sqrt(.15 + Math.random() * .85); zar.push({ x: px, y: py, vx: Math.cos(u) * s, vy: Math.sin(u) * s, t: 0, u: 1.1 + Math.random() * .8, c: i % 3 ? a : b, r: 2.2 }); }
  tovush(.16);
}
function yozuvNuqta(matn) {
  const o = document.createElement('canvas'), q = o.getContext('2d', { willReadFrequently: true }), w = Math.min(W * .88, 760), h = Math.min(HH * .3, 270);
  o.width = w; o.height = h; let qat = [matn];
  if (matn.length > 9 && matn.includes(' ')) { const s = matn.split(' '); let e = 1, best = 1e9; for (let i = 1; i < s.length; i++) { const l = Math.max(s.slice(0, i).join(' ').length, s.slice(i).join(' ').length); if (l < best) { best = l; e = i; } } qat = [s.slice(0, e).join(' '), s.slice(e).join(' ')]; }
  let fs = Math.min(h / qat.length * .86, 170); q.textAlign = 'center'; q.textBaseline = 'middle';
  const F = () => q.font = '700 ' + fs + 'px Philosopher,Georgia,serif'; F();
  const mw = Math.max(...qat.map(t => q.measureText(t).width)); if (mw > w * .96) { fs *= w * .96 / mw; F(); }
  q.fillStyle = '#fff'; qat.forEach((t, i) => q.fillText(t, w / 2, h / 2 + (i - (qat.length - 1) / 2) * fs * 1.02));
  const d = q.getImageData(0, 0, o.width, o.height).data; let hamma = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 128) hamma++;
  const qadam = Math.max(2.4, Math.sqrt(hamma / 1050)), N = [];
  for (let j = 0; j < o.height; j += qadam) for (let i = 0; i < o.width; i += qadam) if (d[((j | 0) * o.width + (i | 0)) * 4 + 3] > 128) N.push([i + (Math.random() - .5) * qadam * .9, j + (Math.random() - .5) * qadam * .9]);
  return { N, w, h, r: Math.min(qadam * .78, 3.4) };
}
function yoz(matn, py) {
  const { N, w, h, r } = yozuvNuqta(matn), ox = (W - w) / 2, oy = py - h / 2, c = matn === '2027' ? ['#36c2c0', '#aef0ec'] : ['#ffd27a', '#fff1cf'];
  for (const [i, j] of N) zar.push({ y0: py, x0: W / 2, tx: ox + i, ty: oy + j, x: W / 2, y: py, vx: 0, vy: 0, t: 0, u: 5.4 + Math.random() * 1.1, c: c[Math.random() * 4 < 1 ? 1 : 0], r: r * (.6 + Math.random() * .55), yozuv: 1, f: Math.random() * 6 });
  tovush(.3);
}
const osmonY = () => Math.max(110, Math.min(HH * .22, 230));
function uchir(px, py, fn) { raketa.push({ x: px, y: HH * .72, ty: py, x0: px, fn }); }
let keyingi = 0, mayda = 0;
function kadr(ts) {
  requestAnimationFrame(kadr); const dt = Math.min((ts - oxir) / 1000 || 0, .05); oxir = ts;
  x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, W, HH);
  x.fillStyle = '#fff'; for (const s of qor) { s.y += s.v * dt; s.x += Math.sin(ts / 1400 + s.f) * 9 * dt; if (s.y > HH) { s.y = -4; s.x = Math.random() * W; } x.globalAlpha = .28 + s.r * .15; x.beginPath(); x.arc(s.x, s.y, s.r, 0, 7); x.fill(); }
  if (ochiq && !document.hidden) {
    keyingi -= dt; mayda -= dt;
    if (keyingi <= 0) { const m = H.k && navbat % 2 === 0 ? H.k : '2027'; navbat++; keyingi = 8.2; mayda = 6.7; uchir(W / 2, osmonY(), () => yoz(m, osmonY())); }
    else if (mayda <= 0 && !kam) { mayda = .5 + Math.random() * .5; const px = W * (.14 + Math.random() * .72), py = HH * (.08 + Math.random() * .25); uchir(px, py, () => portla(px, py)); }
  }
  x.globalCompositeOperation = 'lighter';
  raketa = raketa.filter(r => { r.y -= (HH * .72 - r.ty) / .62 * dt; x.globalAlpha = 1; x.strokeStyle = '#ffd27a'; x.lineWidth = 2.4; x.beginPath(); x.moveTo(r.x, r.y); x.lineTo(r.x, r.y + 26); x.stroke(); if (r.y <= r.ty) { r.fn(); return false; } return true; });
  zar = zar.filter(p => {
    p.t += dt; if (p.t > p.u) return false; const px = p.x, py = p.y; let al;
    if (p.yozuv) {
      if (p.t < 4.1) { const e = kam ? 1 : 1 - Math.pow(1 - Math.min(p.t / .95, 1), 4); p.x = p.x0 + (p.tx - p.x0) * e; p.y = p.y0 + (p.ty - p.y0) * e; al = .78 + .22 * Math.sin(ts / 170 + p.f * 3); }
      else { p.vy += 95 * dt; p.vx += (Math.random() - .5) * 60 * dt; p.x += p.vx * dt; p.y += p.vy * dt; al = Math.max(0, (p.u - p.t) / (p.u - 4.1)); }
      x.globalAlpha = al; x.fillStyle = p.c; x.beginPath(); x.arc(p.x, p.y, p.r, 0, 7); x.fill();
    } else {
      p.vx *= 1 - 1.5 * dt; p.vy = p.vy * (1 - 1.5 * dt) + 80 * dt; p.x += p.vx * dt; p.y += p.vy * dt; al = 1 - p.t / p.u;
      x.globalAlpha = al; x.strokeStyle = p.c; x.lineWidth = p.r; x.beginPath(); x.moveTo(px - p.vx * .035, py - p.vy * .035); x.lineTo(p.x, p.y); x.stroke();
    }
    return true;
  });
  x.globalAlpha = 1;
}

/* ---------- Ovoz: brauzerning o'zida yasaladigan qo'ng'iroqcha kuy (Jingle Bells, 1857) ---------- */
let AC, chiqish, yoqiq = true, notaT = 0, notaI = 0, taymer;
const KUY = [[76,1],[76,1],[76,2],[76,1],[76,1],[76,2],[76,1],[79,1],[72,1.5],[74,.5],[76,4],[77,1],[77,1],[77,1.5],[77,.5],[77,1],[76,1],[76,1],[76,.5],[76,.5],[76,1],[74,1],[74,1],[76,1],[74,2],[79,2],
  [76,1],[76,1],[76,2],[76,1],[76,1],[76,2],[76,1],[79,1],[72,1.5],[74,.5],[76,4],[77,1],[77,1],[77,1.5],[77,.5],[77,1],[76,1],[76,1],[76,.5],[76,.5],[79,1],[79,1],[77,1],[74,1],[72,4]];
const BAS = [48,48,48,48,48,48,48,48,53,53,48,48,50,50,55,55];
const hz = n => 440 * Math.pow(2, (n - 69) / 12);
function qongiroq(n, t, v, uz = 1.5) { for (const [k, a] of [[1, 1], [2, .35], [4.1, .14]]) { const o = AC.createOscillator(), g = AC.createGain(); o.frequency.value = hz(n) * k; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * a, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + uz / k); o.connect(g).connect(chiqish); o.start(t); o.stop(t + uz); } }
let zarb = 0, basT = 0, basI = 0;
function reja() {
  const Z = .36; while (notaT < AC.currentTime + .5) { const [n, u] = KUY[notaI]; qongiroq(n + 12, notaT, .1); notaT += u * Z; if (++notaI >= KUY.length) { notaI = 0; } }
  while (basT < AC.currentTime + .5) { const b = BAS[basI % 16]; qongiroq(b + 12, basT, .07, 1.1); qongiroq(b + 19, basT + Z, .045, .9); basT += 2 * Z; basI++; }
}
function musiqa() {
  try {
    const A = window.AudioContext || window.webkitAudioContext; if (!A) { $('ovoz').hidden = true; return; }
    AC = new A(); chiqish = AC.createGain(); chiqish.gain.value = .8;
    const kech = AC.createDelay(), qay = AC.createGain(); kech.delayTime.value = .24; qay.gain.value = .26; chiqish.connect(AC.destination); chiqish.connect(kech); kech.connect(qay); qay.connect(kech); qay.connect(AC.destination);
    notaT = basT = AC.currentTime + 1; taymer = setInterval(reja, 120); reja();
  } catch (e) { AC = null; $('ovoz').hidden = true; }
}
function tovush(v) {
  if (!AC || AC.state !== 'running' || !yoqiq) return; const n = AC.sampleRate * .7 | 0, b = AC.createBuffer(1, n, AC.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
  const s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = b; f.type = 'lowpass'; f.frequency.value = 520; g.gain.value = v; s.connect(f).connect(g).connect(AC.destination); s.start();
}
function ovozBelgi() { $('ovoz').textContent = yoqiq ? '🔊' : '🔇'; $('ovoz').setAttribute('aria-pressed', yoqiq); $('ovoz').setAttribute('aria-label', yoqiq ? 'Musiqani o‘chirish' : 'Musiqani yoqish'); }
$('ovoz').onclick = () => { yoqiq = !yoqiq; if (AC) yoqiq ? AC.resume() : AC.suspend(); ovozBelgi(); };
document.addEventListener('visibilitychange', () => { if (AC && yoqiq) document.hidden ? AC.suspend() : AC.resume(); });

/* ---------- Ochish va sanoq ---------- */
let kirdi = Date.now() >= YANGI_YIL;
function och() {
  if (ochiq) return; $('kirish').classList.add('ochildi'); musiqa();
  setTimeout(() => { ochiq = true; keyingi = 0; navbat = 0; document.body.classList.remove('yopiq'); $('tabrik').hidden = false; }, kam ? 0 : 380);
  setTimeout(() => $('kirish').hidden = true, 1000);
}
$('quti').onclick = och;
$('tabrik').addEventListener('pointerdown', e => { if (e.target.closest('button') || e.clientY > HH * .7) return; portla(e.clientX, e.clientY, 60, 170); });
function sana() {
  const q = YANGI_YIL - Date.now();
  if (q <= 0) { $('sanoqYozuv').textContent = '2027-yil kirib keldi!'; $('sanoqVaqt').textContent = ''; if (!kirdi) { kirdi = true; if (ochiq) for (let i = 0; i < 14; i++) setTimeout(() => portla(W * (.1 + Math.random() * .8), HH * (.06 + Math.random() * .35), 80, 230), i * 260); } return; }
  const s = Math.floor(q / 1000), z = n => String(n).padStart(2, '0'); $('sanoqVaqt').textContent = z(s / 3600 | 0) + ':' + z((s % 3600) / 60 | 0) + ':' + z(s % 60);
}
sana(); setInterval(sana, 1000);

/* ---------- O'z tabrigini yuborish ---------- */
let tanla = 0;
TURLAR.forEach(([n], i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = n; b.onclick = () => { tanla = i; yangila(); }; $('turlar').append(b); });
function yangila() { [...$('turlar').children].forEach((b, i) => b.setAttribute('aria-pressed', i === tanla)); $('namuna').textContent = TURLAR[tanla][1]; $('xabar').textContent = ''; }
function havola() { return 'https://gurlan.onrender.com/' + hashYasa(toza($('iK').value), toza($('iD').value), tanla); }
function gap() { const k = toza($('iK').value), sen = tanla === 2; return '🎁 ' + (k ? k + ', ' + (sen ? 'senga' : 'sizga') : sen ? 'Senga' : 'Sizga') + ' Yangi yil sovg‘asi bor! Havolani ' + (sen ? 'och.' : 'oching.'); }
function gapT() { const k = toza($('iK').value), d = toza($('iD').value), sen = tanla === 2; return '🎁 ' + (k ? k + ', ' + (sen ? 'senga' : 'sizga') : sen ? 'Senga' : 'Sizga') + ' Yangi yil sovg‘asi bor!\n☝️ Yuqoridagi havolani ' + (sen ? 'och' : 'oching') + ', isming' + (sen ? '' : 'iz') + ' osmonda yonadi ✨' + (d ? '\n— ' + d : ''); }
function eslab() { try { localStorage.setItem('kimdan', toza($('iD').value)); } catch (e) {} }
$('ochForma').onclick = () => { try { if (!$('iD').value) $('iD').value = localStorage.getItem('kimdan') || ''; } catch (e) {} yangila(); $('forma').showModal(); };
$('forma').addEventListener('click', e => { if (e.target === $('forma')) $('forma').close(); });
$('f').addEventListener('submit', e => { if (!e.submitter || e.submitter.value !== 'yop') e.preventDefault(); });
$('f').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); e.target.id === 'iK' ? $('iD').focus() : e.target.blur(); } });
$('tg').onclick = () => { eslab(); if (window.VIDEO) { location.href = videoYubor(toza($('iK').value), toza($('iD').value), tanla); return; } location.href = 'https://t.me/share/url?url=' + encodeURIComponent(havola().replace('.com/#', '.com/?v#')) + '&text=' + encodeURIComponent(gapT()); };
$('nusxa').onclick = async () => { eslab(); const m = gap() + '\n' + havola(); let ok = false; try { await navigator.clipboard.writeText(m); ok = true; } catch (e) { const t = document.createElement('textarea'); t.value = m; $('f').append(t); t.select(); try { ok = document.execCommand('copy'); } catch (e2) {} t.remove(); } $('xabar').textContent = ok ? 'Nusxalandi. Istalgan suhbatga qo‘ying.' : 'Nusxalanmadi. Telegram tugmasidan foydalaning.'; };
if (navigator.share) $('boshqa').onclick = async () => { eslab(); try { await navigator.share({ text: gap(), url: havola() }); } catch (e) {} }; else { $('boshqa').hidden = true; $('boshqa').parentNode.style.gridTemplateColumns = '1fr'; }
$('korish').onclick = () => { eslab(); const h = havola().split('#')[1] || ''; history.replaceState(null, '', location.pathname + (h ? '#' + h : '')); $('forma').close(); oqi(); zar = []; raketa = []; navbat = 0; keyingi = .3; scrollTo(0, 0); };

addEventListener('hashchange', () => { oqi(); navbat = 0; keyingi = 0; });
let ol; addEventListener('resize', () => { clearTimeout(ol); ol = setTimeout(olcham, 120); });
oqi(); ovozBelgi(); olcham(); if (document.fonts) document.fonts.load('700 40px Philosopher', 'Aбo'); requestAnimationFrame(kadr);
})();
if (/[?&]yubor/.test(location.search)) document.getElementById('ochForma').click();
