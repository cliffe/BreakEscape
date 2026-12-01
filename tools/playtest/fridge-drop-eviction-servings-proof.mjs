// Fridge food drop eviction, servings live proof (lab_physical_pentest). Based on
// fridge-drop-eviction-proof.mjs, which could not check the <id>_servings global: no NPC had eaten a
// serving in P2. Here food is taken from the P2 fridge and dropped in open_plan, where hungry staff
// eat it a serving at a time (2 servings per copy).
//
// Copy 1 is dropped, then the first serving_taken for it is awaited. The needs clock is stopped for
// the rest of the test with window.npcNeedsSystem.control(npcId, 'suspend') for every NPC, in the same
// page task that sees the serving (the engine's own suspend command, the one eventMappings use), so
// copy 1 keeps 1 serving. Copies 2 to 6 are dropped, then the sixth drop evicts copy 1. After drop 6 and
// after a reload the client and the server must not hold copy 1 or its <id>_servings global.
//   node tools/playtest/fridge-drop-eviction-servings-proof.mjs <gameId> [port] [outDir]
// Server reads: GET /room/open_plan and GET /scenario, plus a read-only rails runner (droppedItems,
// open_plan objects_added and the _servings globals). The client syncs every 30 s (state-sync.js), so
// the server is read after a 35 s wait. Run from the worktree root.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const require = createRequire('/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/node_modules/');
const { chromium } = require('playwright-core');
const EXEC = '/home/cliffe/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell';
const [gid, port = '3408', outDir = 'tmp/handover/eviction/servings'] = process.argv.slice(2);
const TAKE_ROOM = 'P2';
const DROP_ROOM = 'open_plan';
const DROPS = 6;
const CAP = 5;
const DROP_SEP = '__drop_';
const SYNC_WAIT_MS = 35000;
const root = process.cwd();
const base = `http://127.0.0.1:${port}/break_escape/games/${gid}`;
const scratch = '/tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/8283500f-3c4f-4161-89a8-9c5472a00859/scratchpad';
const runnerFile = `${scratch}/eviction-servings-read-state.rb`;
fs.mkdirSync(outDir, { recursive: true });
fs.mkdirSync(scratch, { recursive: true });
fs.writeFileSync(runnerFile, `ps = BreakEscape::Game.find(${Number(gid)}).player_state\nputs JSON.generate(\n  droppedItems: ps['droppedItems'],\n  open_plan_objects_added: (ps.dig('room_states', '${DROP_ROOM}', 'objects_added') || []).map { |o| o['id'] },\n  servings: (ps['globalVariables'] || {}).select { |k, _| k.end_with?('_servings') }\n)\n`);

const browser = await chromium.launch({ headless: true, executablePath: EXEC });
const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
const errs = [];
page.on('pageerror', e => errs.push(String(e).slice(0, 300)));
await page.addInitScript(() => { try { localStorage.setItem('tutorial_declined', 'true'); } catch (e) {} });
const log = { gid, takeRoom: TAKE_ROOM, dropRoom: DROP_ROOM, shortcut: "window.npcNeedsSystem.control(npcId, 'suspend') for every NPC state, fired in the same page task as the first serving_taken for copy 1", checks: [], dropOrder: [], snapshots: {} };
const check = (name, pass, detail = {}, shotPath = null) => { log.checks.push({ name, pass: !!pass, ...detail, shot: shotPath }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail).slice(0, 500)); };
const shot = async (name) => { const p = `${outDir}/${name}.png`; await page.screenshot({ path: p }); return p; };
const sleep = ms => page.waitForTimeout(ms);

