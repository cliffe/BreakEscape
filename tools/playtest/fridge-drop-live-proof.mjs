// Fridge food Drop / Eat live proof (lab_physical_pentest); based on the dispensers live proof.
// Dispensers live proof (coffee station, Tiled water cooler, fridge) on the real game path:
// __test.interact clicks the sprite as a player does (the pointer path), the inventory item is used
// by clicking it in the tray. Locked rooms are entered with the test shortcut from
// lab-needs-smoke.mjs (load the room, place the player on the nearest walkable cell), not a solve.
//   node tools/playtest/dispensers-live-proof.mjs <gameId> [port] [outDir] [lab|test]
// lab  = lab_physical_pentest (coffee_station in open_plan, Tiled cooler + p2_fridge in P2)
// test = test_dispensers (all three in the one room "kitchen"; needs a mission row to make a game)
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire('/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/p-9-2-h/node_modules/');
const { chromium } = require('playwright-core');
const EXEC = '/home/cliffe/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell';
const [gid, port = '3407', outDir = 'tmp/handover/eatdrop/live'] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ headless: true, executablePath: EXEC });
const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
const errs = [];
page.on('pageerror', e => errs.push(String(e).slice(0, 300)));
await page.addInitScript(() => { try { localStorage.setItem('tutorial_declined', 'true'); } catch (e) {} });
await page.goto(`http://127.0.0.1:${port}/break_escape/games/${gid}?skip_resume=1`, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForFunction(() => window.gameScenario && window.rooms && window.__test && window.player?.body && window.dispensers && window.npcNeedsSystem, null, { timeout: 90000 });
await page.waitForTimeout(2000);
await page.keyboard.press('Escape');
// The briefing opens a person-chat (and a title screen first on some games): close whatever is up.
const closed = [];
async function closeMinigames() {
    for (let i = 0; i < 30; i++) {
        const mg = await page.evaluate(() => window.__test.getState().activeMinigame?.id || null);
        if (!mg) return;
        closed.push(mg);
        if (mg === 'person-chat' || mg === 'title-screen') await page.keyboard.press('Space');
        await page.evaluate(() => { try { window.__test.minigame.close(); } catch (e) {} });
        await page.waitForTimeout(500);
    }
}
await closeMinigames();
await page.evaluate(() => window.__test.throttleFps(20));
await page.evaluate(() => {
    window.__sounds = []; window.__toasts = [];
    const sm = window.soundManager, play = sm.play.bind(sm);
    sm.play = (n, ...r) => { window.__sounds.push(n); return play(n, ...r); };
    const ga = window.gameAlert;
    window.gameAlert = (m, ...r) => { window.__toasts.push(String(m)); return ga?.(m, ...r); };
});
const log = { gid, mode: 'lab', checks: [], errs, closed };
const shot = async (name) => { await page.screenshot({ path: `${outDir}/drop-${name}.png` }); return `${outDir}/drop-${name}.png`; };
const check = (name, pass, detail = {}, shotPath = null) => { log.checks.push({ name, pass: !!pass, ...detail, shot: shotPath }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail).slice(0, 300)); };
const inv = () => page.evaluate(() => (window.inventory?.items || []).map(i => i.scenarioData?.id + ':' + i.scenarioData?.type));
const foodInv = async () => (await inv()).filter(i => /^dispensed_food/.test(i));
const clearLogs = () => page.evaluate(() => { window.__sounds.length = 0; window.__toasts.length = 0; });
const logs = () => page.evaluate(() => ({ sounds: [...window.__sounds], toasts: [...window.__toasts] }));

