// Stage 4b of "NPCs open a closed room to reach a need source": the lab, live (lab_physical_pentest).
//   node tools/playtest/lpp-lab-4b-proof.mjs <gameId> <port> <outDir> <mode> [socket=off|on] [maxMin]
//   mode: trip:<hampshire|pierce|lord>[:p2first]   hook-driven hunger trip, timed
//         beats                                    keylogger, USB and Melanie beats across forced trips
//         barks[:p2first]                          snack-socket signpost barks (4c). socket off: two trips
//                                                  per NPC prove the bark fires once and only once; socket on:
//                                                  one trip per NPC proves no bark; :p2first: player opens P2
//                                                  first, bark must still fire. Records showBark + /tts requests.
//         unaided                                  no hooks, needs clock running from open_plan load
// Make the game first (fresh, never an existing row):
//   PLAYTEST_PORT=<port> tools/playtest/new-game.sh lab_physical_pentest --start-room open_plan \
//     --unlock hall --unlock reception --unlock P2 [--give kit_deviceA --give kit_deviceB --give kit_usb  (beats)]
// Times are game seconds from the needs clock (NPC registration = open_plan load); the needs clock is
// compared with the wall clock in every summary. Exit 0 when every check passes (unaided only reports).
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire('/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/node_modules/');
const { chromium } = require('playwright-core');
const EXEC = '/home/cliffe/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell';
const [gid, port, outDir, mode, socketArg = 'off', maxMinArg = '25'] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const tag = mode.replace(/:/g, '-') + '-socket-' + socketArg;
const browser = await chromium.launch({ headless: true, executablePath: EXEC });
const page = await browser.newPage({ viewport: { width: 1280, height: 640 } });
const errs = [];
page.on('pageerror', e => errs.push(String(e).slice(0, 300)));
const ttsReqs = [];
page.on('request', r => { const u = r.url(); if (/\/tts(\b|\?|$)/.test(u)) { let npc = null, txt = null; try { const b = JSON.parse(r.postData() || '{}'); npc = b.npc_id; txt = (b.text || '').slice(0, 50); } catch (e) {} ttsReqs.push({ npc, text: txt, method: r.method(), status: null, ct: null }); } });
page.on('response', async resp => { const u = resp.url(); if (/\/tts(\b|\?|$)/.test(u)) { const last = ttsReqs[ttsReqs.length - 1]; if (last && last.status == null) { last.status = resp.status(); try { last.ct = resp.headers()['content-type'] || null; } catch (e) {} } } });
await page.addInitScript(() => { try { localStorage.setItem('tutorial_declined', 'true'); } catch (e) {} });
await page.goto(`http://127.0.0.1:${port}/break_escape/games/${gid}?skip_resume=1`, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForFunction(() => window.gameScenario && window.rooms && window.__test && window.player?.body && window.npcNeedsSystem, null, { timeout: 90000 });
await page.waitForTimeout(2000);
const t = (ms) => page.waitForTimeout(ms);
const ev = (fn, arg) => page.evaluate(fn, arg);
async function closeMinigames() {
    for (let i = 0; i < 30; i++) {
        const mg = await ev(() => window.__test.getState().activeMinigame?.id || null);
        if (!mg) return;
        if (mg === 'person-chat' || mg === 'title-screen') await page.keyboard.press('Space');
        await ev(() => { try { window.__test.minigame.close(); } catch (e) {} });
        await t(500);
    }
}
await closeMinigames();
await ev(() => window.__test.throttleFps(20));
// event recorder (needs clock stamped)
await ev(() => {
    const d = window.eventDispatcher; window.__evs = [];
    const o = d.emit.bind(d);
    d.emit = (n, data, ...r) => {
        if (/^(workstation_|door_opened_by_npc|npc_|item_dropped|global_variable_changed|open_room)/.test(String(n))) window.__evs.push({ n, clock: window.npcNeedsSystem?.clockMs, d: JSON.stringify(data ?? null).slice(0, 200) });
        return o(n, data, ...r);
    };
});
// bark recorder: wrap showBark so every bark fire is logged with its NPC, text and useTTS flag.
await ev(() => {
    window.__barks = [];
    const bs = window.barkSystem;
    if (bs && bs.showBark) {
        const o = bs.showBark.bind(bs);
        bs.showBark = (p) => { try { window.__barks.push({ npcId: p?.npcId, message: p?.message, useTTS: !!p?.useTTS, clock: window.npcNeedsSystem?.clockMs }); } catch (e) {} return o(p); };
    }
});
const checks = [];
const check = (name, pass, detail = {}) => { checks.push({ name, pass: !!pass, ...detail }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail).slice(0, 500)); };
const gvar = (k) => ev(k => window.gameState?.globalVariables?.[k], k);
const out = { gid, mode, socket: socketArg, startedWall: Date.now() };
const clockNow = () => ev(() => window.npcNeedsSystem.clockMs);
const clock0 = await clockNow();
out.clockAtStart = clock0;
const evsSince = (re) => ev(re => window.__evs.filter(e => new RegExp(re).test(e.n)), re);
const sec = (c) => +((c - clock0) / 1000).toFixed(1);

