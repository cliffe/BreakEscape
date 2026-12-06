// Fridge food drop eviction live proof (lab_physical_pentest). Copy of fridge-drop-live-proof.mjs.
// Six fridge takes, each dropped in P2 (the kitchen, unlocked, no staff present at the start). After the
// sixth drop the oldest copy must be gone on the client (evictOldDrops), on the server (room objects_added,
// droppedItems, the <id>_servings global), and after a reload.
//   node tools/playtest/fridge-drop-eviction-proof.mjs <gameId> [port] [outDir]
// The server reads come from GET /room/P2 and GET /scenario (globalVariables) plus a read-only rails runner
// (droppedItems and room_states, which no GET returns). Run from the worktree root.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
const require = createRequire('/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/node_modules/');
const { chromium } = require('playwright-core');
const EXEC = '/home/cliffe/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell';
const [gid, port = '3408', outDir = 'tmp/handover/eviction'] = process.argv.slice(2);
const ROOM = 'P2';
const DROPS = 6;
const CAP = 5;
const DROP_SEP = '__drop_';
const root = process.cwd();
const base = `http://127.0.0.1:${port}/break_escape/games/${gid}`;
const runnerFile = '/tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/8283500f-3c4f-4161-89a8-9c5472a00859/scratchpad/eviction-read-state.rb';
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(runnerFile, `g = BreakEscape::Game.find(${Number(gid)})\nps = g.player_state\nputs JSON.generate(\n  droppedItems: ps['droppedItems'],\n  p2_objects_added: (ps.dig('room_states', '${ROOM}', 'objects_added') || []).map { |o| o['id'] },\n  servings_globals: (ps['globalVariables'] || {}).keys.grep(/_servings\\z/)\n)\n`);

const browser = await chromium.launch({ headless: true, executablePath: EXEC });
const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
const errs = [];
page.on('pageerror', e => errs.push(String(e).slice(0, 300)));
await page.addInitScript(() => { try { localStorage.setItem('tutorial_declined', 'true'); } catch (e) {} });
const log = { gid, room: ROOM, checks: [], dropOrder: [], snapshots: {} };
const check = (name, pass, detail = {}, shotPath = null) => { log.checks.push({ name, pass: !!pass, ...detail, shot: shotPath }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail).slice(0, 400)); };
const shot = async (name) => { const p = `${outDir}/${name}.png`; await page.screenshot({ path: p }); return p; };

async function loadGame() {
    await page.goto(`http://127.0.0.1:${port}/break_escape/games/${gid}?skip_resume=1`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.gameScenario && window.rooms && window.__test && window.player?.body && window.dispensers && window.npcNeedsSystem, null, { timeout: 90000 });
    await page.waitForTimeout(2000);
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
        await page.waitForTimeout(500);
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
        await page.waitForTimeout(1500);
    }
    await page.waitForTimeout(800);
    await closeMinigames();
}
const interact = (id) => page.evaluate(i => window.__test.interact(i).catch(e => ({ ok: false, err: String(e) })), id);
const menu = () => page.evaluate(() => [...document.querySelectorAll('#be-interaction-menu .be-im-item')].map(e => e.textContent.trim()));
const pick = (label) => page.evaluate(l => window.__test.chooseInteractionMenu(l).catch(e => ({ ok: false, err: String(e) })), label);
const trayFood = () => page.evaluate(() => (window.inventory?.items || []).map(i => i.scenarioData?.id).filter(id => /^dispensed_food/.test(id || '')));
const roomDrops = () => page.evaluate((sep) => Object.keys(window.rooms?.[window.__roomId || 'P2']?.objects || {}).filter(id => id.includes(sep)), DROP_SEP);
const globalsHas = (key) => page.evaluate(k => !!window.gameState?.globalVariables && Object.prototype.hasOwnProperty.call(window.gameState.globalVariables, k), key);

