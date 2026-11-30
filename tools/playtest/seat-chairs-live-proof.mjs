// Live proof for the seat-chair fixes (branch fix/seat-chairs-walk). Headless, window.__test bridge, fixed steps on, 20 fps physics.
//   node tools/playtest/seat-chairs-live-proof.mjs <phase> <gameId> [port] [outDir]
// phases:
//   facings  <room> <textureRegex>  : every chair in the room matching the regex, all 8 facings, plus the player seated
//   approach                       : sit approach / stand up / step off in the start room, samples + screenshot strip
//   npc                            : watch needs NPCs in open_plan (walk-anim sampling)
// Rooms behind locks are not entered by a solve: open_plan is walked to (reception, hall, open_plan).
import fs from 'node:fs';
import { boot } from './seat-chairs-boot.mjs';
const [phase, ...rest] = process.argv.slice(2);
const out = process.env.OUT || 'tmp/handover/seat-chairs/live';
fs.mkdirSync(out, { recursive: true });
const gid = rest[0], port = rest[1] || '3402';
const { browser, page, errs } = await boot(gid, port);
const sleep = ms => page.waitForTimeout(ms);
const rect = await page.evaluate(() => { const r = document.querySelector('canvas').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
const CROP = 300;
const shot = async (name) => { await page.screenshot({ path: `${out}/${name}.png`, clip: { x: rect.x + rect.w / 2 - CROP / 2, y: rect.y + rect.h / 2 - CROP / 2, width: CROP, height: CROP } }); return `${out}/${name}.png`; };
const camAt = (x, y, z = 4) => page.evaluate(([x, y, z]) => { const c = window.game.cameras.main; c.stopFollow(); c.removeBounds?.(); c.setZoom(z); c.centerOn(x, y); }, [x, y, z]);
const camFollow = (z = 3) => page.evaluate(z => { const c = window.game.cameras.main; c.setZoom(z); c.startFollow(window.player, true, 0.2, 0.2); }, z);
const walkTo = async (room) => { for (const r of ['reception', 'hall', 'open_plan']) { const x = await page.evaluate(r => window.__test.enterRoom(r).catch(e => ({ ok: false, e: String(e) })), r); if (!x.ok) console.log('enterRoom', r, JSON.stringify(x).slice(0, 200)); await sleep(800); if (r === room) break; } };
const chairsIn = (re) => page.evaluate(re => (window.chairs || []).filter(c => new RegExp(re).test(c.texture.key) && c.active).map((c, i) => ({ i, k: c.texture.key, x: c.x, y: c.y })), re);
const log = {};

async function facingsFor(room, re, tag) {
    const chairs = await chairsIn(re);
    log[`${tag}_chairs`] = chairs;
    const c0 = chairs[+(process.env.CHAIR || 0)];
    const idx = c0.i; // index among matches
    const get = `(window.chairs||[]).filter(c=>new RegExp(${JSON.stringify(re)}).test(c.texture.key)&&c.active)[${idx}]`;
    const order = await page.evaluate(g => { const c = eval(g); return window.seating.seatSpec(c).order; }, get);
    log[`${tag}_order`] = order;
    // Hide the standing player so only the chair shows in the chair-only shots (shown again for the sits)
    await page.evaluate(() => { window.player.setVisible(false); });
    const files = [];
    for (const f of order) {
        await page.evaluate(([g, f]) => { const c = eval(g); window.seating.setChairFacing(c, f); }, [get, f]);
        await camAt(c0.x + 20, c0.y + 20);
        await sleep(250);
        files.push(await shot(`${tag}_chair_${f}`));
    }
    log[`${tag}_facing_files`] = files;
    await page.evaluate(() => { window.player.setVisible(true); });
    return { get, order };
}

async function seatedShots(get, tag, facingsWanted) {
    // Chair facing set first (the sit takes the chair's facing), then sit and wait for seated, then turn the driver.
    const res = [];
    const home = await page.evaluate(g => { const c = eval(g); return { x: c.x, y: c.y }; }, get);
    for (const f of facingsWanted) {
        let ok = false, tries = 0;
        for (const [ang, d] of [[0, 102], [180, 102], [30, 110], [330, 110], [150, 110], [210, 110], [90, 100], [270, 100]]) {
            tries++;
            const cell = await page.evaluate(([g, ang, d]) => { const c = eval(g), bc = c.body.center; return window.pathfindingManager.findNearestWalkableStartCell(bc.x + Math.cos(ang * Math.PI / 180) * d, bc.y + Math.sin(ang * Math.PI / 180) * d); }, [get, ang, d]);
            if (!cell) continue;
            await page.evaluate(([g, f, cell, home]) => { const c = eval(g), p = window.player; if (window.seating.isSeated()) window.seating.standUp(); c.setPosition(home.x, home.y); c.body.reset(home.x, home.y); c.body.setVelocity(0, 0); window.seating.setChairFacing(c, f);
                p.body.reset(p.x + cell.x - p.body.center.x, p.y + cell.y - p.body.center.y); window.seating.trySit(c); }, [get, f, cell, home]);
            await camFollow(3);
            for (let i = 0; i < 40 && !ok; i++) { await sleep(150); ok = await page.evaluate(() => window.seating.isSeated() && !window.seating.isMounting()); if (!ok && i > 3 && !(await page.evaluate(() => window.seating.isSeated()))) break; }
            if (ok) break;
        }
        const dirMap = { 'south': 'down', 'south-east': 'down-right', 'east': 'right', 'north-east': 'up-right', 'north': 'up', 'north-west': 'up-left', 'west': 'left', 'south-west': 'down-left' };
        await page.evaluate(d => { window.player.direction = d; }, dirMap[f]);
        await sleep(400);
        const st = await page.evaluate(() => ({ seated: window.seating.isSeated() && !window.seating.isMounting(), pose: window.seating.currentPose(), dir: window.player.direction, chairFacing: window.seating.chairFacing(window.seating.currentSeat()), tex: window.seating.currentSeat()?.texture.key }));
        const c = await page.evaluate(g => { const c = eval(g); return { x: c.x, y: c.y }; }, get);
        await camAt(c.x + 20, c.y + 20);
        await sleep(200);
        const file = await shot(`${tag}_seated_${f}`);
        res.push({ wanted: f, seatedOk: ok, tries, st, file });
        await page.evaluate(() => window.seating.standUp());
        await sleep(1200);
    }
    log[`${tag}_seated`] = res;
}

if (phase === 'facings') {
    const [, , room, re, tag] = rest.length > 4 ? [0, 0, ...rest.slice(2)] : [0, 0, ...rest.slice(2)];
    if (room === 'open_plan') await walkTo('open_plan');
    if (room === 'P4') {
        // P4 is key-locked behind the badge zone (the server refuses its data). Test shortcut: seed the client's room-data
        // cache with a bare P4 (map type only, no scenario objects or NPCs) so loadRoom builds the Tiled map and its chairs.
        // No game row or stored scenario is touched.
        const r = await page.evaluate(async () => {
            const sc = window.gameScenario.rooms?.P4 || {};
            window.roomDataCache.set('P4', { ...sc, type: 'room_lw_archive', npcs: [], objects: [], locked: false, lighting: { mode: 'on' } });
            await window.loadRoom('P4');
            const rp = window.roomPositions.P4, map = window.rooms.P4?.map;
            const cell = window.pathfindingManager.findNearestWalkableStartCell(rp.x + (map?.widthInPixels || 320) / 2, rp.y + (map?.heightInPixels || 288) * 0.7);
            const p = window.player; p.body.reset(p.x + cell.x - p.body.center.x, p.y + cell.y - p.body.center.y);
            return { loaded: !!window.rooms.P4, scKeys: Object.keys(sc), cell };
        });
        log.p4_seed = r;
        await sleep(1500);
    }
    await sleep(1500);
    const { get } = await facingsFor(room, re, tag);
    const want = (process.env.SEATED || 'south,north').split(',');
    await seatedShots(get, tag, want);
}

if (phase === 'approach') {
    const re = rest[3] || 'chair-darkgreen-1', tag = rest[4] || 'approach';
    const get = `(window.chairs||[]).filter(c=>new RegExp(${JSON.stringify(re)}).test(c.texture.key)&&c.active)[${+(process.env.CHAIR || 0)}]`;
    // Find a start cell 3+ tiles from the chair (96 px or more) that the straight mount walk can reach:
    // try a ring of walkable cells, trySit from each, keep the first that seats, then stand up and go back.
    const cands = await page.evaluate((g) => {
        const c = eval(g), pm = window.pathfindingManager, bc = c.body.center, out = [];
        for (const d of [104, 120, 140]) for (const a of [0, 180, 30, 330, 150, 210, 90, 270]) {
            const cell = pm.findNearestWalkableStartCell?.(bc.x + Math.cos(a * Math.PI / 180) * d, bc.y + Math.sin(a * Math.PI / 180) * d);
            if (!cell) continue;
            const dist = Math.hypot(cell.x - bc.x, cell.y - bc.y);
            if (dist >= 96 && !out.some(o => Math.hypot(o.x - cell.x, o.y - cell.y) < 8)) out.push({ x: cell.x, y: cell.y, dist });
        }
        return out;
    }, get);
    // First candidate that is walkable and 96 px+ away (cands are tried east first); no trial sits, which
    // would roll the chairs about and spoil the run.
    const place = cands[0] || null;
    if (place) await page.evaluate(([g, cell]) => { const p = window.player; p.body.reset(p.x + cell.x - p.body.center.x, p.y + cell.y - p.body.center.y); }, [get, place]);
    log.approach_place = place;
    if (!place) throw new Error('no start cell 3+ tiles away');
    await sleep(800);
    await camFollow(3);
    await sleep(500);
    // In-page 100 ms sampler for the log
    await page.evaluate((g) => {
        window.__samples = []; const t0 = performance.now(); const c = eval(g);
        window.__samp = setInterval(() => {
            const p = window.player, a = p.anims;
            window.__samples.push({ t: Math.round(performance.now() - t0), key: a.currentAnim?.key || null, frame: a.currentFrame ? a.currentFrame.index : null, playing: a.isPlaying, x: +p.x.toFixed(1), y: +p.y.toFixed(1),
                dist: +Math.hypot(p.body.center.x - c.body.center.x, p.body.center.y - c.body.center.y).toFixed(1), mounting: window.seating.isMounting(), drives: window.seating.drivesPlayer(), seated: window.seating.isSeated(), vx: +p.body.velocity.x.toFixed(1), vy: +p.body.velocity.y.toFixed(1) });
        }, 100);
    }, get);
    const shots = [];
    const mark = async (n, phaseName) => { const f = await shot(`${tag}_${phaseName}_${String(n).padStart(2, '0')}`); const s = await page.evaluate(() => window.__samples[window.__samples.length - 1]); shots.push({ f, s, phaseName }); };
    await page.evaluate(g => window.seating.trySit(eval(g)), get);
    let n = 0;
    for (let i = 0; i < 80; i++) {
        const st = await page.evaluate(() => ({ m: window.seating.isMounting(), s: window.seating.isSeated() && !window.seating.isMounting() }));
        if (st.s) break;
        await mark(n++, 'sit');
    }
    await sleep(1500);
    await shot(`${tag}_seated`);
    await page.evaluate(() => window.seating.standUp());
    n = 0;
    for (let i = 0; i < 40; i++) {
        const dv = await page.evaluate(() => window.seating.drivesPlayer());
        if (!dv && i > 0) break;
        await mark(n++, 'off');
    }
    await sleep(800);
    await page.evaluate(() => clearInterval(window.__samp));
    log.samples = await page.evaluate(() => window.__samples);
    log.shots = shots;
}

if (phase === 'npc') {
    await walkTo('open_plan');
    await sleep(1500);
    const ids = await page.evaluate(() => window.npcNeedsSystem.states ? [...window.npcNeedsSystem.states.keys()] : []);
    log.ids = ids;
    await page.evaluate((ids) => {
        window.__ns = []; const t0 = performance.now(); let last = {};
        window.__samp = setInterval(() => {
            for (const id of ids) {
                const b = window.npcBehaviorManager?.getBehavior(id); const sp = b?.sprite; if (!sp) continue;
                const a = sp.anims; const pos = { x: sp.x, y: sp.y };
                const moved = last[id] ? Math.hypot(pos.x - last[id].x, pos.y - last[id].y) : 0; last[id] = pos;
                window.__ns.push({ id, t: Math.round(performance.now() - t0), key: a.currentAnim?.key || null, frame: a.currentFrame ? a.currentFrame.index : null, moved: +moved.toFixed(2), seated: !!(b.seated || b.isSeated || sp.isSeated), room: b.roomId || null });
            }
        }, 100);
    }, ids);
    const secs = +(process.env.NPC_SECS || 120);
    for (let i = 0; i < secs; i++) { await sleep(1000); }
    await page.evaluate(() => clearInterval(window.__samp));
    log.ns = await page.evaluate(() => window.__ns);
    log.needsLog = await page.evaluate(() => window.npcNeedsSystem.getLog().slice(-80));
}

log.errs = errs; log.phase = phase;
fs.writeFileSync(`${out}/${process.env.LOGNAME_OVERRIDE || (phase + '_' + (rest[4] || rest[3] || 'x'))}.json`, JSON.stringify(log, null, 1));
console.log(JSON.stringify({ phase, errs, keys: Object.keys(log) }));
await browser.close();