async function socket(which) {
    await ev(() => window.__test.moveToNear('snack_machine_socket', { timeoutMs: 40000 }).catch(() => {}));
    await ev(id => window.__test.interact(id).catch(() => {}), 'snack_machine_socket');
    await t(700);
    const label = which === 'off' ? 'Switch off' : 'Switch on';
    const clicked = await ev(label => { const b = [...document.querySelectorAll('.game-confirm-overlay button')].find(x => x.textContent.trim() === label); if (!b) return false; b.click(); return true; }, label);
    await t(900); await closeMinigames();
    return clicked;
}
const hold = (npcs, needs = ['caffeine', 'work', 'social']) => ev(({ npcs, needs }) => { for (const n of npcs) for (const k of needs) window.__test.needs.set(n, k, 100); }, { npcs, needs });
const posOf = (npc) => ev(npc => { const b = window.npcBehaviorManager.getBehavior(npc); const s = window.npcNeedsSystem.getState(npc); return { x: Math.round(b.sprite.x), y: Math.round(b.sprite.y), mode: s.mode, job: s.job && { need: s.job.need, kind: s.job.kind, phase: s.job.phase, target: s.job.targetId }, parked: (s.parked || []).map(q => q.need + ':' + q.reason).join(','), hunger: +s.levels.hunger.toFixed(1), clock: window.npcNeedsSystem.clockMs, tick: window.npcNeedsSystem.tickCount }; }, npc);
let rects = {};
const refreshRects = async () => { Object.assign(rects, await ev(() => { const o = {}; for (const [id, r] of Object.entries(window.rooms)) { const p = window.roomPositions?.[id] || r.position; const m = r.map; if (p && m) o[id] = { x: p.x, y: p.y, w: m.widthInPixels, h: m.heightInPixels }; } return o; })); };
const roomOf = (x, y) => Object.entries(rects).find(([, r]) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h)?.[0] || 'between';
const logOf = (npc) => ev(npc => window.npcNeedsSystem.getLog().filter(e => e.npc === npc).map(e => ({ ...e })), npc);

