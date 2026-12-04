import { launch, sleep } from '/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca16-drop/tools/playtest/ca0_proofs/_pl.mjs';
const [gid, port, out, mode] = process.argv.slice(2);
const L = await launch(gid, port, out);
const P = L.page;
const ev = (f, a) => P.evaluate(f, a).catch(e => ({ err: String(e).slice(0, 300) }));
const J = (...o) => console.log(...o.map(x => JSON.stringify(x)));
const G = async (t) => J(t, await ev(() => { const g = window.gameState.globalVariables; return Object.fromEntries(Object.entries(g).filter(([k, v]) => k.startsWith('ca16') && v !== '' && v !== false)); }));
const OBJ = async () => J('objs', await ev(() => { const o = {}; for (const [rid, r] of Object.entries(window.rooms)) for (const [id, s] of Object.entries(r.objects || {})) if (/ca16/.test(id)) o[id] = [rid, Math.round(s.x), Math.round(s.y), s.visible, s.active]; return o; }));
const INV = async () => J('inv', await ev(() => window.__test.getState().inventory.map(i => i.id)));
const T0 = Date.now();
J('fresh', await ev(() => ({ w1: window.gameState.globalVariables.ca16_w1_on })));
await ev(() => { window.eventDispatcher.emit('episode_world_beat', { beatId: 'ross_desk' }); });
await sleep(2500);
J('doors', await ev(() => window.__test.enterRoom?.('open_plan')));
await sleep(3000);
J('room', await ev(() => window.currentPlayerRoom));
await G('after beat'); await OBJ(); await INV();
for (const id of ['ca16_ross_pass','ca16_ross_notes','ca16_ross_usb','ca16_ross_mug','ca16_ross_photo']) {
  J('mv', id, await ev(i => window.__test.moveToNear(i), id));
  J('int', id, await ev(i => window.__test.interact(i), id));
  await sleep(800);
}
await INV(); await OBJ(); await G('after pickups');

const menu = async (item) => { const r = await ev(i => window.__test.openInventoryItem(i), item); const m = (r?.menu?.items || r?.menu || []).map?.(x => x.label ?? x); await ev(() => window.closeInteractionMenu?.()); return m ?? r; };
const act = async (item, entry) => { const r = await ev(([i, e]) => window.__test.inventoryAct(i, e), [item, entry]); J('act', item, entry, r?.ok, r?.error ?? r?.events ?? r?.reason); await sleep(700); };
const pos = async () => J('at', await ev(() => [Math.round(window.player.body.center.x), Math.round(window.player.body.center.y)]));
const tasks = async (t) => J(t, await ev(() => { const o = window.__test.getState().objectives; return { done: o.completedTasks, skipped: o.skippedTasks, active: o.activeTasks }; }));

const rect = async (id) => ev(i => { const s = window.rooms.open_plan.objects[i]; const w = s.displayWidth, h = s.displayHeight; return { l: Math.round(s.x - s.originX * w), t: Math.round(s.y - s.originY * h), w: Math.round(w), h: Math.round(h) }; }, id);
// stand dpx below the receptacle's rect bottom edge, centred
const standBelow = async (id, d = 0) => { const r = await rect(id); const x = r.l + r.w / 2, y = r.t + r.h + d; const m = await ev(([a, b]) => window.__test.moveTo(a, b), [x, y]); J('standBelow', id, d, r, [x, y], m?.ok, m?.error); await pos(); };

await ev(() => { window.__drops = []; const orig = window.eventDispatcher.emit.bind(window.eventDispatcher); window.eventDispatcher.emit = (n, p) => { if (/^item_dropped:/.test(n)) window.__drops.push([n, p?.into ?? null]); return orig(n, p); }; });
const drops = async (t) => J(t, await ev(() => window.__drops));
if (mode === 'far') {
  // 7+ tiles from every receptacle: a floor drop
  const r = await rect('ca16_it_returns');
  const m = await ev(([a, b]) => window.__test.moveTo(a, b), [r.l - 200, r.t + r.h / 2]); J('far moveTo', m?.ok); await pos();
  await act('ca16_ross_pass', 'Drop here');
  await drops('drops');
  J('pass obj', await ev(() => { const s = window.rooms.open_plan.objects.ca16_ross_pass; return s ? [Math.round(s.x), Math.round(s.y)] : null; }));
  await G('after far drop');
  await L.shot('p_far_drop');
  L.save('log.txt', L.log.join('\n')); await L.browser.close(); process.exit(0);
}
await ev(() => { window.__toasts = []; const g = window.gameAlert; window.gameAlert = (...a) => { window.__toasts.push(String(a[0])); return g?.(...a); }; });
const toasts = async (t) => J(t, await ev(() => window.__toasts));
if (mode === 'two') {
  await standBelow('ca16_it_returns', 60);
  J('menu pass (two in range)', await menu('ca16_ross_pass'));
  await act('ca16_ross_pass', 'Drop here');
  await drops('drops'); await toasts('toasts');
  J('pass on floor', await ev(() => { const s = window.rooms.open_plan.objects.ca16_ross_pass; return s ? [Math.round(s.x), Math.round(s.y)] : null; }));
  await G('after'); await L.shot('p_two_floor');
  L.save('log.txt', L.log.join('\n')); await L.browser.close(); process.exit(0);
}
{ const r = await rect('ca16_it_returns'); const m = await ev(([a, b]) => window.__test.moveTo(a, b), [r.l - 52, r.t + r.h / 2]); J('side moveTo', m?.ok); await pos(); }
J('menu pass @52px left', await menu('ca16_ross_pass'));
await act('ca16_ross_pass', 'Put in IT and security returns');
await act('ca16_ross_usb', 'Put in IT and security returns');
await drops('drops'); await toasts('toasts');
await standBelow('ca16_ross_box', 4);
await act('ca16_ross_mug', "Put in Ross's box");
await act('ca16_ross_notes', "Put in Ross's box");
await standBelow('ca16_handover_folder', 4);
await act('ca16_ross_photo', 'Put in the handover folder');
await G('after placing'); await tasks('tasks pre-done');
await L.shot('p_placed');
await ev(() => window.stateSync.writeGlobal('ca16_w1_done', true, { openChat: false }));
await sleep(2500);
await G('after done'); await tasks('tasks post-done');
await L.shot('p_done');
L.save('log.txt', L.log.join('\n'));
J('elapsed', (Date.now()-T0)/1000);
await L.browser.close();
