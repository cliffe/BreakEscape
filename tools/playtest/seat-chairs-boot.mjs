// Shared boot for the seat-chairs live proof (see seat-chairs-live-proof.mjs).
import { createRequire } from 'node:module';
const require = createRequire('/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/p-9-2-h/node_modules/');
const { chromium } = require('playwright-core');
const EXEC = '/home/cliffe/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell';
export async function boot(gid, port) {
    const browser = await chromium.launch({ headless: true, executablePath: EXEC });
    const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
    const errs = []; page.on('pageerror', e => errs.push(String(e).slice(0, 300)));
    await page.addInitScript(() => { try { localStorage.setItem('tutorial_declined', 'true'); } catch (e) {} });
    await page.goto(`http://127.0.0.1:${port}/break_escape/games/${gid}?skip_resume=1`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.gameScenario && window.rooms && window.__test && window.player?.body && window.npcNeedsSystem, null, { timeout: 90000 });
    await page.waitForTimeout(2000);
    await page.keyboard.press('Escape');
    await page.evaluate(() => { try { window.__test.minigame.close(); } catch (e) {} try { window.__test.dismissBlockingUi?.(); } catch (e) {} });
    await page.waitForTimeout(3000);
    for (let i = 0; i < 4; i++) { await page.evaluate(() => { try { window.__test.minigame.close(); } catch (e) {} try { window.__test.dismissBlockingUi?.(); } catch (e) {} }); await page.waitForTimeout(600); }
    await page.evaluate(() => { const loop = window.game.sys.game.loop, raf = loop.raf; if (loop.actualFps < 10 && !raf.isSetTimeOut) { const cb = raf.callback; raf.stop(); raf.start(cb, true, 4); } loop.smoothStep = false; loop.minFps = 1; window.game.physics.world.setFPS(20); });
    await page.mouse.move(790, 300); await page.waitForTimeout(800);
    await page.addStyleTag({ content: '#hud-info-label{display:none !important}' });
    return { browser, page, errs };
}
// Load a room and put the player's body on the nearest walkable cell to (x,y) (test shortcut, not a solve).
export function gotoRoom(page, room, fx = 0.5, fy = 0.7) {
    return page.evaluate(async ([r, fx, fy]) => {
        if (!window.rooms[r]) await window.loadRoom(r);
        const rp = window.roomPositions?.[r] || window.rooms[r]?.position || { x: 0, y: 0 };
        const map = window.rooms[r]?.map;
        const w = map?.widthInPixels || 320, h = map?.heightInPixels || 288;
        const cell = window.pathfindingManager?.findNearestWalkableStartCell?.(rp.x + w * fx, rp.y + h * fy);
        if (!cell) return { ok: false };
        const p = window.player;
        p.body.reset(p.x + cell.x - p.body.center.x, p.y + cell.y - p.body.center.y);
        return { ok: true, cell, rp, w, h };
    }, [room, fx, fy]);
}