// Sample one NPC's trip until it is back at its desk after eating (or maxMs). Returns the timeline.
async function trackTrip(npc, { maxMs = 150000, extra = null, holdOthers = [] } = {}) {
    const home = await posOf(npc);
    await refreshRects();
    const rows = []; const w0 = Date.now(); let left = null, using = null, backAt = null, used = null;
    let lastHold = Date.now();
    while (Date.now() - w0 < maxMs) {
        await t(400);
        if (Date.now() - lastHold > 4000) { lastHold = Date.now(); await hold([npc]); if (holdOthers.length) await hold(holdOthers, ['hunger']); }
        if (extra) await extra(rows);
        const p = await posOf(npc); await refreshRects();
        const room = roomOf(p.x, p.y);
        const dist = Math.hypot(p.x - home.x, p.y - home.y);
        const row = { gameS: sec(p.clock), room, x: p.x, y: p.y, dist: Math.round(dist), mode: p.mode, job: p.job && `${p.job.kind}/${p.job.need}/${p.job.phase}/${p.job.target || ''}`, parked: p.parked };
        rows.push(row);
        if (!left && p.job && p.job.need === 'hunger' && dist > 24) left = row;
        if (!using && p.job && p.job.need === 'hunger' && /fridge|snack_machine/.test(p.job.target || '') && p.job.phase === 'using') using = row;
        if (using && !used) { const l = await logOf(npc); if (l.some(e => e.ev === 'used' && /p2_fridge|snack_machine/.test(e.target || ''))) used = row; }
        if (used && !backAt && dist < 24 && !(p.job && p.job.need === 'hunger')) { backAt = row; break; }
    }
    const log = await logOf(npc);
    const evs = await evsSince('door_opened_by_npc|open_room|workstation_owner');
    const roomsSeq = rows.map(r => r.room).filter((r, i, a) => i === 0 || r !== a[i - 1]);
    return { npc, home, left, using, used, backAt, roomsSeq, rows, hungerLog: log.filter(e => /urgent|job_start|open_room|arrival|using|used|park|level_set/.test(e.ev)).slice(0, 60), doorEvents: evs.map(e => ({ n: e.n, gameS: sec(e.clock), d: e.d })) };
}
const summarise = (r, t0S) => ({ npc: r.npc, urgentToLeftS: r.left ? +(r.left.gameS - t0S).toFixed(1) : null, leftDeskGameS: r.left?.gameS, usingGameS: r.using?.gameS, usedGameS: r.used?.gameS, backGameS: r.backAt?.gameS, deskToFridgeS: r.left && r.using ? +(r.using.gameS - r.left.gameS).toFixed(1) : null, awayS: r.left && r.backAt ? +(r.backAt.gameS - r.left.gameS).toFixed(1) : null, route: r.roomsSeq.join(' > '), usedTarget: r.using?.job, doorEvents: r.doorEvents });

if (mode.startsWith('trip:')) {
    const [, npc, flag] = mode.split(':');
    const others = ['hampshire', 'pierce', 'lord'].filter(n => n !== npc);
    out.roomsAtStart = await ev(() => Object.keys(window.rooms));
    if (flag === 'p2first') {
        await ev(() => { const d = window.rooms.open_plan.doorSprites.find(d => d.doorProperties.connectedRoom === 'P2'); const cell = window.pathfindingManager.findNearestWalkableStartCell(d.x + 16, d.y + 48); const p = window.player; p.body.reset(p.x + cell.x - p.body.center.x, p.y + cell.y - p.body.center.y); });
        await t(800);
        // door walk-in, backlog 589: a tap now walks him through; keep him in open_plan as this run was written for
        await ev(() => window.__test.doors.walkIn(false));
        await ev(() => { const d = window.rooms.open_plan.doorSprites.find(d => d.doorProperties.connectedRoom === 'P2'); window.handleDoorInteraction(d); });
        await t(3500); await closeMinigames();
        await ev(() => window.__test.doors.walkIn(true));
        out.p2OpenedByPlayer = await ev(() => ({ loaded: !!window.rooms.P2, doorSpritesActive: window.rooms.open_plan.doorSprites.filter(d => d.active && d.doorProperties.connectedRoom === 'P2').length }));
        check('P2 loaded and opened by the player first', out.p2OpenedByPlayer.loaded, out.p2OpenedByPlayer);
    }
    if (socketArg === 'off') check('socket switched off', await socket('off') && (await gvar('lw_snack_machine_off')) === true);
    await hold(['hampshire', 'pierce', 'lord']); await hold(others, ['hunger']);
    const setClock = await clockNow();
    await ev(npc => window.__test.needs.set(npc, 'hunger', 19), npc);
    const r = await trackTrip(npc, { holdOthers: others });
    const s = summarise(r, sec(setClock));
    out.trip = s; out.timeline = r.rows; out.log = r.hungerLog;
    console.log(JSON.stringify(s));
    const wantTarget = socketArg === 'off' ? /p2_fridge/ : /snack_machine/;
    check(`${npc} used the ${socketArg === 'off' ? 'fridge' : 'snack machine'}`, !!r.using && wantTarget.test(r.using.job), { using: r.using?.job });
    const usedLog = r.hungerLog.find(e => e.ev === 'used'); out.levelAfterMeal = usedLog?.level; out.nextGapMin = usedLog?.level != null ? +((usedLog.level - 20) / 2).toFixed(1) : null;
    console.log('level after meal', out.levelAfterMeal, 'gap to next urgent (min, decay 2/min)', out.nextGapMin);
    check(`${npc} got back to the desk`, !!r.backAt, { backAt: r.backAt });
    if (socketArg === 'off') check(`${npc} route passes P2`, r.roomsSeq.includes('P2'), { route: s.route });
    if (socketArg === 'on') { /* machine is in open_plan: no door */ } else if (flag !== 'p2first') check('door opened by the NPC (door_opened_by_npc)', s.doorEvents.some(e => e.n === 'door_opened_by_npc'), { doorEvents: s.doorEvents });
    else check('no door_opened_by_npc (player had opened it)', !s.doorEvents.some(e => e.n === 'door_opened_by_npc'), { doorEvents: s.doorEvents });
}

