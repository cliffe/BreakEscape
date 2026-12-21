// Snack machine wall socket + staff fridge as a second hunger source (lab_physical_pentest).
//   node tools/playtest/lpp-snack-power-proof.mjs <gameId> <port> <outDir> <opened|unopened>
//
// Make the game first (fresh, never an existing row):
//   PLAYTEST_PORT=<port> tools/playtest/new-game.sh lab_physical_pentest --start-room open_plan \
//     --unlock hall --unlock reception --unlock P2
// "opened": the player visits P2 (so the kitchen is loaded, as after any normal walk through it)
//   and comes back to open_plan before the test starts.
// "opened": the player really opens P2's door from open_plan (handleDoorInteraction, as a click does) and
//   leaves it open: the door sprite is gone for good and P2 is loaded with an open doorway.
// "shut": P2 is loaded (a teleport + loadRoom) but its door is never opened: the closed door blocks the path
//   grid, so p2_fridge is unreachable and hampshire parks no_source (the finding this script exists to show).
// "unopened": P2 is unlocked but the player never goes in, so only open_plan is loaded.
//
// Steps: the player walks to the socket and switches the snack machine off (real click, real confirm);
// hampshire's caffeine and work are held high so only hunger is in play, then her hunger is pushed
// to 10 (urgentAt 20) through window.__test.needs.set. The script samples her sprite every 400 ms and
// records the rooms she passes through, the time from leaving her desk to the fridge, and the needs log.
// "opened" then switches the socket back on and pushes lord's hunger the same way to show the
// snack machine used again. Exit code 0 when every check passes (unopened only reports).
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire('/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/node_modules/');
const { chromium } = require('playwright-core');
const EXEC = '/home/cliffe/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell';
const [gid, port = '3412', outDir = 'tmp/handover/lpp-dispensers/snack', variant = 'opened'] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ headless: true, executablePath: EXEC });
const page = await browser.newPage({ viewport: { width: 1280, height: 640 } });
const errs = [];
page.on('pageerror', e => errs.push(String(e).slice(0, 300)));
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

const checks = [];
const check = (name, pass, detail = {}) => { checks.push({ name, pass: !!pass, ...detail }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail).slice(0, 400)); };
const gvar = (k) => ev(k => window.gameState?.globalVariables?.[k], k);

// Hide the HUD and frame a world point at 2x for a screenshot.
async function shot(name, cx, cy) {
    await ev(({ cx, cy }) => {
        if (!document.getElementById('lpp-shot-style')) {
            const st = document.createElement('style'); st.id = 'lpp-shot-style'; document.head.appendChild(st);
            document.querySelectorAll('body > *:not(script)').forEach(e => { if (!e.querySelector('canvas') && e.tagName !== 'CANVAS') e.dataset.hid = e.style.display, e.style.display = 'none'; });
        }
        const c = window.game.cameras.main; c.stopFollow(); c.setZoom(2); c.centerOn(cx, cy);
    }, { cx, cy });
    await t(700);
    const p = `${outDir}/${variant}-${name}.png`;
    await page.screenshot({ path: p });
    await ev(() => { document.querySelectorAll('body > *[data-hid]').forEach(e => { e.style.display = e.dataset.hid; delete e.dataset.hid; }); const c = window.game.cameras.main; c.setZoom(window.__lppZoom || 1); c.startFollow(window.player); });
    return p;
}

// The room a world point is in, from the loaded rooms' rectangles.
const ROOM_AT = () => ev(() => {
    const out = {}; for (const [id, r] of Object.entries(window.rooms)) { const p = window.roomPositions?.[id] || r.position; const m = r.map; if (p && m) out[id] = { x: p.x, y: p.y, w: m.widthInPixels, h: m.heightInPixels }; }
    return out;
});

