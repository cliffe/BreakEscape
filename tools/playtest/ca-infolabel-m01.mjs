// Live check: the proximity caption still appears near objects and doors in a campaign mission.
import { start, shot, ev } from './ca-r5-l1c-lib.mjs';
const [gid, port, out] = process.argv.slice(2);
const h = await start(gid, port);
const cap = () => ev(h, () => { const e = document.getElementById('hud-info-label'); return { visible: !!e && e.classList.contains('visible'), text: e ? e.textContent.slice(0, 120) : null }; });
const room = await ev(h, () => window.__test.getState().player.room);
const ids = await ev(h, (r) => Object.entries(window.rooms[r].objects || {}).filter(([, o]) => o.interactable && o.active && o.scenarioData?.observations).map(([k]) => k).slice(0, 3), room);
const R = { room, ids, seen: [] };
for (const id of ids) {
  const m = await ev(h, (i) => window.__test.moveToNear(i, { timeoutMs: 30000 }), id);
  await h.t(700);
  R.seen.push({ id, moved: m.ok, cap: await cap() });
  await shot(h, out, `m01_${id.replace(/\W/g, '_')}`);
}
console.log(JSON.stringify(R, null, 1)); console.log('errs', JSON.stringify(h.errs.slice(0, 5)));
await h.browser.close();