if (mode === 'beats') {
    out.inventory = await ev(() => (window.inventory?.items || []).map(i => i.scenarioData?.id));
    if (socketArg === 'off') check('socket switched off', await socket('off') && (await gvar('lw_snack_machine_off')) === true);
    await ev(() => { const n = window.__test.needs; for (const w of ['hampshire', 'lord', 'pierce']) n.set(w, 'hunger', 100); for (const w of ['hampshire', 'lord']) for (const k of ['caffeine', 'work', 'social']) n.set(w, k, 100); });
    const trips = [];
    // A. Chris: a trip before the plant. No capture.
    let c0 = await clockNow(); await hold(['hampshire']); await ev(() => window.__test.needs.set('hampshire', 'hunger', 19));
    const tripA = await trackTrip('hampshire', { holdOthers: ['lord', 'pierce'] });
    trips.push({ label: 'chris trip before plant', ...summarise(tripA, sec(c0)) });
    const retA = await evsSince('workstation_owner_returned:staff_pc');
    check('Chris trip 1 (no plant): trip done and no capture', !!tripA.backAt && (await gvar('kp_creds_captured')) !== true, { returned: retA.map(e => ({ gameS: sec(e.clock), d: e.d })), captured: await gvar('kp_creds_captured') });
    // B. Chris: second trip, plant while she is away.
    await t(1500);
    await ev(() => window.__test.needs.set('hampshire', 'hunger', 19));
    c0 = await clockNow();
    let planted = null; let plantTry = 0;
    const plantExtra = async () => {
        if (planted || plantTry > 6) return;
        if (await gvar('staff_pc_owner_away')) {
            plantTry++;
            const mv = await ev(() => window.__test.moveToNear('staff_pc', { timeoutMs: 25000 }).then(r => r?.ok ?? true, e => String(e)));
            const r = await ev(() => window.__test.interact('staff_pc').catch(e => ({ ok: false, err: String(e) })));
            await t(700); await closeMinigames();
            const set = await gvar('kp_deviceA_set');
            if (set) planted = { gameS: sec(await clockNow()), mv, r: JSON.stringify(r).slice(0, 200) };
            else out.plantAttempts = [...(out.plantAttempts || []), { mv, r: JSON.stringify(r).slice(0, 300) }];
        }
    };
    const tripB = await trackTrip('hampshire', { holdOthers: ['lord', 'pierce'], extra: plantExtra });
    trips.push({ label: 'chris trip with plant', ...summarise(tripB, sec(c0)) });
    check('keylogger planted while Chris was away', !!planted, { planted, attempts: out.plantAttempts });
    await t(2500);
    const retB = (await evsSince('workstation_owner_returned:staff_pc')).map(e => ({ gameS: sec(e.clock), d: e.d }));
    const lastReturn = retB.at(-1);
    out.keyloggerEvents = (await evsSince('global_variable_changed:kp_creds_captured|workstation_owner_returned:staff_pc|workstation_owner_left:staff_pc')).map(e => ({ n: e.n, gameS: sec(e.clock), d: e.d }));
    check('capture fired (kp_creds_captured) after the plant', (await gvar('kp_creds_captured')) === true, { retB });
    check('capture fires at the desk return, after eating, not at the door', !!tripB.used && !!tripB.backAt && !!lastReturn && lastReturn.gameS >= tripB.used.gameS - 0.5, { usedGameS: tripB.used?.gameS, backGameS: tripB.backAt?.gameS, returnEventGameS: lastReturn?.gameS });
    // C. Sofia: drop the plain stick mid-trip; then the BadUSB when idle.
    await ev(() => { window.__test.needs.set('hampshire', 'hunger', 100); window.__test.needs.set('pierce', 'hunger', 100); });
    await t(500);
    c0 = await clockNow();
    await ev(() => window.__test.needs.set('lord', 'hunger', 19));
    let dropped = null;
    const sofiaHome = await posOf('lord');
    const dropExtra = async () => {
        if (dropped) return;
        const p = await posOf('lord');
        if (p.job && p.job.need === 'hunger' && Math.hypot(p.x - sofiaHome.x, p.y - sofiaHome.y) > 40) {
            const r = await ev(() => window.__test.inventoryAct('kit_usb', 'Drop here').catch(e => ({ ok: false, err: String(e) })));
            dropped = { gameS: sec(await clockNow()), r: JSON.stringify(r).slice(0, 160), sofia: p };
        }
    };
    const tripC = await trackTrip('lord', { holdOthers: ['hampshire', 'pierce'], extra: dropExtra, maxMs: 120000 });
    trips.push({ label: 'sofia trip with stick dropped mid-trip', ...summarise(tripC, sec(c0)) });
    await t(30000);
    out.usbEvents = (await evsSince('npc_picked_up|npc_used|item_dropped|global_variable_changed:kp_usb2_foothold|global_variable_changed:kp_usb_foothold')).map(e => ({ n: e.n, gameS: sec(e.clock), d: e.d.slice(0, 100) }));
    const pick = out.usbEvents.find(e => e.n.startsWith('npc_picked_up'));
    check('Sofia picked up the stick dropped mid-trip', !!dropped && !!pick, { droppedGameS: dropped?.gameS, pickGameS: pick?.gameS, delayAfterDropS: dropped && pick ? +(pick.gameS - dropped.gameS).toFixed(1) : null, backAtDeskS: tripC.backAt?.gameS, usedFridgeS: tripC.used?.gameS });
    check('stick used at her PC (kp_usb2_foothold)', (await gvar('kp_usb2_foothold')) === true, { usbEvents: out.usbEvents });
    await t(3000);
    const dB = await clockNow();
    const rB = await ev(() => window.__test.inventoryAct('kit_deviceB', 'Drop here').catch(e => ({ ok: false, err: String(e) })));
    let fb = null; const wB = Date.now();
    while (Date.now() - wB < 90000) { await t(1000); if ((await gvar('kp_usb_foothold')) === true) { fb = (await clockNow() - dB) / 1000; break; } }
    check('BadUSB baseline (no trip): foothold', fb != null, { dropResult: JSON.stringify(rB).slice(0, 120), footholdAfterS: fb && +fb.toFixed(1) });
    // D. Melanie: hunger-forced trip, access her screen while away. Caffeine stays natural for her.
    await ev(() => { window.__test.needs.set('lord', 'hunger', 100); window.__test.needs.set('hampshire', 'hunger', 100); window.__test.needs.set('pierce', 'hunger', 19); });
    c0 = await clockNow();
    let accessed = null;
    const melExtra = async () => {
        if (accessed) return;
        if (await gvar('staff_pc_2_owner_away')) {
            await ev(() => window.__test.moveToNear('staff_pc_2', { timeoutMs: 25000 }).catch(() => {}));
            const r = await ev(() => window.__test.interact('staff_pc_2').catch(e => ({ ok: false, err: String(e) })));
            await t(800);
            const mg = await ev(() => window.__test.getState().activeMinigame?.id || null);
            await closeMinigames();
            if ((await gvar('staff_pc_2_accessed')) || (await gvar('kp_unlocked_screen'))) accessed = { gameS: sec(await clockNow()), mg, r: JSON.stringify(r).slice(0, 160) };
        }
    };
    const tripD = await trackTrip('pierce', { holdOthers: ['hampshire', 'lord'], extra: melExtra, maxMs: 150000 });
    trips.push({ label: 'melanie trip, screen accessed while away', ...summarise(tripD, sec(c0)) });
    check('Melanie unlocked screen reached while she was away (kp_unlocked_screen)', !!accessed && (await gvar('kp_unlocked_screen')) === true, { accessed });
    out.melanieEvents = (await evsSince('workstation_owner_left:staff_pc_2|workstation_accessed|workstation_owner_returned:staff_pc_2|global_variable_changed:kp_melanie|global_variable_changed:pierce_printout|global_variable_changed:hampshire_badge')).map(e => ({ n: e.n, gameS: sec(e.clock), d: e.d.slice(0, 100) }));
    out.globalsEnd = { pierce_printout_left: await gvar('pierce_printout_left'), hampshire_badge_left: await gvar('hampshire_badge_left'), kp_melanie_away_cue: await gvar('kp_melanie_away_cue'), kp_unlocked_screen: await gvar('kp_unlocked_screen'), kp_creds_captured: await gvar('kp_creds_captured'), kp_usb_foothold: await gvar('kp_usb_foothold') };
    out.trips = trips;
    out.eventsTail = (await ev(() => window.__evs.slice(-200))).map(e => ({ n: e.n, gameS: sec(e.clock), d: e.d.slice(0, 80) }));
    console.log(JSON.stringify(trips));
}

