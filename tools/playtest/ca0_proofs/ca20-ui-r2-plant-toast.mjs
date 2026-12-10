// ca20 UI R2: the long plant-task pending toast, raised by the game's own endCaEpisode (ending-check.js) while the plant task is open.
// Asserts the message is not cut and the toast sits inside the viewport and the notify lane.
//   node ca20-ui-r2-plant-toast.mjs <gameId> <port> <outDir> <width> <height> <tag>
import { launch, sleep } from './_pl.mjs';
const [gid, port, out, w, h, tag] = process.argv.slice(2);
const L = await launch(gid, port, out, { width: +w, height: +h }); const { page } = L;
const ev = (f, a) => page.evaluate(f, a).catch(e => ({ err: String(e).slice(0, 300) }));
const R = { w: +w, h: +h };
R.open = await ev(() => (window.objectivesManager?.aims || []).flatMap(a => (a.tasks || []).filter(t => t.status === 'active').map(t => `${a.status}/${t.taskId}: ${t.title}`)));
// The plant aim is optional in the scenario ('You can skip this part'), so the real pending line names the sort task.
// To prove the longest text, make the plant aim and task required in memory so endCaEpisode names the plant task.
if (process.env.FORCE_PLANT) await ev(() => { for (const a of window.objectivesManager.aims) if (a.aimId === 'attacker_morning_aim') { a.optional = false; for (const t of a.tasks) t.optional = false; } });
R.url = await ev(() => performance.getEntriesByType('resource').map(e => e.name).find(n => /systems\/ending-check\.js/.test(n)));
R.line = await ev(async (u) => { const E = await import(u); const l = E.caPendingLine(); E.endCaEpisode(); return l; }, R.url);
await sleep(1500);
R.toast = await ev(() => {
  const lane = document.querySelector('#notification-container'); const lr = lane.getBoundingClientRect(); const lcs = getComputedStyle(lane);
  return { lane: { top: lr.top, bottom: lr.bottom, maxHeight: lcs.maxHeight, overflow: lcs.overflow },
    toasts: [...lane.querySelectorAll('.notification')].map(n => { const m = n.querySelector('.notification-message'); const r = n.getBoundingClientRect(); const lh = parseFloat(getComputedStyle(m).lineHeight) || 20;
      return { cls: n.className, text: m.innerText, scrollH: m.scrollHeight, clientH: m.clientHeight, lines: Math.round(m.scrollHeight / lh), top: r.top, bottom: r.bottom, left: r.left, right: r.right, vw: innerWidth, vh: innerHeight, hudCompact: document.body.classList.contains('hud-compact') }; }) };
});
const t = R.toast.toasts[0]; const lane = R.toast.lane;
R.checks = t ? { notCut: t.scrollH <= t.clientH, inViewport: t.top >= 0 && t.bottom <= t.vh && t.left >= 0 && t.right <= t.vw, inLane: t.bottom <= lane.bottom + 0.5 && t.top >= lane.top - 0.5 } : 'NO TOAST';
console.log(JSON.stringify(R, null, 1));
await L.shot('plant_toast_' + tag); L.save(`plant_toast_${tag}.json`, R);
await L.browser.close();
