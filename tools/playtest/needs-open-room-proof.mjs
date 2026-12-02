// Live proof for NPCs opening a closed room (NPC_UNLOADED_ROOM_PLAN.md 6.6). Stage 1a variants:
//   refusals  window.openRoomForNpc on the pantry (gate) and store (locked) doors: no /unlock
//             request, neither room in unlockedRooms.
//   opener    the kitchen door, unloaded then (second game, kitchen loaded and shut): { ok, why:
//             'opened' }, one animated door, door_opened_by_npc and no door_opened, a door_release
//             sound with a lock_interact_N key, gridSeq moved, kitchen unlocked on the server.
// Stage 1b variants:
//   race <unloaded|loaded> <office|kitchen> <click|npc>   the player's click and an NPC's open on the
//             same doorway (twin = the sprite the player clicks; 'kitchen' only when loaded). 'click'
//             = the click first, the NPC defers (player_opened, one door_opened, no door_opened_by_npc);
//             'npc' = the NPC first, the click waits on the claim (one door_opened_by_npc, no door_opened,
//             no second handshake). Exactly one /unlock request either way.
//   race-real <unloaded|loaded> <office|kitchen>   the NPC first, held at the after_handshake point so its claim
//             is certainly live, then the player's click comes through the game's real input path
//             (window.__test.clickAt: canvas pointer/mouse events, the door zone and the scene pointerdown),
//             not a direct handleDoorInteraction call. Asserts: one handleDoorInteraction run (the repeat
//             is swallowed), the 'lock' click sound before the wait, the click waits (no second /unlock),
//             then on release exactly one /unlock, one door_opened_by_npc, no door_opened.
//   hold      window.__test.doors.holdNpcOpen('kitchen'): the open parks after the handshake with the
//             room loaded and granted but the door shut; a click meanwhile waits; release opens once.
// Usage: PLAYTEST_PORT=3431 tools/playtest/new-game.sh test_needs_open_room   (prints the game id)
//        node tools/playtest/needs-open-room-proof.mjs <gameId> <port> <outDir> <variant> [loaded]
// Exit code 1 on any FAIL. One fresh game per variant.
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire('/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/node_modules/');
const { chromium } = require('playwright-core');
const EXEC = '/home/cliffe/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell';
const [gid, port = '3431', outDir = 'tmp/handover/lpp-dispensers/open-room', variant = 'refusals', loadedArg = '', twinArg = 'office', orderArg = 'click'] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ headless: true, executablePath: EXEC });
const page = await browser.newPage({ viewport: { width: 1280, height: 640 } });
const errs = [];
const unlockReqs = [];
const interacts = [];
const repeats = [];
page.on('console', m => { const x = m.text(); if (x.startsWith('Interacting with door: office -> kitchen') || x.startsWith('Interacting with door: kitchen -> office')) interacts.push(x); if (x.startsWith('Door interaction already handled')) repeats.push(x); });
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
// A route-preloaded room: the server grants it (the same handshake a route NPC's load sends) and the
// client loads it, with the door to it still shut. loadRoom alone cannot: the room is not served until granted.
const preloadShut = () => ev(async () => {
    const r = await (window.ApiClient || window.APIClient).unlock('door', 'kitchen', null, 'unlocked');
    if (r?.roomData) window.roomDataCache.set('kitchen', r.roomData);
    await window.loadRoom('kitchen');
    return !!r?.success;
});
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
        check('server granted the preload', await preloadShut());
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
} else if (variant === 'race' || variant === 'hold' || variant === 'race-real') {
    const loaded = variant === 'hold' ? false : loadedArg === 'loaded';
    const twin = twinArg;
    if (loaded) {
        check('server granted the preload', await preloadShut());
        await t(500);
    }
    // the doorway's sprite for a side, moved next to the player so the click is in range
    const findSprite = (side) => ev((side) => {
        const list = side === 'kitchen' ? window.rooms.kitchen?.doorSprites : window.rooms.office.doorSprites;
        const s = (list || []).find(d => d.doorProperties.connectedRoom === (side === 'kitchen' ? 'office' : 'kitchen') && d.active !== false);
        if (!s) return false;
        window.__sp = s;
        window.player.setPosition(s.x, s.y + 24);
        return true;
    }, side);
    check(`${twin} twin sprite exists and is shut`, await findSprite(twin));
    await ev(() => {
        window.__pr = { events: [] };
        for (const n of ['door_opened', 'door_opened_by_npc']) window.eventDispatcher.on(n, d => window.__pr.events.push(n));
    });
    const reqs0 = unlockReqs.length;
    // the NPC always acts on the office-side sprite (the opener a needs NPC would use)
    const npcCall = () => ev(() => { const o = window.rooms.office.doorSprites.find(d => d.doorProperties.connectedRoom === 'kitchen' && d.active !== false); window.__npcP = window.openRoomForNpc(o, 'ann').then(r => (window.__npcR = r)); });
    const clickCall = () => ev(() => { window.__clickDone = false; window.__clickP = window.handleDoorInteraction(window.__sp).then(() => { window.__clickDone = true; }); });
    if (variant === 'race-real') {
        await ev(() => {
            window.__pr.sounds = [];
            const orig = window.playUISound;
            window.playUISound = (type, o) => { window.__pr.sounds.push(type); return orig?.(type, o); };
            window.__test.doors.holdNpcOpen('kitchen');
        });
        await npcCall();
        for (let i = 0; i < 60 && !(await ev(() => window.__test.doors.heldAt('kitchen').waiting)); i++) await t(100);
        check('NPC parked at the hold, its claim live', await ev(() => window.__test.doors.heldAt('kitchen').waiting));
        const sp = await ev(() => ({ x: window.__sp.x, y: window.__sp.y }));
        await t(600);   // the camera follows the player to the doorway
        const clicked = await ev(([x, y]) => window.__test.clickAt(x, y), [sp.x, sp.y]);
        check('real click dispatched on the canvas', clicked?.ok === true, clicked);
        await t(800);
        const during = await ev(() => ({ sounds: window.__pr.sounds, events: window.__pr.events, npcR: window.__npcR || null }));
        check('the real click reached handleDoorInteraction once (the repeat was swallowed)', interacts.length === 1, { interacts: interacts.length, repeats: repeats.length });
        check("the click sounded 'lock' before waiting", during.sounds.filter(x => x === 'lock').length === 1, during.sounds);
        check('the click waits on the claim: no second /unlock, nothing opened', unlockReqs.length - reqs0 === 1 && during.events.length === 0 && !during.npcR, { reqs: unlockReqs.length - reqs0, ...during });
        await page.screenshot({ path: `${outDir}/race-real-${loadedArg}-${twin}-waiting.png` });
        check('releaseNpcOpen ok', (await ev(() => window.__test.doors.releaseNpcOpen('kitchen'))).ok === true);
        await ev(async () => { await window.__npcP; });
        await t(1500);
        const end = await ev(() => ({ events: window.__pr.events, npc: window.__npcR, doors: window.rooms.office.doorSprites.filter(s => s.doorProperties.connectedRoom === 'kitchen' && s.active !== false).length, loaded: !!window.rooms.kitchen }));
        check('NPC opened: opened', end.npc?.ok === true && end.npc?.why === 'opened', end.npc);
        check('one door_opened_by_npc, no door_opened', end.events.filter(e => e === 'door_opened_by_npc').length === 1 && !end.events.includes('door_opened'), end.events);
        check('exactly one /unlock request in all', unlockReqs.length - reqs0 === 1, unlockReqs.slice(reqs0));
        check('kitchen loaded, no door sprite left', end.loaded && end.doors === 0, end);
        check('kitchen open to the server', (await roomStatus('kitchen')) === 200);
        await page.screenshot({ path: `${outDir}/race-real-${loadedArg}-${twin}-done.png` });
    } else if (variant === 'race') {
        if (orderArg === 'click') { await ev(() => { window.__sp && (window.__clickDone = false); }); await ev(() => {
            const o = window.rooms.office.doorSprites.find(d => d.doorProperties.connectedRoom === 'kitchen' && d.active !== false);
            window.__clickP = window.handleDoorInteraction(window.__sp).then(() => { window.__clickDone = true; });
            window.__npcP = window.openRoomForNpc(o, 'ann').then(r => (window.__npcR = r));
        }); }
        else { await ev(() => {
            const o = window.rooms.office.doorSprites.find(d => d.doorProperties.connectedRoom === 'kitchen' && d.active !== false);
            window.__npcP = window.openRoomForNpc(o, 'ann').then(r => (window.__npcR = r));
            window.__clickP = window.handleDoorInteraction(window.__sp).then(() => { window.__clickDone = true; });
        }); }
        await ev(async () => { await Promise.all([window.__npcP, window.__clickP]); });
        await t(1500);
        const st = await ev(() => ({ events: window.__pr.events, npc: window.__npcR, doors: window.rooms.office.doorSprites.filter(s => s.doorProperties.connectedRoom === 'kitchen' && s.active !== false).length, loaded: !!window.rooms.kitchen }));
        const sent = unlockReqs.length - reqs0;
        if (orderArg === 'click') {
            check('NPC deferred to the player: player_opened', st.npc?.ok === true && st.npc?.why === 'player_opened', st.npc);
            check('one door_opened, no door_opened_by_npc', st.events.filter(e => e === 'door_opened').length === 1 && !st.events.includes('door_opened_by_npc'), st.events);
        } else {
            check('NPC opened: opened', st.npc?.ok === true && st.npc?.why === 'opened', st.npc);
            check('one door_opened_by_npc, no door_opened', st.events.filter(e => e === 'door_opened_by_npc').length === 1 && !st.events.includes('door_opened'), st.events);
        }
        check('exactly one /unlock request', sent === 1, { sent, reqs: unlockReqs.slice(reqs0) });
        check('kitchen loaded, no door sprite left', st.loaded && st.doors === 0, st);
        check('kitchen open to the server', (await roomStatus('kitchen')) === 200);
        await page.screenshot({ path: `${outDir}/race-${loadedArg}-${twin}-${orderArg}.png` });
    } else {
        await ev(() => window.__test.doors.holdNpcOpen('kitchen'));
        await npcCall();
        for (let i = 0; i < 60 && !(await ev(() => window.__test.doors.heldAt('kitchen').waiting)); i++) await t(100);
        check('open parked at the hold', await ev(() => window.__test.doors.heldAt('kitchen').waiting));
        const st = await ev(() => ({ loaded: !!window.rooms.kitchen, shut: window.rooms.office.doorSprites.some(s => s.doorProperties.connectedRoom === 'kitchen' && s.active !== false && s.doorProperties.open !== true), events: window.__pr.events, npcR: window.__npcR || null }));
        check('room loaded, door still shut, no event, NPC unresolved', st.loaded && st.shut && st.events.length === 0 && !st.npcR, st);
        check('server granted the room at the hold', (await roomStatus('kitchen')) === 200);
        const sentHeld = unlockReqs.length - reqs0;
        check('one handshake so far', sentHeld === 1, unlockReqs.slice(reqs0));
        await page.screenshot({ path: `${outDir}/hold-parked.png` });
        // a click on the doorway meanwhile waits on the claim
        await findSprite('office');
        await clickCall();
        await t(700);
        check('the click waits while the hold is on', !(await ev(() => window.__clickDone)) && unlockReqs.length - reqs0 === 1);
        check('releaseNpcOpen ok', (await ev(() => window.__test.doors.releaseNpcOpen('kitchen'))).ok === true);
        await ev(async () => { await Promise.all([window.__npcP, window.__clickP]); });
        await t(1500);
        const end = await ev(() => ({ events: window.__pr.events, npc: window.__npcR, doors: window.rooms.office.doorSprites.filter(s => s.doorProperties.connectedRoom === 'kitchen' && s.active !== false).length, held: window.__test.doors.heldAt('kitchen') }));
        check('NPC opened once after release', end.npc?.why === 'opened' && end.events.filter(e => e === 'door_opened_by_npc').length === 1 && !end.events.includes('door_opened') && end.doors === 0, end);
        check('the click sent no second handshake', unlockReqs.length - reqs0 === 1, unlockReqs.slice(reqs0));
        await page.screenshot({ path: `${outDir}/hold-released.png` });
    }
} else {
    console.log('FAIL unknown variant', variant); failed = true;
}
check('no page errors', errs.length === 0, errs);
await browser.close();
process.exit(failed ? 1 : 0);