if (mode === 'unaided') {
    const maxMs = +maxMinArg * 60000;
    if (socketArg === 'off') check('socket switched off', await socket('off') && (await gvar('lw_snack_machine_off')) === true);
    const NPCS = ['hampshire', 'pierce', 'lord'];
    const reg = await ev(() => window.npcNeedsSystem.getLog().filter(e => e.ev === 'registered').map(e => ({ npc: e.npc, t: e.t })));
    const w0 = Date.now(); const timeline = []; const last = {}; const clockCheck = [];
    let nextClockCheck = 0;
    while (Date.now() - w0 < maxMs) {
        await t(2000);
        await refreshRects();
        for (const n of NPCS) {
            const p = await posOf(n); const room = roomOf(p.x, p.y);
            const key = `${room}|${p.mode}|${p.job ? p.job.need + p.job.phase + p.job.target : ''}`;
            if (last[n] !== key) { last[n] = key; timeline.push({ npc: n, wallS: +((Date.now() - w0) / 1000).toFixed(0), gameS: sec(p.clock), room, mode: p.mode, job: p.job && `${p.job.kind}/${p.job.need}/${p.job.phase}/${p.job.target || ''}`, hunger: p.hunger }); }
        }
        if (Date.now() - w0 >= nextClockCheck) { nextClockCheck += 60000; clockCheck.push({ wallS: +((Date.now() - w0) / 1000).toFixed(0), clockS: sec(await clockNow()) }); }
        await closeMinigames();
        fs.writeFileSync(`${outDir}/${tag}-timeline.partial.json`, JSON.stringify({ gid, wallS: (Date.now() - w0) / 1000, timeline, clockCheck }, null, 1));
        const log = await ev(() => window.npcNeedsSystem.getLog().filter(e => e.ev === 'used').map(e => ({ npc: e.npc, target: e.target })));
        if (NPCS.every(n => log.some(e => e.npc === n && /p2_fridge|snack_machine/.test(e.target)))) { await t(40000); break; }
    }
    const log = await ev(() => window.npcNeedsSystem.getLog().filter(e => /hunger|open_room|p2_fridge|snack|registered|using|used|arrival/.test(JSON.stringify(e))).slice(0, 500));
    const regT = Object.fromEntries(reg.map(r => [r.npc, r.t]));
    const evs = (await evsSince('door_opened_by_npc|workstation_owner')).map(e => ({ n: e.n, gameS: sec(e.clock), d: e.d.slice(0, 100) }));
    const perNpc = {};
    const min = (e, rt) => e && +(((e.t - rt) * 0.25) / 60).toFixed(2);
    for (const n of NPCS) {
        const mine = log.filter(e => e.npc === n); const rt = regT[n] ?? 0;
        const js = mine.find(e => e.ev === 'job_start' && e.need === 'hunger');
        const usingE = mine.find(e => e.ev === 'using' && /p2_fridge|snack_machine/.test(e.target || ''));
        const usedE = mine.find(e => e.ev === 'used' && /p2_fridge|snack_machine/.test(e.target || ''));
        const urg = mine.find(e => e.ev === 'urgent' && e.need === 'hunger');
        perNpc[n] = { registeredTick: rt, urgentMin: min(urg, rt), firstHungerJobMin: min(js, rt), jobTarget: js?.target, usingMin: min(usingE, rt), usingTarget: usingE?.target, usedMin: min(usedE, rt) };
    }
    out.perNpc = perNpc; out.timeline = timeline; out.clockCheck = clockCheck; out.doorEvents = evs; out.log = log.slice(0, 250);
    out.totalWallS = +((Date.now() - w0) / 1000).toFixed(0); out.clockS = sec(await clockNow());
    console.log(JSON.stringify({ perNpc, totalWallS: out.totalWallS, clockS: out.clockS, clockCheck: clockCheck.slice(-3) }));
    check('at least one reached the fridge/snack machine inside 15 min', Object.values(perNpc).some(p => p.usingMin != null && p.usingMin <= 15), { perNpc });
}

