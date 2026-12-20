/**
 * Tailscale orqali uydagi telefonni (exit node) proksi sifatida ishlatish.
 * TS_AUTHKEY o'rnatilgan bo'lsa start.sh tailscaled ni ishga tushiradi,
 * bu modul esa onlayn bo'lgan exit node (telefon) ni tanlab turadi.
 */
const { execFile } = require('child_process');

const enabled = () => !!process.env.TS_AUTHKEY;

function ts(args) {
  return new Promise((resolve, reject) => {
    execFile('tailscale', args, { timeout: 15_000 }, (err, stdout, stderr) => {
      if (err) return reject(new Error((stderr || err.message).trim()));
      return resolve(stdout);
    });
  });
}

let currentExit = null;

/** Onlayn exit node ni topib, ulanadi. Natija: { ok, name } */
async function ensureExitNode() {
  if (!enabled()) return { ok: true, name: null };
  let status;
  try {
    status = JSON.parse(await ts(['status', '--json']));
  } catch (e) {
    return { ok: false, error: `tailscale ishlamayapti: ${e.message}` };
  }
  const peers = Object.values(status.Peer || {});
  const want = (process.env.TS_EXIT_NODE || '').toLowerCase();
  const options = peers.filter((p) => p.ExitNodeOption);
  const online = options.filter((p) => p.Online);
  const pick = (want && online.find((p) => (p.HostName || '').toLowerCase().includes(want) || (p.DNSName || '').toLowerCase().includes(want)))
    || online[0];

  if (!pick) {
    currentExit = null;
    return {
      ok: false,
      error: options.length
        ? 'Telefon (exit node) oflayn'
        : 'Exit node topilmadi (telefonda "Run as exit node" yoqilmagan yoki admin panelda tasdiqlanmagan)',
    };
  }
  const active = peers.find((p) => p.ExitNode);
  if (!active || active.ID !== pick.ID) {
    const ip = (pick.TailscaleIPs || [])[0];
    try {
      await ts(['set', `--exit-node=${ip}`]);
      console.log(`[tailscale] exit node: ${pick.HostName} (${ip})`);
    } catch (e) {
      return { ok: false, error: `exit node ulanmadi: ${e.message}` };
    }
  }
  currentExit = pick.HostName;
  return { ok: true, name: pick.HostName };
}

/** Aloqa uzilganda exit node ni qayta o'rnatish (o'chirib-yoqish) */
let lastReselect = 0;
async function reselect() {
  if (!enabled() || Date.now() - lastReselect < 5 * 60_000) return;
  lastReselect = Date.now();
  try {
    await ts(['set', '--exit-node=']);
    await new Promise((r) => setTimeout(r, 2000));
    await ensureExitNode();
    console.log('[tailscale] exit node qayta o\'rnatildi');
  } catch (e) {
    console.error('[tailscale] reselect xato:', e.message);
  }
}

module.exports = { enabled, ensureExitNode, reselect, current: () => currentExit };
