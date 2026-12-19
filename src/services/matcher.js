const { norm } = require('./railwayScraper');

/**
 * Kuzatuv sozlamasiga mos, bo'sh joyi bor poyezdlarni qaytaradi.
 * Har bir poyezdda faqat mos vagon turlari qoldiriladi.
 */
function matchTrains(watch, trains) {
  const wantType = watch.trainType && watch.trainType !== 'ANY' ? norm(watch.trainType) : null;
  const wantClasses = watch.carClass && watch.carClass !== 'ANY'
    ? watch.carClass.split(',').map(norm).filter(Boolean)
    : null;
  const need = Math.max(1, Number(watch.passengers) || 1);

  return trains
    .filter((t) => !t.soldOut && t.classes.length)
    .filter((t) => !wantType || norm(t.brand).includes(wantType))
    .map((t) => ({
      ...t,
      classes: t.classes.filter((c) => c.seats >= need
        && (!wantClasses || wantClasses.some((w) => norm(c.name).includes(w)))),
    }))
    .filter((t) => t.classes.length);
}

// Topilgan joylarning qisqa "izi": yangi poyezd/vagon turi paydo bo'lsa o'zgaradi
function signature(matched) {
  return matched
    .flatMap((t) => t.classes.map((c) => `${t.number}@${t.depTime}#${norm(c.name)}`))
    .sort()
    .join(';');
}

function newItems(prevSig, curSig) {
  const prev = new Set((prevSig || '').split(';').filter(Boolean));
  return curSig.split(';').filter((x) => x && !prev.has(x));
}

module.exports = { matchTrains, signature, newItems };
