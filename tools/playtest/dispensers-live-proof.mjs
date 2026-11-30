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
const [gid, port = '3404', outDir = 'tmp/handover/dispensers/live', mode = 'lab'] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ headless: true, executablePath: EXEC });
const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
const errs = [];
page.on('pageerror', e => errs.push(String(e).slice(0, 300)));
await page.addInitScript(() => { try { localStorage.setItem('tutorial_declined', 'true'); } catch (e) {} });
await page.goto(`http://127.0.0.1:${port}/break_escape/games/${gid}?skip_resume=1`, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForFunction(() => window.gameScenario && window.rooms && window.__test && window.player?.body && window.dispensers, null, { timeout: 90000 });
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
await page.evaluate(() => { const loop = window.game.sys.game.loop, raf = loop.raf; if (loop.actualFps < 10 && !raf.isSetTimeOut) { const cb = raf.callback; raf.stop(); raf.start(cb, true, 4); } loop.smoothStep = false; loop.minFps = 1; window.game.physics.world.setFPS(20); });
await page.evaluate(() => {
    window.__sounds = []; window.__toasts = [];
    const sm = window.soundManager, play = sm.play.bind(sm);
    sm.play = (n, ...r) => { window.__sounds.push(n); return play(n, ...r); };
    const ga = window.gameAlert;
    window.gameAlert = (m, ...r) => { window.__toasts.push(String(m)); return ga?.(m, ...r); };
});
const log = { gid, mode, checks: [], errs, closed };
const shot = async (name) => { await page.screenshot({ path: `${outDir}/${mode}-${name}.png` }); return `${outDir}/${mode}-${name}.png`; };
const check = (name, pass, detail = {}, shotPath = null) => { log.checks.push({ name, pass: !!pass, ...detail, shot: shotPath }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail).slice(0, 300)); };
const inv = () => page.evaluate(() => (window.inventory?.items || []).map(i => i.scenarioData?.id + ':' + i.scenarioData?.type));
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

const SPECS = mode === 'lab'
    ? { coffee: ['open_plan', 'coffee_station'], water: ['P2', 'P2_water_cooler1_61'], fridge: ['P2', 'p2_fridge'] }
    : { coffee: ['kitchen', 'coffee_station'], water: ['kitchen', 'kitchen_water_cooler1_61'], fridge: ['kitchen', 'test_fridge'] };

// coffee
await useDispenser('coffee', SPECS.coffee[0], SPECS.coffee[1], 'dispensed_coffee', /pour a coffee/i);
check('coffee: server holds it (second dispense answers held)', (await serverHolds(SPECS.coffee[1])).held);
await heldNotice('coffee', SPECS.coffee[1]);
await consume('^coffee', 'coffee');
const again = await serverHolds(SPECS.coffee[1]);
check('coffee: after consuming, the server dispenses another (removal synced)', again.success && !again.held, again);
await page.evaluate(() => window.__test.inventoryDump?.());
// leave that second server-side coffee: remove it on both sides so later counts are clean
await page.evaluate(async () => { const g = window.breakEscapeConfig.gameId; await fetch(`/break_escape/games/${g}/inventory`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json', 'X-CSRF-Token': document.querySelector('meta[name="csrf-token"]')?.content || '' }, body: JSON.stringify({ action_type: 'remove', item: { id: 'dispensed_coffee' } }) }); });

// water (Tiled decor sprite: real click)
await useDispenser('water', SPECS.water[0], SPECS.water[1], 'dispensed_water', /fill a glass of water/i);
await heldNotice('water', SPECS.water[1]);
await consume('^water_glass|water', 'water');

// fridge: take, eat, repeat until both cake and pizza have appeared
const seen = new Set(); const fridgeRuns = [];
for (let i = 0; i < 30 && seen.size < 2; i++) {
    const got = await useDispenser(`fridge${i}`, SPECS.fridge[0], SPECS.fridge[1], 'dispensed_food', /from the fridge/i, { menuLabel: 'Take something to eat' });
    if (!got) break;
    const type = await page.evaluate(() => (window.inventory.items.find(it => it.scenarioData?.id === 'dispensed_food') || {}).scenarioData?.type);
    seen.add(/cake/.test(type) ? 'cake' : /pizza/.test(type) ? 'pizza' : type);
    fridgeRuns.push(type);
    if (i === 0) await heldNotice('fridge', SPECS.fridge[1], SPECS.fridge[0], 'Take something to eat');
    await consume('cake|pizza', `fridge ${type}`);
}
check('fridge: both cake and pizza appeared', seen.has('cake') && seen.has('pizza'), { fridgeRuns });

// fridge Read it still shows the clue
await goRoom(SPECS.fridge[0]); await clearLogs();
await interact(SPECS.fridge[1]); await page.waitForTimeout(700);
await pick('Read it'); await page.waitForTimeout(1200);
const readText = await page.evaluate(() => document.body.innerText);
check('fridge: Read it shows the rota clue', /FRIDGE DOOR/i.test(readText), { snippet: (readText.match(/FRIDGE DOOR[^\n]*/i) || [])[0] }, await shot('fridge-read'));

check('page errors 0', errs.length === 0, { errs });
// Committed evidence stays short: pass/fail per check. The full log only when FULL_LOG names a file.
const summary = { gid, mode, passed: log.checks.filter(c => c.pass).length, failed: log.checks.filter(c => !c.pass).length,
    pageErrors: errs.length, checks: log.checks.map(c => ({ name: c.name, pass: c.pass, shot: c.shot })) };
fs.writeFileSync(`${outDir}/${mode}-summary.json`, JSON.stringify(summary, null, 1) + '\n');
if (process.env.FULL_LOG) fs.writeFileSync(process.env.FULL_LOG, JSON.stringify(log, null, 1));
await browser.close();
process.exit(log.checks.every(c => c.pass) ? 0 : 1);
