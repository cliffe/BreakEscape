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
// Stage 2b variants (the needs system drives the open; needs ann and ben from the scenario):
//   plain          player in the office, snack machine switched off at the wall (real click): ann opens the
//                  kitchen and uses its fridge; open_room_start < open_room_done < using < returned_post;
//                  kitchen opened to the server, store not; the action icon is the hunger icon at the door.
//   loaded_closed  kitchen preloaded with its door shut: reachable() to the fridge is false before the open,
//                  the trip runs with no second /room/kitchen fetch.
//   parked_wake    ben's needsKnownRooms cleared at run time and ben urgent first: he parks no_source, then
//                  unparks after ann's open (gridSeq moved) and eats at the kitchen fridge.
//   superseded     snack machine back on while ann walks to the door: open_room_superseded, the door stays
//                  shut, her next job (the snack machine) starts at once.
//   far_camera     camera and player far from the door: as plain, but no door sound.
//   reload         (stage 3) a reload while ann's open is parked at the hold after the handshake. 'trip': after the reload
//                  the kitchen is open to the server with its door shut, and the trip runs again and opens it.
//                  'click': same, then everyone is fed and a real player click still emits door_unlocked.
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
} else if (['plain', 'loaded_closed', 'parked_wake', 'superseded', 'far_camera'].includes(variant)) {
    const NL = () => ev(() => window.__test.needs.log());
    const until = async (fn, arg, ms, step = 300) => { const t0 = Date.now(); for (;;) { const r = await ev(fn, arg); if (r) return r; if (Date.now() - t0 > ms) return null; await t(step); } };
    const logOf = (log, npc, e) => log.filter(x => x.npc === npc && x.ev === e);
    const first = (log, npc, e, pred = () => true) => log.find(x => x.npc === npc && x.ev === e && pred(x));
    const sec = (tk) => tk == null ? null : tk * 0.25;
    const roomReqs = [];
    page.on('request', r => { if (/\/room\/kitchen/.test(r.url())) roomReqs.push(r.method()); });
    const snacks = async (off) => {
        const label = off ? 'Switch off' : 'Switch on';
        await ev(() => window.__test.moveToNear('snack_machine_socket', { timeoutMs: 40000 }).catch(() => {}));
        await ev(() => window.__test.interact('snack_machine_socket').catch(() => {}));
        await t(700);
        const clicked = await ev(label => { const b = [...document.querySelectorAll('.game-confirm-overlay button')].find(x => x.textContent.trim() === label); if (!b) return false; b.click(); return true; }, label);
        await t(900);
        return clicked;
    };
    const flag = () => ev(() => window.gameState?.globalVariables?.office_snacks_off);
    await ev(() => {
        window.__pr = { sounds: [], events: [], seq: [] };
        const orig = window.playUISound;
        window.playUISound = (type, o) => { window.__pr.sounds.push([type, o]); return orig?.(type, o); };
        for (const n of ['door_opened', 'door_opened_by_npc']) window.eventDispatcher.on(n, d => window.__pr.events.push(n));
    });
    check('start: kitchen unloaded, snack machine on', await ev(() => !window.rooms.kitchen) && (await flag()) !== true);
    if (variant === 'loaded_closed' || variant === 'parked_wake') {
        // parked_wake preloads too: with the kitchen already loaded, the room-load wake cannot explain ben's unpark,
        // so the grid wake (gridSeq moved by the door opening) is what is proven live.
        check('server granted the preload', await preloadShut());
        await t(600);
        check('kitchen loaded with its door shut', await ev(() => !!window.rooms.kitchen && window.rooms.office.doorSprites.some(s => s.doorProperties.connectedRoom === 'kitchen' && s.active !== false && s.doorProperties.open !== true)));
        const reach = await ev(() => { const sys = window.npcNeedsSystem; const o = sys._objects().find(x => x.id === 'kitchen_fridge'); return o ? sys.world.reachable('ann', o) : 'no-object'; });
        check('reachable to the kitchen fridge is false before the open', reach === false, { reach });
    }
    if (variant === 'parked_wake') {
        // no known rooms for ben now; his hunger goes up only once the snack machine is off (below), or he just uses it
        await ev(() => { window.npcNeedsSystem.states.get('ben').knownRooms = null; });
    }
    if (variant === 'far_camera') {
        // the socket first (the player has to be near it), then away to the far corner with the camera cut loose
        check('socket switched off', (await snacks(true)) && (await flag()) === true, { flag: await flag() });
        await ev(() => {
            const cam = window.game.cameras.main;
            const d = window.rooms.office.doorSprites.find(s => s.doorProperties.connectedRoom === 'kitchen');
            const p = window.player;
            p.body.reset(d.x + (window.rooms.office.doorSprites.length ? 0 : 0), d.y + 700);
            cam.stopFollow();
            cam.setScroll(d.x + 1500, d.y + 1500);
        });
        await t(400);   // worldView is recomputed on the next render
        const far = await ev(() => {
            const cam = window.game.cameras.main;
            const d = window.rooms.office.doorSprites.find(s => s.doorProperties.connectedRoom === 'kitchen');
            const p = window.player;
            const v = cam.worldView;
            return { distPx: Math.round(Math.hypot(p.x - d.x, p.y - d.y)), onScreen: d.x >= v.x && d.x <= v.x + v.width && d.y >= v.y && d.y <= v.y + v.height };
        });
        check('player far from the door and the door off screen', far.distPx > 384 && !far.onScreen, far);
    } else if (variant === 'superseded') {
        await ev(() => { window.gameState.globalVariables.office_snacks_off = true; });
        check('snack machine off (global)', (await flag()) === true);
    } else {
        check('socket switched off by a real click', (await snacks(true)) && (await flag()) === true, { flag: await flag() });
    }
    // sampled once the preload and the setup have settled, just before ann sets off, so the preload's own grid rebuild is not counted
    await t(600);
    const seq0 = await ev(() => window.pathfindingManager?.gridSeq ?? 0);
    const t0log = (await NL()).length;
    if (variant === 'parked_wake') await ev(() => { window.__test.needs.set('ben', 'hunger', 38); });
    // ann leaves her desk for the kitchen door
    const start = await until(() => window.__test.needs.log().find(x => x.npc === 'ann' && x.ev === 'job_start' && /open_room/.test(String(x.target ?? x.targetId ?? x.kind ?? ''))) || window.__test.needs.log().find(x => x.npc === 'ann' && x.ev === 'open_room_start'), null, 150000);
    check('ann started an open_room trip', !!start, start);
    if (variant === 'superseded') {
        await ev(() => { window.gameState.globalVariables.office_snacks_off = false; });
        const sup = await until(() => window.__test.needs.log().find(x => x.npc === 'ann' && x.ev === 'open_room_superseded'), null, 20000, 200);
        check('open_room_superseded logged', !!sup, sup);
        await t(2500);
        const log = await NL();
        const nxt = log.find(x => x.npc === 'ann' && x.ev === 'job_start' && sup && x.t >= sup.t);
        check('her next job starts that tick: the snack machine', !!nxt && nxt.t - sup.t <= 1 && /snack_machine/.test(JSON.stringify(nxt)), { sup, nxt });
        const st = await ev(() => ({ kitchen: !!window.rooms.kitchen, shut: window.rooms.office.doorSprites.some(s => s.doorProperties.connectedRoom === 'kitchen' && s.active !== false && s.doorProperties.open !== true), events: window.__pr.events }));
        check('the door stays shut, kitchen unloaded, no door events', !st.kitchen && st.shut && st.events.length === 0 && unlockReqs.length === 0, { ...st, unlocks: unlockReqs.length });
        check('no open_room_start for ann', !first(log, 'ann', 'open_room_start'), first(log, 'ann', 'open_room_start'));
        await page.screenshot({ path: shotPath('superseded') });
    } else {
        const atDoor = await until(() => window.__test.needs.log().find(x => x.npc === 'ann' && x.ev === 'open_room_start'), null, 90000, 200);
        check('ann reached the door and asked for it to open', !!atDoor, atDoor);
        // the action icon, while she is at the door (open_room visit)
        const icon = await ev(async () => {
            const st = window.__test.needs.state('ann');
            let entry = null;
            try { const m = await import('/break_escape/js/systems/npc-action-icons.js'); entry = m.pickIconEntry({ ...st.job, openHandle: undefined }, window.gameScenario?.actionIcons || {}, null); } catch (e) { entry = { err: String(e).slice(0, 80) }; }
            return { visitKind: st.job?.visitKind, need: st.job?.need, entry };
        });
        check('icon at the door is the hunger icon', icon.visitKind === 'open_room' && icon.need === 'hunger' && icon.entry?.key === 'hunger', icon);
        await page.screenshot({ path: shotPath('door') });
        const done = await until(() => window.__test.needs.log().find(x => x.npc === 'ann' && x.ev === 'open_room_done'), null, 60000, 200);
        check('open_room_done', !!done, done);
        await page.screenshot({ path: shotPath('opened') });
        const used = await until(() => window.__test.needs.log().find(x => x.npc === 'ann' && x.ev === 'using' && /kitchen_fridge/.test(JSON.stringify(x))), null, 60000, 250);
        check('ann logged using kitchen_fridge', !!used, used);
        await t(1500);
        await page.screenshot({ path: shotPath('eating') });
        const back = await until(() => window.__test.needs.log().find(x => x.npc === 'ann' && x.ev === 'returned_post'), null, 120000, 500);
        const log = await NL();
        const early = logOf(log, 'ann', 'returned_post').filter(x => x.t < (used?.t ?? 0));
        check('ann back at her post after eating, no returned_post before', !!back && early.length === 0 && back.t > (used?.t ?? 0), { back: sec(back?.t), used: sec(used?.t), early: early.length });
        check('open_room_start < done < using', atDoor && done && used && atDoor.t <= done.t && done.t <= used.t, { start: sec(atDoor?.t), done: sec(done?.t), used: sec(used?.t), back: sec(back?.t) });
        check('kitchen open to the server, store not', (await roomStatus('kitchen')) === 200 && (await roomStatus('store')) !== 200);
        const sounds = await ev(() => window.__pr.sounds);
        if (variant === 'far_camera') check('no door sound', sounds.length === 0, sounds);
        else check('door_release sound heard', sounds.some(x => x[0] === 'door_release'), sounds);
        const ev2 = await ev(() => window.__pr.events);
        check('one door_opened_by_npc, no door_opened', ev2.filter(e => e === 'door_opened_by_npc').length === 1 && !ev2.includes('door_opened'), ev2);
        const seq1 = await ev(() => window.pathfindingManager?.gridSeq ?? 0);
        check('gridSeq moved', seq1 > seq0, { seq0, seq1 });
        if (variant === 'loaded_closed') {
            check('no second /room/kitchen fetch, one handshake', roomReqs.length <= 1 && unlockReqs.length === 2, { roomReqs, unlocks: unlockReqs.length });
        }
        if (variant === 'parked_wake') {
            const ben = (await NL()).filter(x => x.npc === 'ben').map(x => [x.ev, sec(x.t), x.reason || x.target || x.need]);
            const parkedB = first(log, 'ben', 'parked', x => x.reason === 'no_source');
            const unp = first(log, 'ben', 'unparked');
            check('ben parked no_source before ann set off', !!parkedB && !!start && parkedB.t <= start.t, { parked: sec(parkedB?.t), annStart: sec(start?.t), atDoor: sec(atDoor?.t) });
            // one 0.25 s tick of slack: the door open, the grid rebuild and the done log land in the same tick
            // reason woken (not the 4-minute timer), and within 12 ticks (3 s) of the open; t is in 0.25 s ticks
            check('ben unparked by the grid wake: reason woken, after the door opened and within 3 s of it', !!unp && !!atDoor && !!done && unp.reason === 'woken' && unp.t > atDoor.t && unp.t >= done.t - 1 && unp.t <= done.t + 12 && seq1 > seq0, { unp: sec(unp?.t), done: sec(done?.t), atDoor: sec(atDoor?.t), why: unp?.reason, seq0, seq1 });
            const bUsed = await until(() => window.__test.needs.log().find(x => x.npc === 'ben' && x.ev === 'using' && /kitchen_fridge/.test(JSON.stringify(x))), null, 120000, 500);
            check('ben ate at the kitchen fridge', !!bUsed, { ben: ben.slice(0, 14), bUsed: sec(bUsed?.t) });
            await page.screenshot({ path: shotPath('ben') });
        }
        const times = { toDoor: sec(atDoor?.t), open: sec(done?.t), using: sec(used?.t), back: sec(back?.t) };
        console.log('TIMES', variant, JSON.stringify(times));
    }
} else if (variant === 'reload') {
    // Stage 3. A reload while ann's open is parked after the server's handshake. loadedArg 'trip' (default):
    // the trip runs again after the reload and opens the door. loadedArg 'click': the NPCs are fed (hunger 100)
    // and a real player click on the door still emits door_unlocked and opens it.
    const mode = loadedArg === 'click' ? 'click' : 'trip';
    const until = async (fn, arg, ms, step = 300) => { const t0 = Date.now(); for (;;) { const r = await ev(fn, arg); if (r) return r; if (Date.now() - t0 > ms) return null; await t(step); } };
    const sec = (tk) => tk == null ? null : tk * 0.25;
    const flag = () => ev(() => window.gameState?.globalVariables?.office_snacks_off);
    const kitchenShut = () => ev(() => window.rooms.office.doorSprites.some(s => s.doorProperties.connectedRoom === 'kitchen' && s.active !== false && s.doorProperties.open !== true));
    const snacksOff = async () => {
        await ev(() => window.__test.moveToNear('snack_machine_socket', { timeoutMs: 40000 }).catch(() => {}));
        await ev(() => window.__test.interact('snack_machine_socket').catch(() => {}));
        await t(700);
        await ev(() => { const b = [...document.querySelectorAll('.game-confirm-overlay button')].find(x => x.textContent.trim() === 'Switch off'); if (b) b.click(); });
        await t(900);
        return flag();
    };
    check('start: kitchen unloaded', await ev(() => !window.rooms.kitchen));
    await ev(() => window.__test.doors.holdNpcOpen('kitchen'));
    check('snacks switched off by a real click', (await snacksOff()) === true);
    const start = await until(() => window.__test.needs.log().find(x => x.npc === 'ann' && x.ev === 'open_room_start'), null, 150000, 250);
    check('ann started an open_room trip', !!start, start);
    const waiting = await until(() => window.__test.doors.heldAt('kitchen').waiting, null, 90000, 200);
    check('her open is parked at the hold (handshake answered)', !!waiting);
    check('server granted the kitchen before the reload', (await roomStatus('kitchen')) === 200);
    const unlocksBefore = unlockReqs.length;
    await page.screenshot({ path: shotPath(`${mode}-parked`) });
    // reload within the hold, without releasing it
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.gameScenario && window.rooms && window.__test && window.player?.body && window.openRoomForNpc, null, { timeout: 90000 });
    // Feed both at once (hunger reset to 50 by the reload would bring ann's trip in about 20 s), so the
    // checks below see the shut door; the trip mode lowers ann's hunger again afterwards
    // needs.set does nothing until the NPC is registered, so set until the level reads back 100
    for (let i = 0; i < 100; i++) {
        const ok = await ev(() => { for (const id of ['ann', 'ben']) window.__test.needs.set(id, 'hunger', 100); return ['ann', 'ben'].every(id => Math.round(window.__test.needs.state(id)?.levels?.hunger ?? window.__test.needs.state(id)?.needs?.hunger ?? -1) === 100); });
        if (ok) break;
        await t(100);
    }
    await t(2000);
    for (let i = 0; i < 30; i++) {
        const mg = await ev(() => window.__test.getState().activeMinigame?.id || null);
        if (!mg) break;
        if (mg === 'person-chat') await page.keyboard.press('Space'); if (mg === 'title-screen') await page.keyboard.press('Enter');
        await ev(() => { try { window.__test.minigame.close(); } catch (e) {} });
        await t(500);
    }
    await ev(() => window.__test.throttleFps(20));
    await ev(() => {
        window.__pr = { events: [] };
        for (const n of ['door_opened', 'door_opened_by_npc', 'door_unlocked']) window.eventDispatcher.on(n, d => window.__pr.events.push(n));
    });
    check('after reload the kitchen is open to the server', (await roomStatus('kitchen')) === 200);
    // the client keeps no unlockedRooms list (main.js); the server GET above is the proof
    check('the hold did not survive the reload', await ev(() => !window.__test.doors.heldAt('kitchen').held));
    const shutNow = await until(() => window.rooms.office?.doorSprites?.some(s => s.doorProperties.connectedRoom === 'kitchen'), null, 15000, 250);
    check('the kitchen door sprite is there and shut', !!shutNow && await kitchenShut(), await ev(() => ({ loaded: !!window.rooms.kitchen, sprites: (window.rooms.office?.doorSprites || []).map(s => ({ to: s.doorProperties?.connectedRoom, active: s.active, open: s.doorProperties?.open, locked: s.doorProperties?.locked })) })));
    await page.screenshot({ path: shotPath(`${mode}-reloaded`) });
    const fl = await flag();
    console.log('INFO snacks flag after reload:', fl);
    if (mode === 'trip') {
        if (fl !== true) { await ev(() => { window.gameState.globalVariables.office_snacks_off = true; }); console.log('INFO flag re-set by the script (did not survive the reload)'); }
        await ev(() => { window.__test.needs.set('ann', 'hunger', 38); });
        const s2 = await until(() => window.__test.needs.log().find(x => x.npc === 'ann' && x.ev === 'open_room_start'), null, 150000, 250);
        check('the trip runs again after the reload', !!s2, s2);
        const done = await until(() => window.__test.needs.log().find(x => x.npc === 'ann' && x.ev === 'open_room_done'), null, 90000, 250);
        check('open_room_done after the reload', !!done, done);
        const used = await until(() => window.__test.needs.log().find(x => x.npc === 'ann' && x.ev === 'using' && /kitchen_fridge/.test(JSON.stringify(x))), null, 90000, 250);
        check('ann logged using kitchen_fridge', !!used, used);
        await page.screenshot({ path: shotPath('trip-opened') });
        const ev2 = await ev(() => window.__pr.events);
        check('one door_opened_by_npc, no door_opened', ev2.filter(e => e === 'door_opened_by_npc').length === 1 && !ev2.includes('door_opened'), ev2);
        console.log('TIMES reload-trip', JSON.stringify({ start: sec(s2?.t), done: sec(done?.t), using: sec(used?.t) }), 'unlocksBeforeReload', unlocksBefore, 'unlocksAfter', unlockReqs.length - unlocksBefore);
    } else {
        // everyone was fed right after the reload, so no NPC opens it; a real click on the door
        const sp = await ev(() => {
            const s = window.rooms.office.doorSprites.find(d => d.doorProperties.connectedRoom === 'kitchen' && d.active !== false);
            if (!s) return null;
            window.player.setPosition(s.x, s.y + 24);
            return { x: s.x, y: s.y };
        });
        check('door sprite found, player beside it', !!sp, sp);
        await t(700);
        for (let i = 0; i < 20; i++) {   // the title screen can open late after a reload
            const mg = await ev(() => window.__test.getState().activeMinigame?.id || null);
            if (!mg) break;
            if (mg === 'person-chat') await page.keyboard.press('Space'); if (mg === 'title-screen') await page.keyboard.press('Enter');
            await ev(() => { try { window.__test.minigame.close(); } catch (e) {} });
            await t(500);
        }
        await t(600);
        let clicked = null;
        for (let i = 0; i < 12; i++) {   // the title screen can open late after a reload: dismiss it and retry
            clicked = await ev(([x, y]) => window.__test.clickAt(x, y), [sp.x, sp.y]);
            if (clicked?.ok || clicked?.reason !== 'minigame-active') break;
            await page.keyboard.press('Enter');
            await ev(() => { try { window.__test.minigame.close(); } catch (e) {} });
            await t(800);
            await ev(([x, y]) => window.player.setPosition(x, y + 24), [sp.x, sp.y]);
        }
        check('real click dispatched on the canvas', clicked?.ok === true, clicked);
        await until(() => window.__pr.events.includes('door_opened'), null, 15000, 250);
        await t(1000);
        const ev2 = await ev(() => window.__pr.events);
        check('the player click emitted door_unlocked and opened the door', ev2.includes('door_unlocked') && ev2.includes('door_opened'), ev2);
        check('no NPC open raced it', !ev2.includes('door_opened_by_npc'), ev2);
        check('kitchen loaded, no door sprite left', await ev(() => !!window.rooms.kitchen && !window.rooms.office.doorSprites.some(s => s.doorProperties.connectedRoom === 'kitchen' && s.active !== false)));
        await page.screenshot({ path: shotPath('click-opened') });
    }
} else {
    console.log('FAIL unknown variant', variant); failed = true;
}
check('no page errors', errs.length === 0, errs);
await browser.close();
process.exit(failed ? 1 : 0);
