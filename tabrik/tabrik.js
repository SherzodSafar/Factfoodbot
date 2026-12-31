import { dunyo } from './dunyo.js';
const $ = id => document.getElementById(id), hol = h => document.body.dataset.hol = h;
const oddiy = () => location.replace('oddiy.html' + location.search + location.hash);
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
let H = {}, D;
function oqi() {
  const p = hashOqi(), m = p.m;
  H = { k: toza(p.k), d: toza(p.d), m: TURLAR[m] ? m : 0 }; const sen = H.m === 2;
  $('kirishKimga').textContent = (H.k ? H.k + ', ' + (sen ? 'senga' : 'sizga') : sen ? 'Senga' : 'Sizga') + ' sovg‘a bor';
  $('murojaat').textContent = (H.k ? H.k + ', ' : '') + (sen ? 'Yangi yiling bilan!' : 'Yangi yilingiz bilan!'); $('murojaat').classList.toggle('uzun', H.k.length > 5);
  $('matn').textContent = TURLAR[H.m][1];
  $('kimdan').textContent = H.d ? '— ' + H.d : ''; $('kimdan').hidden = !H.d; if (D) { D.ism(H.k); D.olcham(); }
}

/* ---------- Ovoz: hammasi shu yerda yasaladi ---------- */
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
    notaT = basT = AC.currentTime + .6; shamol(); taymer = setInterval(reja, 120); reja();
  } catch (e) { AC = null; $('ovoz').hidden = true; }
}
function tovush(v) {
  if (!AC || AC.state !== 'running' || !yoqiq) return; const n = AC.sampleRate * .7 | 0, b = AC.createBuffer(1, n, AC.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
  const s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = b; f.type = 'lowpass'; f.frequency.value = 520; g.gain.value = v; s.connect(f).connect(g).connect(AC.destination); s.start();
}
let shG, shF, shox = 0;
function shamol() {
  const n = AC.sampleRate * 3, b = AC.createBuffer(1, n, AC.sampleRate), d = b.getChannelData(0); let q = 0; for (let i = 0; i < n; i++) { q = q * .97 + (Math.random() * 2 - 1) * .03; d[i] = q * 6 * Math.min(1, i / 4000, (n - i) / 4000); }
  const s = AC.createBufferSource(); shF = AC.createBiquadFilter(); shG = AC.createGain(); s.buffer = b; s.loop = true; shF.type = 'bandpass'; shF.Q.value = .6; shF.frequency.value = 500; shG.gain.value = 0; s.connect(shF).connect(shG).connect(AC.destination); s.start();
  setInterval(() => { if (!D || !shG) return; const v = D.tez, t = AC.currentTime; shG.gain.setTargetAtTime(v * .16, t, .4); shF.frequency.setTargetAtTime(260 + v * 620 + 160 * Math.sin(t * .9), t, .5); const m = D.chanaga; if (m < 45 && AC.state === 'running' && ++shox % 2) for (let i = 0; i < 2; i++) qongiroq(98 + (Math.random() * 5 | 0), t + i * .11, .055 * (1 - m / 45), .35); }, 160);
}
const jaring = () => { if (AC && AC.state === 'running') [84, 88, 91, 96, 100, 103].forEach((n, i) => qongiroq(n, AC.currentTime + i * .07, .09, 1.6)); };
function ovozBelgi() { $('ovoz').textContent = yoqiq ? '🔊' : '🔇'; $('ovoz').setAttribute('aria-pressed', yoqiq); $('ovoz').setAttribute('aria-label', yoqiq ? 'Ovozni o‘chirish' : 'Ovozni yoqish'); }
$('ovoz').onclick = () => { yoqiq = !yoqiq; if (AC) yoqiq ? AC.resume() : AC.suspend(); ovozBelgi(); };
document.addEventListener('visibilitychange', () => { if (AC && yoqiq) document.hidden ? AC.suspend() : AC.resume(); });

/* ---------- Sahna va holatlar ---------- */
/* sovg'a qutisi: ochiladi, keyin guruhga o'tadi */
let otish;
function qutiOch() { if (!D || !['oxir', 'erkin'].includes(document.body.dataset.hol)) return; hisob('quti'); D.qutiOch(); hol('quti'); clearTimeout(otish); otish = setTimeout(() => { if (document.body.dataset.hol === 'quti') { hisob('guruh'); location.href = 'https://t.me/gurlan_elonlari'; } }, 2300); }
$('qutiB').onclick = qutiOch;
$('xushQayt').onclick = () => { clearTimeout(otish); D.qayt(); hol('oxir'); };
document.querySelectorAll('a[data-h]').forEach(a => a.addEventListener('click', () => { clearTimeout(otish); hisob(a.dataset.h); }));
(function joyla() { requestAnimationFrame(joyla); if (!D) return; const h = document.body.dataset.hol, b = $('qutiB'), q = D.qutiJoy(), k = q.bor && (h === 'oxir' || h === 'erkin'); b.hidden = !k; if (k) { const w = b.offsetWidth; b.style.transform = `translate(${Math.max(8, Math.min(innerWidth - w - 8, q.x - w / 2))}px,${q.y - 54}px)`; } })();
hisobKor((t, o, u) => { $('statS').textContent = o; $('stat').setAttribute('aria-label', 'Statistika: ' + t); $('stat').hidden = false; if (D) D.olcham(); });

$('stat').onclick = () => { const f = $('statR'); if (!f.src) f.src = 'stat.html'; $('statD').showModal(); };
$('statD').addEventListener('click', e => { if (e.target === $('statD')) $('statD').close(); });
$('statY').onclick = () => $('statD').close();

$('boshla').onclick = () => { hisob('uch'); musiqa(); hol('uch'); D.uch(); if (kam) D.ot(); };
$('otkaz').onclick = () => D.ot();
$('uchish').onclick = () => { hol('erkin'); D.erkin(); $('maslahat').classList.remove('bildi'); };
function tezlik() { const v = +$('iT').value; D && D.tezlik(.35 * Math.pow(10.6, v / 100)); $('tezlikN').textContent = v < 25 ? 'Sekin' : v < 55 ? 'O‘rtacha' : v < 82 ? 'Tez' : 'Raketa'; }
try { const v = localStorage.getItem('tezlik'); if (v !== null) $('iT').value = v; } catch (e) {}
$('iT').oninput = () => { tezlik(); try { localStorage.setItem('tezlik', $('iT').value); } catch (e) {} }; tezlik();
$('qayt').onclick = () => { D.qayt(); hol('oxir'); };
{ const c = $('dunyo'), d = $('dasta'), k = d.firstChild; let x = 0, y = 0, b = 0; const tur = () => document.body.dataset.hol === 'erkin';
  c.addEventListener('pointerdown', e => { if (!tur()) return; b = 1; x = e.clientX; y = e.clientY; d.style.left = x + 'px'; d.style.top = y + 'px'; k.style.transform = ''; d.classList.add('bor'); });
  c.addEventListener('pointermove', e => { if (!b) return; const u = e.clientX - x, v = e.clientY - y, l = Math.hypot(u, v), q = Math.min(1, 56 / (l || 1)); k.style.transform = `translate(${u * q}px,${v * q}px)`; if (l > 30) setTimeout(() => $('maslahat').classList.add('bildi'), 2500); });
  for (const n of ['pointerup', 'pointercancel']) c.addEventListener(n, () => { b = 0; d.classList.remove('bor'); }); c.addEventListener('contextmenu', e => e.preventDefault()); }
let kirdi = Date.now() >= YANGI_YIL;
function sana() {
  const q = YANGI_YIL - Date.now();
  if (q <= 0) { $('sanoqYozuv').textContent = '2027-yil kirib keldi!'; $('sanoqVaqt').textContent = ''; if (!kirdi) { kirdi = true; if (D && D.hol !== 'kut') D.bayram(); } return; }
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
$('tg').onclick = () => { eslab(); if (window.VIDEO) { location.href = videoYubor(toza($('iK').value), toza($('iD').value), tanla); return; } hisob('ulash'); location.href = 'https://t.me/share/url?url=' + encodeURIComponent(havola().replace('.com/#', '.com/?v#')) + '&text=' + encodeURIComponent(gapT()); };
$('nusxa').onclick = async () => { eslab(); hisob('ulash'); const m = gap() + '\n' + havola(); let ok = false; try { await navigator.clipboard.writeText(m); ok = true; } catch (e) { const t = document.createElement('textarea'); t.value = m; $('f').append(t); t.select(); try { ok = document.execCommand('copy'); } catch (e2) {} t.remove(); } $('xabar').textContent = ok ? 'Nusxalandi. Istalgan suhbatga qo‘ying.' : 'Nusxalanmadi. Telegram tugmasidan foydalaning.'; };
if (navigator.share) $('boshqa').onclick = async () => { eslab(); try { await navigator.share({ text: gap(), url: havola() }); hisob('ulash'); } catch (e) {} }; else { $('boshqa').hidden = true; $('boshqa').parentNode.style.gridTemplateColumns = '1fr'; }
$('korish').onclick = () => { eslab(); const h = (havola().split('#')[1] || ''); history.replaceState(null, '', location.pathname + (h ? '#' + h : '')); $('forma').close(); oqi(); hol('uch'); D.uch(); if (kam) D.ot(); };
addEventListener('hashchange', oqi);
oqi(); ovozBelgi();
const kuchsiz = (navigator.deviceMemory || 8) <= 3 || (navigator.hardwareConcurrency || 8) <= 4;
const past = () => Math.min(.54, Math.max(.3, ($('tabrik').offsetHeight - 22) / innerHeight));
dunyo($('dunyo'), { kuchsiz, past, tovush, jaring, sen: () => H.m === 2, uzildi: oddiy, quti: qutiOch, tugadi: () => { hol('oxir'); hisob('oxir'); }, yuklash: k => $('boshla').textContent = 'Yuklanmoqda… ' + Math.round(k * 90) + '%' })
  .then(d => { D = window.D = d; d.ism(H.k); tezlik(); $('boshla').disabled = false; $('boshla').textContent = 'Uchib ko‘rish'; hol('tayyor'); }).catch(e => { console.error(e); oddiy(); });
if (/[?&]yubor/.test(location.search)) $('ochForma').click();