async function serverRoomDrops() {
    const j = await (await fetch(`${base}/room/${ROOM}`, { headers: { Accept: 'application/json' } })).json();
    const objs = j.room?.objects;
    const list = Array.isArray(objs) ? objs : Object.values(objs || {});
    return list.map(o => o?.id).filter(id => typeof id === 'string' && id.includes(DROP_SEP));
}
async function serverScenarioGlobals() {
    const j = await (await fetch(`${base}/scenario`, { headers: { Accept: 'application/json' } })).json();
    return Object.keys(j.globalVariables || {}).filter(k => /_servings$/.test(k));
}
function serverPlayerState() {
    const out = execFileSync('bin/rails', ['runner', runnerFile], { cwd: root, encoding: 'utf8', env: { ...process.env, BUNDLE_PATH: process.env.BUNDLE_PATH || '/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/vendor/bundle' }, stdio: ['ignore', 'pipe', 'pipe'] });
    const line = out.trim().split('\n').filter(l => l.startsWith('{')).pop();
    return JSON.parse(line);
}

async function takeFood(n) {
    await goRoom(ROOM);
    await interact('p2_fridge'); await page.waitForTimeout(700);
    await pick('Take something to eat'); await page.waitForTimeout(1000);
    const tray = await trayFood();
    check(`take ${n}: fridge food in the tray`, tray.length === 1, { tray });
    return tray;
}
async function dropFood(n) {
    const before = await roomDrops();
    const tray = (await trayFood())[0];
    await page.evaluate(id => window.__test.interactInventory(id), tray); await page.waitForTimeout(700);
    const m = await menu();
    await pick('Drop here'); await page.waitForTimeout(2000);
    const after = await roomDrops();
    const added = after.filter(id => !before.includes(id));
    log.dropOrder.push(added[0] || null);
    const expectedCount = Math.min(n, CAP);
    check(`drop ${n}: one new copy in ${ROOM}, client holds ${expectedCount}`, added.length === 1 && after.length === expectedCount, { added, clientDrops: after, menu: m, trayAfter: await trayFood() });
    return { before, after, added };
}

await loadGame();
await goRoom(ROOM);
let firstSprite = null;
for (let n = 1; n <= DROPS; n++) {
    await takeFood(n);
    if (n === DROPS) {
        // Probe the oldest copy before the sixth drop: its sprite object and servings global.
        const probe = await page.evaluate((sep) => {
            const objs = window.rooms.P2.objects;
            const first = Object.keys(objs).find(id => id.includes(sep));
            window.__probe = { first, sprite: objs[first] };
            return { first, hadServings: !!window.gameState?.globalVariables && Object.prototype.hasOwnProperty.call(window.gameState.globalVariables, `${first}_servings`) };
        }, DROP_SEP);
        log.firstCopy = probe.first;
        log.firstCopyServingsGlobalBeforeSixth = probe.hadServings;
        firstSprite = probe.first;
    }
    await dropFood(n);
    await page.waitForTimeout(800);
}