async function loadGame() {
    await page.goto(`http://127.0.0.1:${port}/break_escape/games/${gid}?skip_resume=1`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.gameScenario && window.rooms && window.__test && window.player?.body && window.dispensers && window.npcNeedsSystem, null, { timeout: 90000 });
    await sleep(2000);
    await page.keyboard.press('Escape');
    await closeMinigames();
    await page.evaluate(() => window.__test.throttleFps(20));
}
async function closeMinigames() {
    for (let i = 0; i < 30; i++) {
        const mg = await page.evaluate(() => window.__test.getState().activeMinigame?.id || null);
        if (!mg) return;
        if (mg === 'person-chat' || mg === 'title-screen') await page.keyboard.press('Space');
        await page.evaluate(() => { try { window.__test.minigame.close(); } catch (e) {} });
        await sleep(500);
    }
}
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
        await sleep(1500);
    }
    await sleep(800);
    await closeMinigames();
}
const interact = (id) => page.evaluate(i => window.__test.interact(i).catch(e => ({ ok: false, err: String(e) })), id);
const menu = () => page.evaluate(() => [...document.querySelectorAll('#be-interaction-menu .be-im-item')].map(e => e.textContent.trim()));
const pick = (label) => page.evaluate(l => window.__test.chooseInteractionMenu(l).catch(e => ({ ok: false, err: String(e) })), label);
const trayFood = () => page.evaluate(() => (window.inventory?.items || []).map(i => i.scenarioData?.id).filter(id => /^dispensed_food/.test(id || '')));
const roomDrops = (room) => page.evaluate(([r, sep]) => Object.keys(window.rooms?.[r]?.objects || {}).filter(id => id.includes(sep)), [room, DROP_SEP]);
const clientServings = (id) => page.evaluate(k => {
    const g = window.gameState?.globalVariables || {};
    return Object.prototype.hasOwnProperty.call(g, k) ? g[k] : null;
}, `${id}_servings`);
const globalsHas = (key) => page.evaluate(k => !!window.gameState?.globalVariables && Object.prototype.hasOwnProperty.call(window.gameState.globalVariables, k), key);
const suspendAllNeeds = () => page.evaluate(() => {
    const sys = window.npcNeedsSystem;
    const ids = [...sys.states.keys()];
    for (const id of ids) sys.control(id, 'suspend');
    return ids;
});

async function serverRoomDrops() {
    const j = await (await fetch(`${base}/room/${DROP_ROOM}`, { headers: { Accept: 'application/json' } })).json();
    const objs = j.room?.objects;
    const list = Array.isArray(objs) ? objs : Object.values(objs || {});
    return list.map(o => o?.id).filter(id => typeof id === 'string' && id.includes(DROP_SEP));
}
async function serverScenarioServingsKeys() {
    const j = await (await fetch(`${base}/scenario`, { headers: { Accept: 'application/json' } })).json();
    return Object.keys(j.globalVariables || {}).filter(k => /_servings$/.test(k));
}
function serverPlayerState() {
    const out = execFileSync('bin/rails', ['runner', runnerFile], { cwd: root, encoding: 'utf8', env: { ...process.env, BUNDLE_PATH: process.env.BUNDLE_PATH || '/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/vendor/bundle' }, stdio: ['ignore', 'pipe', 'pipe'] });
    const line = out.trim().split('\n').filter(l => l.startsWith('{')).pop();
    return JSON.parse(line);
}

async function takeFood(n) {
    await goRoom(TAKE_ROOM);
    await interact('p2_fridge'); await sleep(700);
    await pick('Take something to eat'); await sleep(1000);
    const tray = await trayFood();
    check(`take ${n}: fridge food in the tray`, tray.length === 1, { tray });
    return tray;
}
async function dropFood(n) {
    const before = await roomDrops(DROP_ROOM);
    const tray = (await trayFood())[0];
    await page.evaluate(id => window.__test.interactInventory(id), tray); await sleep(700);
    const m = await menu();
    await pick('Drop here'); await sleep(2000);
    const after = await roomDrops(DROP_ROOM);
    const added = after.filter(id => !before.includes(id));
    log.dropOrder.push(added[0] || null);
    const expectedCount = Math.min(n, CAP);
    check(`drop ${n}: one new copy in ${DROP_ROOM}, client holds ${expectedCount}`, added.length === 1 && after.length === expectedCount, { added, clientDrops: after, menu: m, trayAfter: await trayFood() });
    return { before, after, added };
}

