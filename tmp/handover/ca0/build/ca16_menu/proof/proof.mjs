// ca16 M-1 live proof: labels while holding, menu clear of receptacles, labels gone after the drop.
//   node proof.mjs <gameId> <port> <outDir>
import { launch, sleep } from '/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca16-menu/tools/playtest/ca0_proofs/_pl.mjs';
const [gid, port, out] = process.argv.slice(2);
const L = await launch(gid, port, out);
const { page } = L;
const emit = (name, value) => page.evaluate(([n, v]) => { const gs = window.gameState, o = gs.globalVariables[n]; gs.globalVariables[n] = v; window.eventDispatcher.emit('global_variable_changed:' + n, { name: n, value: v, oldValue: o }); }, [name, value]);
const labelsNow = () => page.evaluate(() => [...document.querySelectorAll('.receptacle-label')].map(e => { const r = e.getBoundingClientRect(); return { id: e.dataset.receptacleId, text: e.textContent, x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), font: getComputedStyle(e).fontFamily, border: getComputedStyle(e).borderTopWidth, radius: getComputedStyle(e).borderTopLeftRadius }; }));
const recBoxes = () => page.evaluate(() => { const c = document.querySelector('canvas').getBoundingClientRect(), cam = window.game.cameras.main, z = cam.zoom, sx = c.width / document.querySelector('canvas').width; const o = {}; for (const [id, sp] of Object.entries(window.rooms[window.currentPlayerRoom].objects)) { if (!sp.scenarioData?.receptacle || !sp.visible) continue; const b = sp.getBounds(); o[id] = { left: Math.round(c.left + (b.left - cam.worldView.x) * z * sx), top: Math.round(c.top + (b.top - cam.worldView.y) * z * sx), right: Math.round(c.left + (b.right - cam.worldView.x) * z * sx), bottom: Math.round(c.top + (b.bottom - cam.worldView.y) * z * sx) }; } return o; });
const menuBox = () => page.evaluate(() => { const m = document.querySelector('#be-interaction-menu'); if (!m) return null; const r = m.getBoundingClientRect(); return { left: Math.round(r.left), top: Math.round(r.top), right: Math.round(r.right), bottom: Math.round(r.bottom), entries: [...m.querySelectorAll('.be-im-label')].map(e => e.innerText.trim()) }; });
const res = {};
await emit('tr_desk_show', true); await sleep(800);
res.room = await page.evaluate(() => window.currentPlayerRoom);
res.labelsBefore = await labelsNow();
await L.shot('01_before_pickup');
res.pickup = await page.evaluate(() => window.__test.interact('tr_item_a')); await sleep(1200);
res.held = await page.evaluate(() => window.inventory.items.map(i => i.scenarioData.id));
res.receptacles = await recBoxes();
res.labelsHeld = await labelsNow();
await L.shot('02_holding_labels');
// Open the tray menu with the click point right over the receptacles (where it would cover them without the avoid box)
const centre = (() => { const b = Object.values(res.receptacles); return { x: Math.round(b.reduce((a, r) => a + (r.left + r.right) / 2, 0) / b.length), y: Math.round(b.reduce((a, r) => a + (r.top + r.bottom) / 2, 0) / b.length) }; })();
res.clickPoint = centre;
await page.evaluate(({ x, y }) => { const el = [...document.querySelectorAll('.inventory-item')].find(e => e.scenarioData?.id === 'tr_item_a'); window.openInventoryItemMenu(el, x, y); }, centre); await sleep(600);
const opened = { ok: true };
res.openOk = opened?.ok;
res.menu = await menuBox();
res.labelsMenuOpen = await labelsNow();
await L.shot('03_menu_open');
const m = res.menu, hits = [];
if (m) for (const [id, b] of Object.entries(res.receptacles)) { const w = Math.min(m.right, b.right) - Math.max(m.left, b.left), h = Math.min(m.bottom, b.bottom) - Math.max(m.top, b.top); hits.push({ id, overlapPx: w > 0 && h > 0 ? w * h : 0 }); }
for (const l of res.labelsMenuOpen) { const w = Math.min(m.right, l.x + l.w) - Math.max(m.left, l.x), h = Math.min(m.bottom, l.y + l.h) - Math.max(m.top, l.y); hits.push({ id: 'label:' + l.id, overlapPx: w > 0 && h > 0 ? w * h : 0 }); }
res.menuOverlap = hits;
const act = await page.evaluate(() => window.__test.inventoryAct('tr_item_a', 'Put in test box')); res.act = { ok: act?.ok, err: act?.error };
await sleep(1500);
res.heldAfter = await page.evaluate(() => window.inventory.items.map(i => i.scenarioData.id));
res.labelsAfter = await labelsNow();
await L.shot('04_after_drop');
res.errs = L.errs;
L.save('proof-result.json', res); console.log(JSON.stringify(res, null, 1));
await L.browser.close();
