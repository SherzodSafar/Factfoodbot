/* Statistika: faqat sonlar. Ism, IP yoki boshqa shaxsiy ma'lumot yuborilmaydi. */
(() => {
  /* Qisqa havola: #Kimga/Kimdan/matn-raqami. Belgisiz ochilsa: guruhdan umumiy tabrik. Eski #k=..&d=.. ham ishlaydi. */
  const och = s => { try { return decodeURIComponent((s || '').replace(/_/g, ' ')).replace(/'/g, '‘'); } catch (e) { return ''; } };
  const yop = s => { try { return s.replace(/[‘’ʻʼ`]/g, "'").replace(/[^\p{L}\p{N}' .-]/gu, encodeURIComponent).replace(/ /g, '_').replace(/['.]$/, c => c === '.' ? '' : '%27'); } catch (e) { return ''; } };
  window.hashOqi = () => { const h = location.hash.slice(1); if (!h) return { k: 'Gurlan ahli', d: 'Gurlan Eʼlonlari', m: 0, u: 0 }; if (h.includes('=')) { const p = new URLSearchParams(h); return { k: p.get('k'), d: p.get('d'), m: parseInt(p.get('m'), 10), u: p.get('u') ? 1 : 0 }; } const q = h.split('/'); return { k: och(q[0]), d: och(q[1]), m: parseInt(q[2], 10), u: 1 }; };
  /* Telegram'da video + tugma bo'lib yuborish: ism havolaning o'zida ketadi, saqlanmaydi. */
  window.videoYubor = (k, d, m) => { const b = new TextEncoder().encode([k, d, m].map(x => String(x).replace(/\|/g, ' ')).join('|')); return 'https://t.me/ArzonMarketim_bot?startapp=tb_' + btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  window.VIDEO = /[?&]sinov/.test(location.search);
  window.hashYasa = (k, d, m) => '#' + yop(k) + (d || m || !k ? '/' + yop(d) : '') + (m ? '/' + m : '');
  const M = 'https://68075510b4c94.myxvest1.ru/market/tabrik_stat.php', f = n => String(n).replace(/\B(?=(\d{3})+$)/g, ' ');
  window.hisob = (e, q) => { try { const b = new URLSearchParams({ e, ...q }); if (!navigator.sendBeacon || !navigator.sendBeacon(M, b)) fetch(M, { method: 'POST', body: b, keepalive: true }).catch(() => {}); } catch (x) {} };
  window.hisobOl = () => fetch(M, { cache: 'no-store' }).then(r => r.json());
  let yangi = 1; try { if (localStorage.getItem('korgan')) yangi = 0; else localStorage.setItem('korgan', 1); } catch (x) {}
  window.hisobKor = async fn => { hisob('kor', { y: yangi, u: hashOqi().u }); try { await new Promise(r => setTimeout(r, 900)); const j = await hisobOl(); if (j.odam) fn(f(j.odam) + ' kishi ko‘rdi · ' + f(j.ulash) + ' marta ulashildi', f(j.odam), f(j.ulash)); } catch (x) {} };
})();
