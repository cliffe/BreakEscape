// Probe for lab_physical_pentest blind-persona items 2 and 7: the briefing echo, and when kit pick-up toasts show.
//   node tools/playtest/lpp-blind1-probe.mjs <gameId> [port] [outFile]
import { writeFileSync } from 'node:fs';
import { open, ev, dlg } from './m01-ol-lib.mjs';
const [gid, port = '3092', out = 'tmp/lpp-blind1-probe.json'] = process.argv.slice(2);
const h = await open(gid, port, { skipResume: true });
const rec = { gid, ruth: [], kit: [] };
await ev(h, () => {
  window.__toastLog = []; window.__t0 = performance.now(); const seen = new WeakSet();
  setInterval(() => document.querySelectorAll('#notification-container .notification').forEach(el => {
    if (seen.has(el) || !el.classList.contains('show')) return; seen.add(el);
    window.__toastLog.push({ at: Math.round(performance.now() - window.__t0), title: el.querySelector('.notification-title')?.textContent || '', text: (el.querySelector('.notification-message')?.textContent || '').slice(0, 90) });
  }), 25);
});
const now = () => ev(h, () => Math.round(performance.now() - window.__t0));
const state = () => ev(h, () => { const s = window.__test.getState(); return { mg: s.activeMinigame, bl: s.blockingUi ? s.blockingUi.buttons?.map(b => b.label) : null }; });
// Item 2: Ruth briefing, log the box text at every step
await ev(h, () => window.__test.moveToNear('ruth')); await h.t(2000);
const r0 = await ev(h, () => window.__test.interact('ruth')); rec.ruth.push({ interact: r0 }); await h.t(1500);
const lines = d => (d.text || '').split('\n').filter(x => x.trim() && !/^(×|Skip)/.test(x.trim()));
async function toChoices(max = 25) { for (let i = 0; i < max; i++) { const d = await dlg(h); if (!d.active) return d; if (d.controls.some(c => /^\d\./.test(c))) return d; await h.page.keyboard.press('Space'); await h.t(800); } return dlg(h); }
let d = await toChoices(); rec.ruth.push({ step: 'first hub', lines: lines(d), controls: d.controls });
for (const p of ['actually proving', 'OK, that.s clear', 'Walk me through the kit', 'hi-vis for']) {
  const r = await ev(h, p => window.__test.minigame.chooseMatching(p), p); await h.t(900);
  d = await toChoices(); rec.ruth.push({ step: 'picked /' + p + '/', ok: r?.ok, lines: lines(d), controls: d.controls });
}
await ev(h, () => window.__test.minigame.close()); await h.t(800);
if ((await dlg(h)).active) { await ev(h, () => window.__test.minigame.close()); await h.t(800); }
// Item 7: pick up kit items, time the toasts
const ids = ['kit_deviceA', 'kit_deviceB', 'kit_usb', 'kit_qr', 'kit_cloner', 'kit_dust', 'kit_cable', 'kit_dropbox', 'kit_rogue_ap'];
for (const id of ids) {
  const t0 = await now(); const before = (await ev(h, () => window.__toastLog.length));
  await ev(h, i => window.__test.moveToNear?.(i), id); await h.t(900);
  const r = await ev(h, i => window.__test.interact(i), id); await h.t(200);
  const st = await state(); const t1 = await now(); await h.t(100);
  const toasts = (await ev(h, () => window.__toastLog.slice())).slice(before).map(x => ({ at: x.at - t0, text: x.text }));
  const e = { id, pickAt: t0, interact: r, stateAfter: st, panelAtPick: st.mg, toastsWithin3s: toasts };
  rec.kit.push(e); console.log(JSON.stringify(e));
}
await h.t(20000); rec.allToasts = await ev(h, () => window.__toastLog.slice());
rec.errs = h.errs;
writeFileSync(out, JSON.stringify(rec, null, 1));
await h.browser.close();