// After the sixth drop
const first = log.firstCopy;
const clientDrops = await roomDrops();
const sprite = await page.evaluate(() => { const s = window.__probe?.sprite; return s ? { destroyed: !s.scene || s.active === false, active: s.active ?? null, hasScene: !!s.scene } : null; });
const dropEntryGone = await page.evaluate(() => !(window.__probe?.first in (window.rooms?.P2?.objects || {})));
check('after drop 6: client shows exactly 5 dropped copies, the oldest removed', clientDrops.length === CAP && !clientDrops.includes(first) && JSON.stringify(clientDrops) === JSON.stringify(log.dropOrder.slice(1)), { clientDrops, expectFive: log.dropOrder.slice(1), oldest: first });
check('after drop 6: the oldest copy sprite is destroyed and off the room map', !!sprite && sprite.destroyed && dropEntryGone, { sprite, dropEntryGone });
const servingsAfter = await globalsHas(`${first}_servings`);
check('after drop 6: the oldest copy has no <id>_servings global in the client', !servingsAfter, { servingsGlobalPresentBefore: log.firstCopyServingsGlobalBeforeSixth, servingsGlobalPresentAfter: servingsAfter, note: log.firstCopyServingsGlobalBeforeSixth ? '' : 'no servings global existed before the sixth drop (no NPC had eaten it), so the deletion path is not exercised live' });
await page.waitForTimeout(1000);
const shot6 = await shot('after-drop6');
log.snapshots.clientAfterSix = clientDrops;
log.snapshots.serverRoomAfterSix = await serverRoomDrops();
log.snapshots.serverGlobalsAfterSix = await serverScenarioGlobals();
log.snapshots.serverStateAfterSix = serverPlayerState();
const srv6 = log.snapshots.serverStateAfterSix;
check('after drop 6: server room objects_added has the 5 newest drops, in order', JSON.stringify(srv6.p2_objects_added.filter(id => id.includes(DROP_SEP))) === JSON.stringify(log.dropOrder.slice(1)), { serverRoom: srv6.p2_objects_added, expect: log.dropOrder.slice(1) });
check('after drop 6: server droppedItems has the 5 newest drops, oldest absent', JSON.stringify((srv6.droppedItems || []).filter(id => id.includes(DROP_SEP))) === JSON.stringify(log.dropOrder.slice(1)) && !(srv6.droppedItems || []).includes(first), { droppedItems: srv6.droppedItems });
check('after drop 6: server has no servings global for the oldest copy', !srv6.servings_globals.includes(`${first}_servings`) && !log.snapshots.serverGlobalsAfterSix.includes(`${first}_servings`), { servings_globals: srv6.servings_globals, scenarioGlobals: log.snapshots.serverGlobalsAfterSix });
check('after drop 6 : server room endpoint agrees with the client', JSON.stringify(log.snapshots.serverRoomAfterSix) === JSON.stringify(log.dropOrder.slice(1)), { serverRoomEndpoint: log.snapshots.serverRoomAfterSix });

// Reload
await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
await loadGame();
await goRoom(ROOM);
await page.waitForTimeout(1500);
const reloadDrops = await roomDrops();
check('after reload: oldest copy does not come back, the 5 newest are still there in order', JSON.stringify(reloadDrops) === JSON.stringify(log.dropOrder.slice(1)) && !reloadDrops.includes(first), { reloadDrops, expect: log.dropOrder.slice(1) });
const reloadServingsPresent = await globalsHas(`${first}_servings`);
check('after reload: no servings global for the oldest copy', !reloadServingsPresent, { reloadServingsPresent });
const shotR = await shot('after-reload');
log.snapshots.serverStateAfterReload = serverPlayerState();
const srvR = log.snapshots.serverStateAfterReload;
check('after reload: server still holds the 5 newest and not the oldest', JSON.stringify(srvR.p2_objects_added.filter(id => id.includes(DROP_SEP))) === JSON.stringify(log.dropOrder.slice(1)) && !(srvR.droppedItems || []).includes(first), { serverRoom: srvR.p2_objects_added, droppedItems: srvR.droppedItems });
check('page errors 0', errs.length === 0, { errs });

const summary = { gid, room: ROOM, cap: CAP, dropOrder: log.dropOrder, oldestCopy: first, firstCopyServingsGlobalBeforeSixth: log.firstCopyServingsGlobalBeforeSixth,
    screenshots: { afterDrop6: shot6, afterReload: shotR }, pageErrors: errs, snapshots: log.snapshots,
    passed: log.checks.filter(c => c.pass).length, failed: log.checks.filter(c => !c.pass).length, checks: log.checks };
fs.writeFileSync(`${outDir}/summary.json`, JSON.stringify(summary, null, 2) + '\n');
await browser.close();
process.exit(log.checks.every(c => c.pass) ? 0 : 1);