async function goRoom(room) {
    const walked = await page.evaluate(r => window.__test.enterRoom(r).then(x => !!x?.ok).catch(() => false), room);
    if (!walked) {
        await page.evaluate(async (r) => {
            if (!window.rooms[r]) await window.loadRoom(r);
            const rp = window.roomPositions?.[r] || window.rooms[r]?.position || { x: 0, y: 0 };
            const map = window.rooms[r]?.map;
            const w = map?.widthInPixels || 320, h = map?.heightInPixels || 288;
            const cell = window.pathfindingManager?.findNearestWalkableStartCell?.(rp.x + w / 2, rp.y + h * 0.7);
            const p = window.player;
            p.body.reset(p.x + cell.x - p.body.center.x, p.y + cell.y - p.body.center.y);
        }, room);
        await page.waitForTimeout(1500);
    }
    await page.waitForTimeout(800);
    await closeMinigames();
    const now = await page.evaluate(() => window.currentPlayerRoom || window.player?.currentRoom || null);
    return { walked, now };
}
const interact = (id) => page.evaluate(i => window.__test.interact(i).catch(e => ({ ok: false, err: String(e) })), id);
const menu = () => page.evaluate(() => [...document.querySelectorAll('#be-interaction-menu .be-im-item')].map(e => e.textContent.trim()));
const pick = (label) => page.evaluate(l => window.__test.chooseInteractionMenu(l).catch(e => ({ ok: false, err: String(e) })), label);
async function consume(typeRe, label) {
    await clearLogs();
    const before = await inv();
    const r = await page.evaluate(re => { const it = (window.inventory.items || []).find(i => new RegExp(re).test(i.scenarioData?.type)); return it ? window.__test.interactInventory(it.scenarioData.id).catch(e => ({ ok: false, err: String(e) })) : { ok: false, err: 'not in tray' }; }, typeRe);
    await page.waitForTimeout(600);
    const m = await menu();
    if (m.length) { await pick(m.find(x => /drink|eat|use|take/i.test(x)) || m[0]); await page.waitForTimeout(600); }
    const after = await inv(), l = await logs();
    const gone = before.length - after.length === 1;
    const sound = l.sounds.find(s => /drink_gulp|eat_snack/.test(s));
    check(`${label}: consumed from inventory (item gone, sound fired)`, gone && sound, { before, after, sounds: l.sounds, toasts: l.toasts, r, menu: m });
    return gone;
}
async function serverHolds(id) {
    // The server's view: a second dispense answers held:true while it still holds the item.
    return page.evaluate(async (i) => { const g = window.breakEscapeConfig.gameId; const r = await fetch(`/break_escape/games/${g}/dispense`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json', 'X-CSRF-Token': document.querySelector('meta[name="csrf-token"]')?.content || '' }, body: JSON.stringify({ dispenser_id: i }) }); const b = await r.json(); return { status: r.status, held: !!b.held, success: !!b.success, item: b.added?.[0]?.id || null }; }, id);
}

async function useDispenser(label, room, id, itemRe, toastRe, opts = {}) {
    const r = await goRoom(room);
    await clearLogs();
    const res = await interact(id);
    await page.waitForTimeout(700);
    let m = await menu();
    if (opts.menuLabel) {
        check(`${label}: menu offers Read it and Take something to eat`, m.some(x => /Read it/i.test(x)) && m.some(x => /Take something to eat/i.test(x)), { menu: m });
        await pick(opts.menuLabel); await page.waitForTimeout(900);
    }
    const items = await inv(), l = await logs();
    const got = items.find(i => new RegExp(itemRe).test(i));
    const s = await shot(`${label}-taken`);
    check(`${label}: item reached inventory with a toast`, got && l.toasts.some(t => toastRe.test(t)), { room: r, res: { ok: res.ok, reason: res.reason, picked: res.picked }, items, toasts: l.toasts });
    return got;
}

async function heldNotice(label, id, room, menuLabel) {
    await clearLogs();
    await interact(id); await page.waitForTimeout(700);
    if (menuLabel) { await pick(menuLabel); await page.waitForTimeout(700); }
    const l = await logs(), items = await inv();
    check(`${label}: already-holding notice, no second item`, l.toasts.some(t => /already have/i.test(t)) && items.length === (await inv()).length, { toasts: l.toasts, items }, await shot(`${label}-held`));
}


const mode = 'lab';
const log2 = () => page.evaluate(() => window.npcNeedsSystem.getLog().filter(e => /^magnet_|^serving_taken$|^used$/.test(e.ev)).map(e => `${e.ev}:${e.npc || ''}:${e.target || ''}:${JSON.stringify(e.room || '')}`));
const trayEl = (re) => page.evaluate(re => { const it = (window.inventory.items || []).find(i => new RegExp(re).test(i.scenarioData?.type)); return it ? it.scenarioData.id : null; }, 'cake|pizza');
async function take(label) {
    const rr = await goRoom('P2'); await clearLogs();
    const ir = await interact('p2_fridge'); await page.waitForTimeout(700);
    const mm = await menu();
    const pr = await pick('Take something to eat'); await page.waitForTimeout(1000);
    console.log('take debug', JSON.stringify({ rr, ir: { ok: ir.ok, reason: ir.reason, err: ir.err }, mm, pr }));
    const items = await inv();
    check(`${label}: fridge food reached the tray`, items.some(i => /dispensed_food/.test(i)), { items, toasts: (await logs()).toasts });
    return items;
}
await take('first take');
// 1. the tray menu on the food
await page.evaluate(() => { const it = window.inventory.items.find(i => /cake|pizza/.test(i.scenarioData?.type)); return window.__test.interactInventory(it.scenarioData.id); });
await page.waitForTimeout(700);
const m1 = await menu();
check('tray menu on fridge food offers Drop here and Eat', m1.some(x => /^(\d+\.\s*)?Drop here/.test(x)) && m1.some(x => /^(\d+\.\s*)?Eat/.test(x)), { menu: m1 }, await shot('menu'));
await page.keyboard.press('Escape'); await page.waitForTimeout(400);
// 2. carry it to open_plan (needs NPCs) and drop it
const r = await goRoom('open_plan');
await clearLogs();
const c0 = await page.evaluate(() => window.npcNeedsSystem.clockMs);
await page.evaluate(() => { const it = window.inventory.items.find(i => /cake|pizza/.test(i.scenarioData?.type)); return window.__test.interactInventory(it.scenarioData.id); });
await page.waitForTimeout(700);
// Hold the client's inventory remove back, so the server state after the drop alone can be read
const heldRemoves = [];
await page.route('**/inventory', async route => {
    const b = route.request().postData() || '';
    if (/"action_type":"remove"/.test(b) && /dispensed_food/.test(b)) heldRemoves.push(route); else await route.continue();
});
await pick('Drop here'); await page.waitForTimeout(2500);
const srvHeld = await page.evaluate(async () => { const g = window.breakEscapeConfig.gameId; const r = await fetch(`/break_escape/games/${g}/scenario`, { headers: { Accept: 'application/json' } }); const j = await r.json(); return (j.playerInventory || []).map(i => (i.scenarioData || i).id); });
check('server no longer holds the food after the drop, before the client remove is sent', heldRemoves.length === 1 && !srvHeld.some(i => /dispensed_food/.test(i)), { heldRemoves: heldRemoves.length, srvHeld });
await page.unroute('**/inventory');
for (const rt of heldRemoves) await rt.continue().catch(() => {});
await page.waitForTimeout(800);
const after = await foodInv();
const dropped = await page.evaluate(() => Object.values(window.rooms.open_plan.objects).filter(o => /^dispensed_food/.test(o.scenarioData?.id || '')).map(o => ({ id: o.scenarioData.id, takeable: o.scenarioData.takeable, x: Math.round(o.x), y: Math.round(o.y) })));
check('Drop here: tray empty, food standing in open_plan under its own id, not takeable', after.length === 0 && dropped.length === 1 && /__drop_/.test(dropped[0].id) && dropped[0].takeable === false, { room: r, after, dropped }, await shot('dropped'));
// server state: copy saved, slot free
const srv = await page.evaluate(async () => { const g = window.breakEscapeConfig.gameId; const r = await fetch(`/break_escape/games/${g}/room?room_id=open_plan`, { headers: { Accept: 'application/json' } }).catch(() => null); return r ? r.status : null; });
// 3. watch NPCs with needs
let events = [], shots = 0;
const t0 = Date.now();
while (Date.now() - t0 < 150000) {
    await page.waitForTimeout(5000);
    events = await log2();
    const nServ = events.filter(e => /^serving_taken/.test(e)).length;
    if (nServ > (log.lastServ || 0) || (shots === 0 && events.some(e => /magnet_seen/.test(e)))) { log.lastServ = nServ; await shot(`npcs-${shots++}`); }
    if (events.some(e => /magnet_finished|magnet_gone/.test(e))) break;
}
await shot('npcs-end');
fs.writeFileSync(`${outDir}/needs-log.json`, JSON.stringify(await page.evaluate(() => window.npcNeedsSystem.getLog()), null, 1) + '\n');
const served = events.filter(e => /^serving_taken/.test(e)).length;
check('NPCs with hunger saw the dropped food and were served', events.some(e => /magnet_placed/.test(e)) && served >= 1, { events: events.slice(0, 20), served, needsClockS: Math.round(((await page.evaluate(() => window.npcNeedsSystem.clockMs)) - c0) / 1000) });
// 4. a click on the dropped food cannot take it
const dropId = dropped[0]?.id;
const click = dropId ? await interact(dropId) : null;
await page.waitForTimeout(800);
check('the dropped food cannot be picked up again', (await foodInv()).length === 0, { click: click && { ok: click.ok, reason: click.reason }, items: await foodInv() });
// 5. take another from the fridge after the drop (slot freed), then Eat it
const second = await take('second take after the drop');
await page.evaluate(() => { const it = window.inventory.items.find(i => /cake|pizza/.test(i.scenarioData?.type)); return window.__test.interactInventory(it.scenarioData.id); });
await page.waitForTimeout(700);
await clearLogs();
await pick('Eat'); await page.waitForTimeout(1000);
const l = await logs(), after2 = await foodInv();
check('Eat: item gone from the tray, eating sound played', after2.length === 0 && l.sounds.includes('eat_snack'), { sounds: l.sounds, toasts: l.toasts, after2 });
const again = await take('third take after Eat');
check('page errors 0', errs.length === 0, { errs });
const summary = { gid, passed: log.checks.filter(c => c.pass).length, failed: log.checks.filter(c => !c.pass).length, pageErrors: errs.length,
    checks: log.checks.map(c => ({ name: c.name, pass: c.pass, shot: c.shot, ...(c.pass ? {} : c)})) };
fs.writeFileSync(`${outDir}/summary.json`, JSON.stringify({ ...summary, magnetEvents: events }, null, 1) + '\n');
await browser.close();
process.exit(log.checks.every(c => c.pass) ? 0 : 1);