if (mode.startsWith('barks')) {
    const flag = mode.split(':')[1]; // 'p2first' or undefined
    const EXPECTED = { hampshire: "Snack machine's dead again. I'll pop to the kitchen.", lord: "Oh, the machine's not working. I'll grab something from the fridge.", pierce: "Snack machine's off. Kitchen it is, then." };
    const NPCS = flag === 'p2first' ? ['hampshire'] : ['hampshire', 'pierce', 'lord'];
    out.roomsAtStart = await ev(() => Object.keys(window.rooms));
    if (flag === 'p2first') {
        await ev(() => { const d = window.rooms.open_plan.doorSprites.find(d => d.doorProperties.connectedRoom === 'P2'); const cell = window.pathfindingManager.findNearestWalkableStartCell(d.x + 16, d.y + 48); const p = window.player; p.body.reset(p.x + cell.x - p.body.center.x, p.y + cell.y - p.body.center.y); });
        await t(800);
        // door walk-in, backlog 589: a tap now walks him through; keep him in open_plan as this run was written for
        await ev(() => window.__test.doors.walkIn(false));
        await ev(() => { const d = window.rooms.open_plan.doorSprites.find(d => d.doorProperties.connectedRoom === 'P2'); window.handleDoorInteraction(d); });
        await t(3500); await closeMinigames();
        await ev(() => window.__test.doors.walkIn(true));
        const p2 = await ev(() => ({ loaded: !!window.rooms.P2 }));
        check('P2 loaded and opened by the player first', p2.loaded, p2);
    }
    if (socketArg === 'off') check('socket switched off', await socket('off') && (await gvar('lw_snack_machine_off')) === true);
    else check('socket left on (lw_snack_machine_off not set)', (await gvar('lw_snack_machine_off')) !== true, { v: await gvar('lw_snack_machine_off') });
    await hold(['hampshire', 'pierce', 'lord']);
    const tripsPerNpc = (socketArg === 'off' && flag !== 'p2first') ? 2 : 1;
    const barkByNpc = {};
    for (const npc of NPCS) {
        const others = ['hampshire', 'pierce', 'lord'].filter(n => n !== npc);
        barkByNpc[npc] = [];
        for (let k = 0; k < tripsPerNpc; k++) {
            await hold(['hampshire', 'pierce', 'lord']); await hold(others, ['hunger']);
            const beforeLen = await ev(() => window.__barks.length);
            await ev(n => window.__test.needs.set(n, 'hunger', 19), npc);
            const r = await trackTrip(npc, { holdOthers: others });
            const all = await ev(() => window.__barks.slice());
            const mine = all.slice(beforeLen).filter(b => b.npcId === npc);
            barkByNpc[npc].push({ trip: k + 1, barks: mine.map(b => ({ message: b.message, useTTS: b.useTTS, gameS: sec(b.clock) })), backAt: !!r.backAt, route: r.roomsSeq.join(' > '), usedTarget: r.using?.job, doorByNpc: r.doorEvents.some(e => e.n === 'door_opened_by_npc') });
            await t(1500);
        }
    }
    out.barkByNpc = barkByNpc;
    out.ttsRequests = ttsReqs.filter(r => NPCS.includes(r.npc));
    out.globalsEnd = { lw_snack_machine_off: await gvar('lw_snack_machine_off'), lw_snack_machine_off_ever: await gvar('lw_snack_machine_off_ever'), lw_staff_lured_kitchen: await gvar('lw_staff_lured_kitchen') };
    console.log(JSON.stringify({ barkByNpc, globalsEnd: out.globalsEnd, ttsRequests: out.ttsRequests }));
    for (const npc of NPCS) {
        const trips = barkByNpc[npc];
        const total = trips.reduce((s, tp) => s + tp.barks.length, 0);
        if (socketArg === 'off') {
            check(`${npc}: bark fired on its hunger trip`, trips[0].barks.length === 1 && trips[0].barks[0].message === EXPECTED[npc], { trip1: trips[0].barks });
            if (flag !== 'p2first') check(`${npc}: bark fires ONCE across two trips (onceOnly)`, total === 1 && trips[1].barks.length === 0, { total, trip2: trips[1].barks });
            check(`${npc}: that bark is voiced (useTTS true)`, trips[0].barks[0]?.useTTS === true, { useTTS: trips[0].barks[0]?.useTTS });
        } else {
            check(`${npc}: NO bark with the socket on`, total === 0, { trips });
        }
    }
    if (socketArg === 'off') {
        check('lw_snack_machine_off_ever true (off run)', out.globalsEnd.lw_snack_machine_off_ever === true, out.globalsEnd);
        check('lw_staff_lured_kitchen true (a staffer was lured)', out.globalsEnd.lw_staff_lured_kitchen === true, out.globalsEnd);
        const servedNpcs = new Set(out.ttsRequests.filter(r => r.status === 200 && /audio/.test(r.ct || '')).map(r => r.npc));
        const reqNpcs = new Set(out.ttsRequests.map(r => r.npc));
        check('each NPC bark produced a /tts request', NPCS.every(n => reqNpcs.has(n)), { reqNpcs: [...reqNpcs], ttsCount: out.ttsRequests.length });
        check('each NPC bark /tts served cached audio (200, audio/*)', NPCS.every(n => servedNpcs.has(n)), { servedNpcs: [...servedNpcs], ttsRequests: out.ttsRequests });
        if (flag === 'p2first') check('hampshire: no door_opened_by_npc (player had opened P2)', !barkByNpc.hampshire[0].doorByNpc, { door: barkByNpc.hampshire[0].doorByNpc });
    }
}

check('page errors 0', errs.length === 0, { errs });
out.checks = checks; out.wallS = +((Date.now() - out.startedWall) / 1000).toFixed(0); out.clockEndS = sec(await clockNow());
fs.writeFileSync(`${outDir}/${tag}.json`, JSON.stringify(out, null, 1) + '\n');
await browser.close();
process.exit(mode === 'unaided' ? 0 : (checks.every(c => c.pass) ? 0 : 1));
