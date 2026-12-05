// Live proof: the player's seat mount and step off use a windowed stall check, so a slow approach
// at throttleFps(20) is not treated as stuck. Sits and steps off three times each.
//   [THROTTLE=20] [BLOCKED=1] node tools/playtest/player-seat-stuck-proof.mjs <gameId> <port> [outDir]
// THROTTLE=<fps> calls window.__test.throttleFps (unset or 0: unthrottled). BLOCKED=1 pins the player's feet in
// the page (a body pushing against a wall) and expects the "Can't reach that seat"
// alert promptly instead of a sit. SITS=<n> sits and step offs (default 3). The real loop rate is the game's own
// 'step' event count (throttle.after, and measuredFps here); loop.frame and loop.actualFps count RAF ticks, skipped or not.
// Drive only a game id new-game.rb printed in this run. Headless; BE_SPRITE pins the avatar at game creation.
import { createRequire } from 'node:module';
import fs from 'node:fs';
const REPO_ROOT = new URL('../../', import.meta.url).pathname;
const require = createRequire(`${REPO_ROOT}node_modules/`);
const { chromium } = require('playwright-core');
const EXEC = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE
    || `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell`;
const [gid, port = '3617', outDir = `${REPO_ROOT}tmp/handover/ac0/reviews/seat-stuck-proof`] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ headless: true, executablePath: EXEC });
const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
const errs = []; page.on('pageerror', e => errs.push(String(e).slice(0, 300)));
const t = ms => page.waitForTimeout(ms);
let code = 0;
try {
    await page.addInitScript(() => { try { localStorage.setItem('tutorial_declined', 'true'); } catch (e) {} });
    await page.goto(`http://127.0.0.1:${port}/break_escape/games/${gid}?skip_resume=1`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.gameScenario && window.__test && window.player && window.player.body && window.seating, null, { timeout: 90000 });
    await t(2500);
    // close the Mission Brief with a real click on its X (the engine's own close path)
    for (let i = 0; i < 6; i++) {
        // the title screen first (Space continues), then the brief
        const title = await page.evaluate(() => !!(window.MinigameFramework?.currentMinigame?.constructor?.name || '').match(/Title/i));
        if (title) { await page.keyboard.press('Space'); await t(1200); continue; }
        const busy = await page.evaluate(() => { const st = window.__test.getState(); return !!(st.activeMinigame || st.blockingUi || window.MinigameFramework?.currentMinigame); });
        if (!busy) break;
        await page.mouse.click(801, 39); await t(700);   // the brief's X at this viewport
    }
    const THROTTLE = Number(process.env.THROTTLE || 0);
    let thr = null;
    if (THROTTLE > 0) thr = await page.evaluate((n) => window.__test.throttleFps(n), THROTTLE);
    const fps = await page.evaluate(async () => {
        const g = window.game.sys.game, l = g.loop; let steps = 0; const onStep = () => { steps++; };
        g.events.on('step', onStep); const t0 = performance.now();
        await new Promise(r => setTimeout(r, 3000));
        g.events.off('step', onStep);
        return { measuredFps: Math.round(steps / ((performance.now() - t0) / 1000) * 10) / 10, actualFps: Math.round(l.actualFps), physicsFps: window.game.physics.world.fps, targetFps: l.targetFps, delta: Math.round(l.delta * 10) / 10 };
    });
    console.log('throttle', JSON.stringify(thr), 'fps', JSON.stringify(fps));
    const shot = async name => page.screenshot({ path: `${outDir}/${name}.png` });
    const alerts = [];
    await page.exposeFunction('__rec', m => { if (/reach that seat/i.test(m)) alerts.push(m); });   // objective toasts are not seat alerts
    await page.evaluate(() => { const ga = window.gameAlert; window.gameAlert = (m, ...r) => { window.__rec(String(m)); return ga?.(m, ...r); }; });
    const seats = await page.evaluate(() => {
        const room = window.rooms?.[window.currentPlayerRoom];
        return Object.values(room?.objects || {}).filter(o => window.seating.isSeat(o)).map(o => ({ id: o.objectId || o.scenarioData?.id, x: Math.round(o.x), y: Math.round(o.y), kind: window.seating.seatSpec?.(o)?.kind, by: String(o.seatedBy?.npcId || o.seatedBy || '') }));
    });
    console.log('seats', JSON.stringify(seats), 'player', JSON.stringify(await page.evaluate(() => [window.player.x, window.player.y, window.currentPlayerRoom])));
    if (process.env.LIST_ONLY) { await browser.close(); process.exit(0); }
    const want = process.env.SEAT_ID || seats[0]?.id;
    const rows = [];
    const SITS = Number(process.env.SITS || 3);
    for (let n = 1; n <= SITS; n++) {
        const row = { n };
        // stand a little away from the seat, on its open side, then sit
        const pos = await page.evaluate((id) => {
            const c = Object.values(window.rooms[window.currentPlayerRoom].objects).find(o => (o.objectId || o.scenarioData?.id) === id);
            return { x: c.x, y: c.y, w: c.displayWidth, h: c.displayHeight };
        }, want);
        row.away = await page.evaluate(([x, y]) => window.__test.moveTo(x, y, { timeoutMs: 15000 }), [pos.x, pos.y + pos.h / 2 + 30]);
        await t(400);
        if (process.env.BLOCKED) {
            // pin the player's feet where they stand, every frame after physics: what a body pushing against a wall
            // looks like to the mount check (velocity is set, nothing moves). A physics wall is not enough: the seat
            // walk turns the player's colliders off.
            row.wall = await page.evaluate(() => {
                const sc = window.game, p = window.player, x = p.x, y = p.y;
                window.__proofPin = () => { p.body.reset(x, y); };
                sc.events.on('postupdate', window.__proofPin);
                return { x: Math.round(x), y: Math.round(y) };
            });
        }
        row.before = await page.evaluate(() => [Math.round(window.player.x), Math.round(window.player.y)]);
        const a0 = alerts.length;
        const sit = await page.evaluate(async (id) => {
            const c = Object.values(window.rooms[window.currentPlayerRoom].objects).find(o => (o.objectId || o.scenarioData?.id) === id);
            const keys = new Set(); let frames = 0;
            const ok = window.seating.trySit(c);
            const t0 = performance.now();
            while (window.seating.isMounting() && performance.now() - t0 < 12000) {
                await new Promise(r => setTimeout(r, 50)); frames++;
                keys.add(window.player.anims?.currentAnim?.key || 'none');
            }
            const dbg = { chair: [Math.round(c.x), Math.round(c.y)], by: String(c.seatedBy?.npcId || c.seatedBy || ''), after: window.seating.isSeated(), mount0: window.seating.isMounting() };
            return { dbg, ok, seated: window.seating.isSeated(), mounting: window.seating.isMounting(), ms: Math.round(performance.now() - t0), anims: [...keys] };
        }, want);
        row.sit = sit; row.sitAlerts = alerts.slice(a0);
        await t(500); await shot(`sit-${n}`);
        if (process.env.BLOCKED) { await page.evaluate(() => { window.game.events.off('postupdate', window.__proofPin); window.__proofPin = null; }); rows.push(row); continue; }
        const st0 = await page.evaluate(() => [Math.round(window.player.x), Math.round(window.player.y)]);
        const step = await page.evaluate(async () => {
            window.seating.standUp();
            const keys = new Set(); const t0 = performance.now();
            while (window.seating.drivesPlayer() && performance.now() - t0 < 8000) { await new Promise(r => setTimeout(r, 50)); keys.add(window.player.anims?.currentAnim?.key || 'none'); }
            return { seated: window.seating.isSeated(), driving: window.seating.drivesPlayer(), ms: Math.round(performance.now() - t0), anims: [...keys], at: [Math.round(window.player.x), Math.round(window.player.y)], visible: window.player.visible };
        });
        row.seatedAt = st0; row.step = step;
        await t(400); await shot(`step-${n}`);
        rows.push(row);
    }
    fs.writeFileSync(`${outDir}/result.json`, JSON.stringify({ gid, port, throttle: thr, blocked: !!process.env.BLOCKED, fps, seat: want, rows, alerts, errs }, null, 2));
    console.log(JSON.stringify({ rows, alerts, errs }, null, 1));
    const bad = process.env.BLOCKED
        ? rows.filter(r => r.sit.seated || r.sit.mounting || r.sitAlerts.length !== 1 || r.sit.ms > 1500).length + errs.length
        : rows.filter(r => !r.sit.seated || r.sit.mounting || r.step.seated || r.step.driving).length + alerts.length + errs.length;
    const summary = { sits: rows.length, falseAlerts: process.env.BLOCKED ? null : alerts.length,
        blockedAlerts: process.env.BLOCKED ? rows.filter(r => r.sitAlerts.length === 1).length : null,
        seated: rows.filter(r => r.sit.seated).length, stepsOff: rows.filter(r => r.step && !r.step.seated && !r.step.driving).length,
        firstSampleIdle: rows.filter(r => /^idle/.test(r.sit.anims[0] || '')).length,
        firstSampleAnims: rows.map(r => r.sit.anims[0] || 'none'), rateStepsPerSecond: thr?.after ?? fps.measuredFps, errs: errs.length };
    fs.writeFileSync(`${outDir}/summary.json`, JSON.stringify(summary, null, 2));
    console.log('SUMMARY', JSON.stringify(summary));
    code = bad ? 1 : 0;
} catch (e) { console.error('PROOF ERROR', e); code = 2; }
await browser.close();
process.exit(code);
