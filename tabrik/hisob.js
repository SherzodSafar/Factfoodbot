/* Statistika: faqat sonlar. Ism, IP yoki boshqa shaxsiy ma'lumot yuborilmaydi. */
(() => {
  const M = 'https://68075510b4c94.myxvest1.ru/market/tabrik_stat.php', f = n => String(n).replace(/\B(?=(\d{3})+$)/g, ' ');
  window.hisob = (e, q) => { try { const b = new URLSearchParams({ e, ...q }); if (!navigator.sendBeacon || !navigator.sendBeacon(M, b)) fetch(M, { method: 'POST', body: b, keepalive: true }).catch(() => {}); } catch (x) {} };
  window.hisobOl = () => fetch(M, { cache: 'no-store' }).then(r => r.json());
  let yangi = 1; try { if (localStorage.getItem('korgan')) yangi = 0; else localStorage.setItem('korgan', 1); } catch (x) {}
  window.hisobKor = async fn => { hisob('kor', { y: yangi, u: /[#&]u=1/.test(location.hash) ? 1 : 0 }); try { await new Promise(r => setTimeout(r, 900)); const j = await hisobOl(); if (j.odam) fn(f(j.odam) + ' kishi ko‘rdi · ' + f(j.ulash) + ' marta ulashildi', f(j.odam), f(j.ulash)); } catch (x) {} };
})();
