// CA eng lane A, s7 gap 2 (geometry added): reopen a finished ca14 game and expand the HUD objectives panel with a real mouse click,
// then screenshot the task rows (look_at_team_photo should read SKIPPED). Copy of ca-eng-a-s5-hud.mjs with a real
// click on the header/chevron and a dump of the expanded state. Read-only: no game row is edited.
// Usage: BE_SPRITE=female_office_worker_v2 node ca-eng-a-s6-hud-expand.mjs <gameId> <port> <outDir> <shotName>
import { open, dismiss, ev, shot } from './ca-r5-l1c-lib.mjs';
const [gid, port, out, name = 's6_gap2_hud_expanded'] = process.argv.slice(2);
const h = await open(gid, port);
await h.page.setViewportSize({ width: 1400, height: +(process.env.VH || 1000) });
await ev(h, () => window.__test.throttleFps?.(20));
await dismiss(h, 'mission brief'); await h.t(2500);
const state = () => ev(h, () => {
  const p = document.querySelector('#objectives-panel');
  const c = document.querySelector('#objectives-panel .objectives-content');
  return { collapsed: p?.classList.contains('collapsed'), expanded: document.querySelector('.objectives-toggle')?.getAttribute('aria-expanded'), contentVisible: !!(c && c.offsetHeight > 0), rows: c ? c.innerText.replace(/\s+/g, ' ').slice(0, 500) : null };
});
console.log('TASK', await ev(h, () => JSON.stringify(window.objectivesManager?.taskIndex?.look_at_team_photo && { status: window.objectivesManager.taskIndex.look_at_team_photo.status })));
console.log('BEFORE', JSON.stringify(await state()));
for (const sel of ['#objectives-panel .objectives-header', '#objectives-panel .objectives-toggle']) {
  const st = await state();
  if (st.contentVisible && st.expanded !== 'false') break;
  const box = await h.page.locator(sel).first().boundingBox().catch(() => null);
  if (!box) { console.log('no box', sel); continue; }
  await h.page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await h.page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await h.t(1200);
  console.log('AFTER CLICK', sel, JSON.stringify(await state()));
}
// Expand the skipped task row itself (real click on its title), then read the SKIPPED label.
// The end-of-episode card can open on reopen; close it with a real click on its Close button first.
const cl = h.page.locator('button:visible', { hasText: /^Close$/ }).first();
console.log('END CARD before close', await cl.count(), await ev(h, () => /SOCIAL MEDIA: FINISHED/.test(document.body.innerText)));
if (await cl.count()) { const bb = await cl.boundingBox(); await h.page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2); await h.t(1000); }
console.log('END CARD after close', await ev(h, () => /SOCIAL MEDIA: FINISHED/.test(document.body.innerText)));
// The skipped task sits in a completed aim, which starts folded: open it with a real click on the aim header,
// then check the row is inside the content box, not under the footer, and scroll the content if it overflows.
const aimHdr = h.page.locator('#objectives-panel .objective-aim:has([data-task-id="look_at_team_photo"]) .aim-header').first();
const ab = await aimHdr.boundingBox().catch(() => null); console.log('AIM HEADER BOX', JSON.stringify(ab));
if (ab) { await h.page.mouse.move(ab.x + ab.width / 2, ab.y + ab.height / 2); await h.page.mouse.click(ab.x + ab.width / 2, ab.y + ab.height / 2); await h.t(900); }
console.log('ROW HIT', JSON.stringify(await ev(h, () => { const r = document.querySelector('#objectives-panel [data-task-id="look_at_team_photo"] .task-skipped-label'); if (!r) return null; r.scrollIntoView({ block: 'nearest' }); const b = r.getBoundingClientRect(); const e = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); const c = document.querySelector('#objectives-panel .objectives-content').getBoundingClientRect(); const f = document.querySelector('#objectives-panel .objectives-footer').getBoundingClientRect(); return { label: [Math.round(b.top), Math.round(b.bottom)], content: [Math.round(c.top), Math.round(c.bottom)], footerTop: Math.round(f.top), hitIsLabel: e === r || r.contains(e), hitCls: e?.className?.toString?.().slice(0, 40), labelAboveFooter: b.bottom <= f.top + 0.5 }; })));
console.log('LABEL CSS', JSON.stringify(await ev(h, () => { const l = document.querySelector('#objectives-panel .objective-task[data-task-id="look_at_team_photo"] .task-skipped-label'); if (!l) return null; const cs = getComputedStyle(l), r = l.getBoundingClientRect(); return { display: cs.display, visibility: cs.visibility, opacity: cs.opacity, color: cs.color, font: cs.fontSize, rect: [r.x, r.y, r.width, r.height], parentClass: l.parentElement.className, taskTitleH: l.parentElement.querySelector('.task-title')?.getBoundingClientRect().height, rowH: l.closest('.objective-task').getBoundingClientRect().height, clip: getComputedStyle(l.closest('.objective-task')).overflow }; })));
console.log('TOP AT LABEL', JSON.stringify(await ev(h, () => { const e = document.elementFromPoint(282, 231); return e ? { cls: e.className, tag: e.tagName, text: (e.innerText || '').slice(0, 40) } : null; })), 'CONTENT', JSON.stringify(await ev(h, () => { const c = document.querySelector('#objectives-panel .objectives-content'); const r = c.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, scrollH: c.scrollHeight, clientH: c.clientHeight, overflow: getComputedStyle(c).overflow }; })));
console.log('ROW', JSON.stringify(await ev(h, () => { const r = document.querySelector('#objectives-panel .objective-task[data-task-id="look_at_team_photo"]'); return r ? { cls: r.className, label: r.querySelector('.task-skipped-label')?.innerText ?? null, labelVisible: !!r.querySelector('.task-skipped-label')?.offsetParent, text: r.innerText.replace(/\s+/g, ' ').slice(0, 300) } : null; })));
console.log('GEOM', JSON.stringify(await ev(h, () => { const q = (sel) => [...document.querySelectorAll(sel)].map((e) => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return { sel, cls: e.className.toString().slice(0, 40), top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), sh: e.scrollHeight, ch: e.clientHeight, mh: cs.maxHeight, ov: cs.overflowY, disp: cs.display }; }); return [...q('#objectives-panel'), ...q('.objectives-header'), ...q('.objectives-content'), ...q('.objectives-footer'), ...q('.objective-aim'), ...q('.aim-tasks')]; })));
const fin = await state();
console.log('FINAL', JSON.stringify(fin));
await shot(h, out, name);
await h.browser.close();