async function goRoom(room) {
    await ev(async (r) => {
        if (!window.rooms[r]) await window.loadRoom(r);
        const rp = window.roomPositions?.[r] || window.rooms[r]?.position;
        const map = window.rooms[r]?.map;
        const cell = window.pathfindingManager?.findNearestWalkableStartCell?.(rp.x + map.widthInPixels / 2, rp.y + map.heightInPixels * 0.7);
        const p = window.player; p.body.reset(p.x + cell.x - p.body.center.x, p.y + cell.y - p.body.center.y);
    }, room);
    await t(1500); await closeMinigames();
}

async function socket(which) {
    const mv = await ev(() => window.__test.moveToNear('snack_machine_socket', { timeoutMs: 40000 }).then(r => ({ ok: r?.ok ?? true }), e => ({ err: String(e) })));
    const r = await ev(id => window.__test.interact(id).catch(e => ({ ok: false, err: String(e) })), 'snack_machine_socket');
    await t(700);
    const label = which === 'off' ? 'Switch off' : 'Switch on';
    const labels = await ev(() => [...document.querySelectorAll('.game-confirm-overlay button')].map(b => b.textContent.trim()));
    const clicked = await ev(label => { const b = [...document.querySelectorAll('.game-confirm-overlay button')].find(x => x.textContent.trim() === label); if (!b) return false; b.click(); return true; }, label);
    await t(900); await closeMinigames();
    return { mv, interact: r?.ok ?? r, labels, clicked };
}

if (variant === 'shut') { await goRoom('P2'); await goRoom('open_plan'); }
if (variant === 'opened') {
    // stand south of the P2 door in open_plan, then click it as the player would
    await ev(() => {
        const d = window.rooms.open_plan.doorSprites.find(d => d.doorProperties.connectedRoom === 'P2');
        const cell = window.pathfindingManager.findNearestWalkableStartCell(d.x + 16, d.y + 48);
        const p = window.player; p.body.reset(p.x + cell.x - p.body.center.x, p.y + cell.y - p.body.center.y);
    });
    await t(800);
    // door walk-in, backlog 589: a tap now walks him through; keep him in open_plan as this run was written for
    await ev(() => window.__test.doors.walkIn(false));
    await ev(() => { const d = window.rooms.open_plan.doorSprites.find(d => d.doorProperties.connectedRoom === 'P2'); window.handleDoorInteraction(d); });
    await t(3500); await closeMinigames();
    await ev(() => window.__test.doors.walkIn(true));
    const st = await ev(() => ({ loaded: !!window.rooms.P2, stillThere: window.rooms.open_plan.doorSprites.filter(d => d.active && d.doorProperties.connectedRoom === 'P2').map(d => d.doorProperties.open), p2: (window.rooms.P2?.doorSprites || []).map(d => d.doorProperties.open) }));
    console.log('door opened by the player', JSON.stringify(st));
}
const rooms0 = await ev(() => Object.keys(window.rooms));
console.log('rooms loaded at start', rooms0.join(','));

// 0. one click on the machine must not open the socket's confirm, and the socket's click opens only its own
await ev(() => window.__test.moveToNear('snack_machine', { timeoutMs: 40000 }).catch(() => {}));
await ev(() => window.__test.interact('snack_machine').catch(() => {}));
await t(700);
const machineClickConfirms = await ev(() => [...document.querySelectorAll('.game-confirm-overlay button')].map(b => b.textContent.trim()));
check('a click on the snack machine opens no switch confirm', machineClickConfirms.length === 0, { confirms: machineClickConfirms });
await closeMinigames();
await ev(() => { document.querySelectorAll('.game-confirm-overlay, .game-display-dialog').forEach(e => e.remove()); });

