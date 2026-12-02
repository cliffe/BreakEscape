// Water cooler glass live proof (lab_physical_pentest, staff kitchen P2), headless only.
// The water cooler gives "Glass of water" (dispensed_water, sprite water_glass1) since 2 Dec 2026
// (lib/break_escape/dispensers.rb DISPENSED_ITEMS). Based on fridge-drop-live-proof.mjs.
//   node tools/playtest/water-glass-proof.mjs <gameId> [port] [outDir]
// The cooler is Tiled decor in P2 with decor id P2_water_cooler1_61 (found by probing the room).
// The room is entered with the test shortcut (load the room, place the player on a walkable cell),
// not a solve. The dispense goes through the real pointer path (__test.interact).
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
const require = createRequire('/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/p-9-2-h/node_modules/');
const { chromium } = require('playwright-core');
const EXEC = '/home/cliffe/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell';
const [gid, port = '3421', outDir = path.resolve('tmp/handover/lpp-dispensers')] = process.argv.slice(2);
const COOLER_ID = 'P2_water_cooler1_61';
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({ headless: true, executablePath: EXEC });
const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
const errs = [];
page.on('pageerror', e => errs.push(String(e).slice(0, 300)));
page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 300)); });
await page.addInitScript(() => { try { localStorage.setItem('tutorial_declined', 'true'); } catch (e) {} });
await page.goto(`http://127.0.0.1:${port}/break_escape/games/${gid}?skip_resume=1`, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForFunction(() => window.gameScenario && window.rooms && window.__test && window.player?.body && window.dispensers && window.inventory, null, { timeout: 90000 });
await page.waitForTimeout(2000);
await page.keyboard.press('Escape');

const closed = [];
async function closeMinigames() {
    for (let i = 0; i < 30; i++) {
        const mg = await page.evaluate(() => window.__test.getState().activeMinigame?.id || null);
        if (!mg) return;
        closed.push(mg);
        if (mg === 'person-chat' || mg === 'title-screen') await page.keyboard.press('Space');
        await page.evaluate(() => { try { window.__test.minigame.close(); } catch (e) {} });
        await page.waitForTimeout(500);
    }
}
await closeMinigames();
await page.evaluate(() => window.__test.throttleFps(20));
await page.evaluate(() => {
    window.__sounds = []; window.__toasts = [];
    const sm = window.soundManager, play = sm.play.bind(sm);
    sm.play = (n, ...r) => { window.__sounds.push(n); return play(n, ...r); };
    const ga = window.gameAlert;
    window.gameAlert = (m, ...r) => { window.__toasts.push(String(m)); return ga?.(m, ...r); };
});

const log = { gid, port: Number(port), checks: [], closed };
const check = (name, pass, detail = {}, shot = null) => {
    log.checks.push({ name, pass: !!pass, shot, ...detail });
    console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail).slice(0, 400));
};
const shot = async (name) => { const p = path.join(outDir, name); await page.screenshot({ path: p }); return p; };
const inv = () => page.evaluate(() => (window.inventory?.items || []).map(i => i.scenarioData?.id + ':' + i.scenarioData?.type));
const clearLogs = () => page.evaluate(() => { window.__sounds.length = 0; window.__toasts.length = 0; });
const logs = () => page.evaluate(() => ({ sounds: [...window.__sounds], toasts: [...window.__toasts] }));
const interact = (id) => page.evaluate(i => window.__test.interact(i).catch(e => ({ ok: false, err: String(e) })), id);
const menu = () => page.evaluate(() => [...document.querySelectorAll('#be-interaction-menu .be-im-item')].map(e => e.textContent.trim()));
const pick = (label) => page.evaluate(l => window.__test.chooseInteractionMenu(l).catch(e => ({ ok: false, err: String(e) })), label);

// 1. enter P2 (test shortcut, as in fridge-drop-live-proof.mjs)
const entered = await page.evaluate(async () => {
    if (!window.rooms.P2) await window.loadRoom('P2');
    const rp = window.roomPositions?.P2 || window.rooms.P2?.position || { x: 0, y: 0 };
    const map = window.rooms.P2?.map;
    const w = map?.widthInPixels || 320, h = map?.heightInPixels || 288;
    const cell = window.pathfindingManager?.findNearestWalkableStartCell?.(rp.x + w / 2, rp.y + h * 0.7);
    const p = window.player;
    p.body.reset(p.x + cell.x - p.body.center.x, p.y + cell.y - p.body.center.y);
    return true;
}).catch(e => String(e));
await page.waitForTimeout(1500);
await closeMinigames();
const room = await page.evaluate(() => window.currentPlayerRoom || window.player?.currentRoom || null);
check('entered P2 (staff kitchen)', room === 'P2', { entered, room });

