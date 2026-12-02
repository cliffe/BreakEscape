// Live proof for NPCs opening a closed room (NPC_UNLOADED_ROOM_PLAN.md 6.6). Stage 1a variants:
//   refusals  window.openRoomForNpc on the pantry (gate) and store (locked) doors: no /unlock
//             request, neither room in unlockedRooms.
//   opener    the kitchen door, unloaded then (second game, kitchen loaded and shut): { ok, why:
//             'opened' }, one animated door, door_opened_by_npc and no door_opened, a door_release
//             sound with a lock_interact_N key, gridSeq moved, kitchen unlocked on the server.
// Usage: PLAYTEST_PORT=3431 tools/playtest/new-game.sh test_needs_open_room   (prints the game id)
//        node tools/playtest/needs-open-room-proof.mjs <gameId> <port> <outDir> <variant> [loaded]
// Exit code 1 on any FAIL. STATUS: written in stage 1a but not yet run (no Mission row existed for
// test_needs_open_room, so new-game.sh could not make a game).
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire('/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/node_modules/');
const { chromium } = require('playwright-core');
const EXEC = '/home/cliffe/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell';
const [gid, port = '3431', outDir = 'tmp/handover/lpp-dispensers/open-room', variant = 'refusals', loadedArg = ''] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ headless: true, executablePath: EXEC });
const page = await browser.newPage({ viewport: { width: 1280, height: 640 } });
const errs = [];
const unlockReqs = [];
page.on('pageerror', e => errs.push(String(e).slice(0, 300)));
page.on('request', r => { if (r.method() === 'POST' && /\/unlock(\?|$)/.test(r.url())) unlockReqs.push(r.postData()); });
await page.addInitScript(() => { try { localStorage.setItem('tutorial_declined', 'true'); } catch (e) {} });
await page.goto(`http://127.0.0.1:${port}/break_escape/games/${gid}?skip_resume=1`, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForFunction(() => window.gameScenario && window.rooms && window.__test && window.player?.body && window.openRoomForNpc, null, { timeout: 90000 });
await page.waitForTimeout(2000);
const ev = (fn, arg) => page.evaluate(fn, arg);
const t = (ms) => page.waitForTimeout(ms);
for (let i = 0; i < 30; i++) {
    const mg = await ev(() => window.__test.getState().activeMinigame?.id || null);
    if (!mg) break;
    if (mg === 'person-chat' || mg === 'title-screen') await page.keyboard.press('Space');
    await ev(() => { try { window.__test.minigame.close(); } catch (e) {} });
    await t(500);
}
await ev(() => window.__test.throttleFps(20));

let failed = false;
const check = (name, pass, detail = {}) => { if (!pass) failed = true; console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail).slice(0, 400)); };

async function openFor(room, npc = 'ann') {
    return ev(async ({ room, npc }) => {
        const s = window.rooms.office.doorSprites.find(d => d.doorProperties.connectedRoom === room && d.active !== false);
        if (!s) return { missing: true };
        return await window.openRoomForNpc(s, npc);
    }, { room, npc });
}
// A server-side check that a room is open to this game: the room endpoint refuses a room that is not.
const roomStatus = (room) => ev(async ({ gid, room }) => (await fetch(`/break_escape/games/${gid}/room/${room}`, { credentials: 'same-origin' })).status, { gid, room });
const shotPath = (n) => `${outDir}/${variant}-${n}.png`;

if (variant === 'refusals') {
    const before = unlockReqs.length;
    const pantry = await openFor('pantry');
    const store = await openFor('store');
    check('pantry refused as gate', pantry.ok === false && pantry.why === 'gate', pantry);
    check('store refused as locked', store.ok === false && store.why === 'locked', store);
    check('no /unlock request sent', unlockReqs.length === before, { sent: unlockReqs.slice(before) });
    const sp = await roomStatus('pantry'), ss = await roomStatus('store');
    check('server still refuses pantry and store', sp !== 200 && ss !== 200, { pantry: sp, store: ss });
    check('pantry and store not loaded', await ev(() => !window.rooms.pantry && !window.rooms.store));
    await page.screenshot({ path: shotPath('after') });
} else if (variant === 'opener') {
    const loaded = loadedArg === 'loaded';
    if (loaded) {
        await ev(async () => { await window.loadRoom('kitchen'); });
        await t(500);
        check('kitchen loaded with its door shut', await ev(() => !!window.rooms.kitchen && window.rooms.office.doorSprites.some(s => s.doorProperties.connectedRoom === 'kitchen' && s.active !== false && s.doorProperties.open !== true)));
    }
    await ev(() => {
        window.__pr = { events: [], sounds: [] };
        for (const n of ['door_opened', 'door_opened_by_npc']) window.eventDispatcher.on(n, d => window.__pr.events.push([n, d]));
        const orig = window.playUISound;
        window.playUISound = (type, o) => { window.__pr.sounds.push([type, o]); return orig?.(type, o); };
        window.__pr.seq0 = window.pathfindingManager?.gridSeq ?? -1;
    });
    const r = await openFor('kitchen');
    check('openRoomForNpc resolves opened', r.ok === true && r.why === 'opened', r);
    await t(1500);   // the 250 ms grid rebuild
    const st = await ev(() => ({
        events: window.__pr.events.map(e => e[0]), sounds: window.__pr.sounds, seq0: window.__pr.seq0,
        seq1: window.pathfindingManager?.gridSeq, loaded: !!window.rooms.kitchen,
        doorsToKitchen: window.rooms.office.doorSprites.filter(s => s.doorProperties.connectedRoom === 'kitchen' && s.active !== false).length,
        animated: (window.game.children?.list || []).filter(o => /door/.test(o.texture?.key || '') && o.anims?.isPlaying !== undefined && o.active).length
    }));
    check('one door_opened_by_npc, no door_opened', st.events.filter(e => e === 'door_opened_by_npc').length === 1 && !st.events.includes('door_opened'), st.events);
    check('sound spy: door_release with lock_interact_N', st.sounds.length === 1 && st.sounds[0][0] === 'door_release' && /^lock_interact_[1-4]$/.test(st.sounds[0][1]?.key), st.sounds);
    check('gridSeq moved', st.seq1 > st.seq0, { seq0: st.seq0, seq1: st.seq1 });
    check('kitchen loaded, door sprite gone', st.loaded && st.doorsToKitchen === 0, st);
    check('kitchen open to the server', (await roomStatus('kitchen')) === 200);
    await page.screenshot({ path: shotPath(loaded ? 'loaded' : 'unloaded') });
} else {
    console.log('FAIL unknown variant', variant); failed = true;
}
check('no page errors', errs.length === 0, errs);
await browser.close();
process.exit(failed ? 1 : 0);