let copy1 = null;
try {
    await loadGame();
    await goRoom(TAKE_ROOM);
    await takeFood(1);
    await goRoom(DROP_ROOM);
    const d1 = await dropFood(1);
    copy1 = d1.added[0];
    log.copy1 = copy1;
    await page.evaluate(id => { window.__copy1Sprite = window.rooms.open_plan.objects[id]; }, copy1);

    // Wait for the first serving of copy 1, then stop every NPC's needs in that same task.
    const hitHandle = await page.waitForFunction((id) => {
        const sys = window.npcNeedsSystem;
        const hit = sys.getLog().find(e => e.ev === 'serving_taken' && e.target === id);
        if (!hit) return false;
        for (const npc of [...sys.states.keys()]) sys.control(npc, 'suspend');
        return { hit, suspended: [...sys.states.keys()] };
    }, copy1, { timeout: 420000, polling: 100 });
    const servingInfo = await hitHandle.jsonValue();
    log.servingTaken = servingInfo.hit;
    log.suspendedNpcs = servingInfo.suspended;
    const clientAtServing = await clientServings(copy1);
    check('serving: copy 1 has serving_taken with 1 left', servingInfo.hit.left === 1 && clientAtServing === 1, { npc: servingInfo.hit.npc, left: servingInfo.hit.left, clientServings: clientAtServing, suspended: servingInfo.suspended });
    await sleep(SYNC_WAIT_MS);
    const serverAtServing = serverPlayerState();
    log.snapshots.serverAtServing = serverAtServing;
    check('serving: server holds copy 1 servings = 1 after a sync', serverAtServing.servings[`${copy1}_servings`] === 1 && (serverAtServing.droppedItems || []).includes(copy1), { serverServings: serverAtServing.servings[`${copy1}_servings`] ?? null, droppedItems: serverAtServing.droppedItems });

    for (let n = 2; n <= DROPS; n++) {
        await takeFood(n);
        await goRoom(DROP_ROOM);
        if (n === DROPS) {
            log.snapshots.clientServingsBeforeSixth = await clientServings(copy1);
            check('before drop 6: copy 1 still at 1 serving', log.snapshots.clientServingsBeforeSixth === 1, { clientServings: log.snapshots.clientServingsBeforeSixth });
        }
        await dropFood(n);
        await sleep(800);
    }

    // After drop 6 (client)
    const first = copy1;
    const clientDrops = await roomDrops(DROP_ROOM);
    const sprite = await page.evaluate(() => { const s = window.__copy1Sprite; return s ? { destroyed: !s.scene || s.active === false, active: s.active ?? null, hasScene: !!s.scene } : null; });
    const dropEntryGone = await page.evaluate(id => !(id in (window.rooms?.open_plan?.objects || {})), first);
    check('after drop 6: client shows exactly 5 dropped copies, the oldest removed', clientDrops.length === CAP && !clientDrops.includes(first) && JSON.stringify(clientDrops) === JSON.stringify(log.dropOrder.slice(1)), { clientDrops, expectFive: log.dropOrder.slice(1), oldest: first });
    check('after drop 6: copy 1 sprite is destroyed and off the room map', !!sprite && sprite.destroyed && dropEntryGone, { sprite, dropEntryGone });
    const servingsGoneClient = !(await globalsHas(`${first}_servings`));
    check('after drop 6: copy 1 <id>_servings global is gone from the client', servingsGoneClient, { clientServingsAfter: await clientServings(first) });
    await sleep(1000);
    const shot6 = await shot('after-drop6');
    log.snapshots.clientAfterSix = clientDrops;

    // Server, after a sync (35 s) and again a second sync later (null-delete must not bring it back)
    await sleep(SYNC_WAIT_MS);
    const srv6 = serverPlayerState();
    log.snapshots.serverStateAfterSix = srv6;
    const srvRoom6 = await serverRoomDrops();
    check('after drop 6: server open_plan objects_added holds drops 2 to 6 in order, no copy 1', JSON.stringify(srv6.open_plan_objects_added.filter(id => id.includes(DROP_SEP))) === JSON.stringify(log.dropOrder.slice(1)), { serverRoom: srv6.open_plan_objects_added, expect: log.dropOrder.slice(1) });
    check('after drop 6: server droppedItems holds drops 2 to 6, copy 1 absent', JSON.stringify((srv6.droppedItems || []).filter(id => id.includes(DROP_SEP))) === JSON.stringify(log.dropOrder.slice(1)) && !(srv6.droppedItems || []).includes(first), { droppedItems: srv6.droppedItems });
    check('after drop 6: server has no copy 1 servings global', !(`${first}_servings` in srv6.servings), { servingsKeys: Object.keys(srv6.servings), scenarioServingsKeys: await serverScenarioServingsKeys() });
    check('after drop 6: GET /room/open_plan agrees with the client', JSON.stringify(srvRoom6) === JSON.stringify(log.dropOrder.slice(1)), { serverRoomEndpoint: srvRoom6 });

    await sleep(SYNC_WAIT_MS);
    const srv6b = serverPlayerState();
    log.snapshots.serverStateAfterSixSecondSync = srv6b;
    check('after drop 6, a later sync: copy 1 servings global not sent back to the server', !(`${first}_servings` in srv6b.servings), { servingsKeys: Object.keys(srv6b.servings), serverDroppedItems: srv6b.droppedItems });
    check('after drop 6, a later sync: client still has no copy 1 servings global', !(await globalsHas(`${first}_servings`)), {});

    // Reload
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
    await loadGame();
    const stoppedAfterReload = await suspendAllNeeds();
    await goRoom(DROP_ROOM);
    await sleep(1500);
    const reloadDrops = await roomDrops(DROP_ROOM);
    check('after reload: copy 1 does not come back, drops 2 to 6 are there in order', JSON.stringify(reloadDrops) === JSON.stringify(log.dropOrder.slice(1)) && !reloadDrops.includes(first), { reloadDrops, expect: log.dropOrder.slice(1) });
    const reloadServingsPresent = await globalsHas(`${first}_servings`);
    check('after reload: client has no copy 1 servings global', !reloadServingsPresent, { reloadServingsPresent, stoppedNpcsAfterReload: stoppedAfterReload });
    const shotR = await shot('after-reload');
    const srvR = serverPlayerState();
    log.snapshots.serverStateAfterReload = srvR;
    check('after reload: server has drops 2 to 6, no copy 1, no copy 1 servings global', JSON.stringify(srvR.open_plan_objects_added.filter(id => id.includes(DROP_SEP))) === JSON.stringify(log.dropOrder.slice(1)) && !(srvR.droppedItems || []).includes(first) && !(`${first}_servings` in srvR.servings), { serverRoom: srvR.open_plan_objects_added, droppedItems: srvR.droppedItems, servingsKeys: Object.keys(srvR.servings) });
    check('page errors 0', errs.length === 0, { errs });

    log.screenshots = { afterDrop6: shot6, afterReload: shotR };
} catch (e) {
    log.failure = String(e).slice(0, 500);
    log.needsLogTail = await page.evaluate(() => window.npcNeedsSystem?.getLog().slice(-40) || null).catch(() => null);
    log.clientServingsNow = copy1 ? await clientServings(copy1).catch(() => null) : null;
    console.log('FAIL run aborted:', log.failure);
    check('run completed without an exception', false, { failure: log.failure });
    check('page errors 0', errs.length === 0, { errs });
}

const summary = { gid, takeRoom: TAKE_ROOM, dropRoom: DROP_ROOM, cap: CAP, shortcut: log.shortcut, copy1: log.copy1 ?? null, dropOrder: log.dropOrder,
    servingTaken: log.servingTaken ?? null, suspendedNpcs: log.suspendedNpcs ?? null,
    screenshots: log.screenshots ?? null, pageErrors: errs, snapshots: log.snapshots, failure: log.failure ?? null, needsLogTail: log.needsLogTail ?? null,
    passed: log.checks.filter(c => c.pass).length, failed: log.checks.filter(c => !c.pass).length, checks: log.checks };
fs.writeFileSync(`${outDir}/summary.json`, JSON.stringify(summary, null, 2) + '\n');
await browser.close();
process.exit(log.checks.every(c => c.pass) ? 0 : 1);