// 2. the cooler is a dispenser on the client and the item is not in the tray yet
const cooler = await page.evaluate(id => { const s = window.rooms.P2?.objects?.[id]; return s ? { found: true, interactable: s.interactable, dispenser: !!s._dispenser, name: s.name } : { found: false }; }, COOLER_ID);
check('cooler decor sprite is present and a dispenser', cooler.found && cooler.dispenser, { cooler });
const before = await inv();
check('tray has no glass before using the cooler', !before.some(i => /^dispensed_water/.test(i)), { before });

// 3. use the cooler through the pointer path
await clearLogs();
const res = await interact(COOLER_ID);
await page.waitForTimeout(1200);
let m = await menu();
if (m.length) { await page.keyboard.press('Escape'); await page.waitForTimeout(300); }
const l1 = await logs(), afterUse = await inv();
const glass = afterUse.find(i => /^dispensed_water/.test(i));
check('cooler gives dispensed_water into the inventory with a toast', !!glass && l1.toasts.some(t => /glass|water/i.test(t)), { res: { ok: res.ok, reason: res.reason, picked: res.picked }, afterUse, toasts: l1.toasts, menu: m });

// 4. sprite key and texture state for the glass in the tray
const spriteInfo = await page.evaluate(() => {
    const it = (window.inventory?.items || []).find(i => i.scenarioData?.id === 'dispensed_water');
    if (!it) return null;
    const tex = (o) => o?.texture?.key ?? null;
    const game = window.game || window.phaserGame || null;
    const textures = game?.textures || window.textureManager || window.scene?.textures || null;
    let texLoaded = null, dims = null;
    try {
        texLoaded = textures ? textures.exists('water_glass1') : null;
        if (texLoaded) { const src = textures.get('water_glass1').getSourceImage(); dims = { w: src.width, h: src.height }; }
    } catch (e) { texLoaded = 'err: ' + e; }
    return {
        scenarioSprite: it.scenarioData?.sprite ?? null,
        scenarioType: it.scenarioData?.type ?? null,
        itemTextureKey: tex(it.sprite) || tex(it.image) || tex(it.icon) || tex(it),
        itemSpriteKeys: Object.keys(it).filter(k => /sprite|image|icon|display/i.test(k)),
        textureExists: texLoaded,
        textureDims: dims,
        missingTexture: textures ? textures.exists('__MISSING') : null
    };
});
// The tray item carries the sprite name on scenarioData.sprite; the Phaser texture must exist under
// that key with the 8x11 source size. The tray's own image key is not exposed on the item, so the
// key is read from the item's data and the texture from the Phaser texture manager (not __MISSING).
check('glass sprite key is water_glass1 (scenarioData.sprite)', spriteInfo && spriteInfo.scenarioSprite === 'water_glass1', { spriteInfo });
check('water_glass1 texture is loaded (exists, 8x11 source, not the __MISSING fallback)', spriteInfo && spriteInfo.textureExists === true && spriteInfo.textureDims?.w === 8 && spriteInfo.textureDims?.h === 11, { textureExists: spriteInfo?.textureExists, textureDims: spriteInfo?.textureDims, itemTextureKey: spriteInfo?.itemTextureKey });

// 5. screenshot of the inventory with the glass visible
const shotPath = await shot('waterglass_proof.png');
check('screenshot of the inventory with the glass taken', fs.existsSync(shotPath), { shot: shotPath }, shotPath);

// 6. drink it: the item is consumed
await clearLogs();
const beforeDrink = await inv();
await page.evaluate(() => { const it = window.inventory.items.find(i => i.scenarioData?.id === 'dispensed_water'); return it ? window.__test.interactInventory(it.scenarioData.id) : null; });
await page.waitForTimeout(700);
const dm = await menu();
const drinkLabel = dm.find(x => /drink/i.test(x)) || dm.find(x => /^(\d+\.\s*)?(Use|Take|Eat)/i.test(x)) || dm[0];
if (drinkLabel) { await pick(drinkLabel); await page.waitForTimeout(900); }
const l2 = await logs(), afterDrink = await inv();
const consumed = beforeDrink.some(i => /^dispensed_water/.test(i)) && !afterDrink.some(i => /^dispensed_water/.test(i));
check('drinking the glass consumes it (item gone from the tray)', consumed, { beforeDrink, afterDrink, menu: dm, drinkLabel, sounds: l2.sounds, toasts: l2.toasts });

// 7. page errors
check('page errors 0', errs.length === 0, { errs });

const summary = { gid, pass: log.checks.filter(c => c.pass).length, fail: log.checks.filter(c => !c.pass).length, pageErrors: errs, checks: log.checks };
fs.writeFileSync(path.join(outDir, 'waterglass_proof.json'), JSON.stringify(summary, null, 1) + '\n');
await browser.close();
process.exit(log.checks.every(c => c.pass) ? 0 : 1);