// 1. switch off
const off = await socket('off');
check('socket click offers Switch off / Leave it and Switch off applies', off.labels.includes('Switch off') && off.labels.includes('Leave it') && off.clicked && (await gvar('lw_snack_machine_off')) === true, off);
const tex = await ev(() => { const o = Object.values(window.rooms.open_plan.objects).find(o => o.scenarioData?.id === 'snack_machine_socket'); return o?.texture?.key; });
check('socket shows its off sprite', tex === 'power_socket_drop_off1', { tex });
const sp = await ev(() => { const o = Object.values(window.rooms.open_plan.objects).find(o => o.scenarioData?.id === 'snack_machine'); return { x: o.x, y: o.y, w: o.displayWidth, h: o.displayHeight }; });
{ const f = await shot("socket-off", 320, 160); console.log("shot", f); }

// 2. push hampshire's hunger urgent, everything else held high
const hold = (npc) => ev(npc => { window.__test.needs.set(npc, 'caffeine', 100); window.__test.needs.set(npc, 'work', 100); window.__test.needs.set(npc, 'social', 100); }, npc);
await hold('hampshire'); await hold('lord'); await hold('pierce');
const posOf = (npc) => ev(npc => { const b = window.npcBehaviorManager.getBehavior(npc); const s = window.npcNeedsSystem.getState(npc); return { x: Math.round(b.sprite.x), y: Math.round(b.sprite.y), broom: b.roomId, mode: s.mode, job: s.job && { need: s.job.need, kind: s.job.kind, phase: s.job.phase, target: s.job.targetId }, parked: s.parked, hunger: s.levels.hunger, clock: window.npcNeedsSystem.clockMs, tick: window.npcNeedsSystem.tickCount }; }, npc);
const home = await posOf('hampshire');
const rects = await ROOM_AT();
const roomOf = (x, y) => Object.entries(rects).find(([, r]) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h)?.[0] || 'between/unloaded';
const t0Tick = home.tick;
const setR = await ev(() => window.__test.needs.set('hampshire', 'hunger', 10));
const wall0 = Date.now(), clock0 = home.clock;
const track = [];
let leftDesk = null, atFridge = null, shotFridge = false, holdAt = Date.now();
const maxMs = variant === 'unopened' ? 120000 : 150000;
while (Date.now() - wall0 < maxMs) {
    await t(400);
    if (Date.now() - holdAt > 4000) { holdAt = Date.now(); await hold('hampshire'); await hold('lord'); await hold('pierce'); }   // caffeine decays 30/min: keep it out of the way
    const p = await posOf('hampshire');
    const rect = await ROOM_AT();
    Object.assign(rects, rect);
    const room = roomOf(p.x, p.y);
    const row = { wallS: +((Date.now() - wall0) / 1000).toFixed(1), gameS: +((p.clock - clock0) / 1000).toFixed(1), x: p.x, y: p.y, room, mode: p.mode, job: p.job && `${p.job.kind}/${p.job.need}/${p.job.phase}/${p.job.target || ''}`, parked: p.parked.map(q => q.need + ':' + q.reason).join(',') };
    track.push(row);
    const dist = Math.hypot(p.x - home.x, p.y - home.y);
    if (!leftDesk && p.job && p.job.need === 'hunger' && dist > 24) leftDesk = row;   // the hunger job only: another need's trip does not count
    // at the fridge = the hunger job is in its `using` phase on p2_fridge (exact target, not a regexp over the log)
    if (!atFridge && p.job && p.job.need === 'hunger' && p.job.target === 'p2_fridge' && p.job.phase === 'using') atFridge = row;
    if (room === 'P2' && !shotFridge && p.y < (rects.P2?.y ?? 0) + 120) { shotFridge = true; const rp = rects.P2; check.fridgeShot = await shot('hampshire-in-P2', rp.x + rp.w / 2, rp.y + rp.h / 2); }
    if (atFridge && p.mode && /idle|home|returning/.test(p.mode)) { await t(1000); break; }
    if (variant === 'unopened' && track.length > 40 && track.slice(-40).every(r => r.x === row.x && r.y === row.y) && row.wallS > 40) break;
}
const fullLog = await ev(() => window.npcNeedsSystem.getLog().filter(e => e.npc === 'hampshire' || /snack|fridge/.test(String(e.target))));
fs.writeFileSync(`${outDir}/${variant}-track.json`, JSON.stringify({ gid, variant, home, setR, leftDesk, atFridge, track, log: fullLog }, null, 1) + '\n');
const roomsSeq = track.map(r => r.room).filter((r, i, a) => i === 0 || r !== a[i - 1]);
const usedFridge = fullLog.some(e => e.ev === 'used' && e.npc === 'hampshire' && e.target === 'p2_fridge');
const usedSnack = fullLog.some(e => e.ev === 'used' && e.target === 'snack_machine' && e.npc === 'hampshire');
console.log(JSON.stringify({ roomsSeq, leftDesk, atFridge, usedFridge, usedSnack, parked: track.at(-1).parked, last: track.at(-1) }, null, 0));
const hlog = fullLog.filter(e => e.npc === 'hampshire').map(e => `${e.t}:${e.ev}:${e.target || ''}:${JSON.stringify({ ...e, t: undefined, ev: undefined, npc: undefined, target: undefined }).slice(0, 120)}`);
console.log('hampshire log:\n' + hlog.slice(0, 40).join('\n'));

