const { human } = require('./date');

const esc = (s) => String(s ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const money = (n) => (n ? `${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} so'm` : '');

function watchTitle(w) {
  const type = w.trainType === 'ANY' ? 'Har qanday poyezd' : w.trainType;
  const cls = !w.carClass || w.carClass === 'ANY' ? 'har qanday vagon' : w.carClass.split(',').join(', ');
  const n = Number(w.passengers) || 1;
  return `🚆 <b>${esc(w.fromCity)} → ${esc(w.toCity)}</b>, ${human(w.date)}\n`
    + `🔎 ${esc(type)}, ${esc(cls)}\n`
    + `🎫 ${n} ta chipta`
    + (w.autoBuy ? `\n🤖 Avto-xarid: ${(w.buyFor || []).map(esc).join(', ')}` : '');
}

function trainsBlock(matched, limit = 8) {
  const out = matched.slice(0, limit).map((t) => {
    const head = `🚄 <b>${esc(t.brand)} ${esc(t.number)}</b> — ${esc(t.depTime)} → ${esc(t.arrTime)}`
      + (t.route ? `\n   <i>${esc(t.route)}</i>` : '');
    const rows = t.classes.map((c) => `   • ${esc(c.name)}: <b>${c.seats}</b> joy${c.price ? ` — ${money(c.price)}` : ''}`);
    return [head, ...rows].join('\n');
  });
  if (matched.length > limit) out.push(`… yana ${matched.length - limit} ta poyezd`);
  return out.join('\n\n');
}

module.exports = { esc, money, watchTitle, trainsBlock };