if (variant === 'opened') {
    check('hampshire walked via P2 to the fridge, not the snack machine', roomsSeq.includes('P2') && usedFridge && !usedSnack, { roomsSeq, usedFridge, usedSnack });
    check('trip timed (left desk to fridge)', !!leftDesk && !!atFridge, { leftDesk, atFridge, tripGameS: leftDesk && atFridge ? +(atFridge.gameS - leftDesk.gameS).toFixed(1) : null, tripWallS: leftDesk && atFridge ? +(atFridge.wallS - leftDesk.wallS).toFixed(1) : null });
    // 3. switch back on; lord's hunger goes urgent; the snack machine is used again
    // let hampshire finish and the clock settle first
    const on = await socket('on');
    check('socket offers Switch on and applies', on.labels.includes('Switch on') && on.clicked && (await gvar('lw_snack_machine_off')) === false, on);
    const tex2 = await ev(() => { const o = Object.values(window.rooms.open_plan.objects).find(o => o.scenarioData?.id === 'snack_machine_socket'); return o?.texture?.key; });
    check('socket back on its on sprite', tex2 === 'power_socket_drop1', { tex2 });
    await hold('lord'); await hold('pierce');
    await ev(() => window.__test.needs.set('lord', 'hunger', 10));
    const w1 = Date.now(); let snackUse = null;
    while (Date.now() - w1 < 90000) {
        await t(500);
        const l = await ev(() => window.npcNeedsSystem.getLog().filter(e => e.npc === 'lord' && e.target).map(e => ({ ev: e.ev, target: e.target })));
        snackUse = l.find(e => e.target === 'snack_machine' && /use/.test(e.ev));
        if (snackUse) { const lr = await ev(() => { const b = window.npcBehaviorManager.getBehavior('lord'); return { x: b.sprite.x, y: b.sprite.y }; }); if (!check.snackShot) check.snackShot = await shot('lord-at-snack-machine', 320, 160); break; }
    }
    check('with the socket on, lord uses the snack machine again', !!snackUse, { snackUse, wallS: +((Date.now() - w1) / 1000).toFixed(1) });
} else {
    console.log('UNOPENED REPORT: roomsSeq', roomsSeq.join(' > '), '| hunger need parked/status', JSON.stringify(track.at(-1)));
}
check('page errors 0', errs.length === 0, { errs });
fs.writeFileSync(`${outDir}/${variant}-summary.json`, JSON.stringify({ gid, variant, roomsAtStart: rooms0, checks }, null, 1) + '\n');
await browser.close();
process.exit(variant === 'opened' ? (checks.every(c => c.pass) ? 0 : 1) : 0);
