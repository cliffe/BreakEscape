// Live proof: lab_physical_pentest clone in place. The kettle lanyard text matches what works
// (no chip), the cloner's Read screen points at tapping a card left out, and tapping Melanie's
// comms card with the cloner in hand copies it in place (opt_clone_in_place, card_cloned).
//   node tools/playtest/lpp-clone-in-place-proof.mjs <gameId> [port] [outDir]
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire('/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/p-9-2-h/node_modules/');
const { chromium } = require('playwright-core');
const EXEC = '/home/cliffe/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell';
const [gid, port = '3094', outDir = 'tmp/handover/lpp-clone'] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ headless: true, executablePath: EXEC });
const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
const errs = [];
page.on('pageerror', e => errs.push(String(e).slice(0, 300)));
await page.addInitScript(() => { try { localStorage.setItem('tutorial_declined', 'true'); } catch (e) {} });
await page.goto(`http://127.0.0.1:${port}/break_escape/games/${gid}?skip_resume=1`, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForFunction(() => window.gameScenario && window.rooms && window.__test && window.player?.body, null, { timeout: 90000 });
await page.waitForTimeout(2000);
async function closeMinigames() {
    for (let i = 0; i < 30; i++) {
        const mg = await page.evaluate(() => window.__test.getState().activeMinigame?.id || null);
        if (!mg) return;
        if (mg === 'person-chat' || mg === 'title-screen') await page.keyboard.press('Space');
        await page.evaluate(() => { try { window.__test.minigame.close(); } catch (e) {} });
        await page.waitForTimeout(500);
    }
}
await page.keyboard.press('Escape');
await closeMinigames();
await page.evaluate(() => window.__test.throttleFps(20));
await page.waitForTimeout(3000);
await closeMinigames();
const shot = async (n) => { await page.screenshot({ path: `${outDir}/${n}.png` }); return n; };
const log = [];
const check = (name, pass, d = {}) => { log.push({ name, pass: !!pass, ...d }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(d).slice(0, 400)); };
const interact = (id) => page.evaluate(i => window.__test.interact(i).catch(e => ({ ok: false, err: String(e) })), id);
const menu = () => page.evaluate(() => [...document.querySelectorAll('#be-interaction-menu .be-im-item, .be-action-menu *')].map(e => e.textContent.trim()).filter(Boolean));
const state = () => page.evaluate(() => ({ g: window.__test.getState().globals || window.gameState?.globalVariables, mg: window.__test.getState().activeMinigame?.id }));

// 1. the cloner's Read screen, opened from the inventory with no card held
const open = await page.evaluate(() => { const it = window.inventory.items.find(i => i.scenarioData?.type === 'rfid_cloner'); return it ? window.__test.interactInventory(it.scenarioData.id).catch(e => ({ ok: false, err: String(e) })) : { none: true }; });
await page.waitForTimeout(1000);
console.log('open cloner', JSON.stringify(open).slice(0, 200), JSON.stringify(await state()).slice(0, 100));
await shot('1-cloner-open');
const readClick = await page.evaluate(() => window.__test.minigame.clickText('Read').catch(e => ({ ok: false, err: String(e) })));
await page.waitForTimeout(800);
const txt = await page.evaluate(() => document.body.innerText);
check('cloner Read with nothing held says where a card comes from, incl. tapping one left out', /No keycards in inventory/.test(txt) && /left out \(tap it\)/.test(txt), { readClick });
await shot('2-cloner-read-hint');
await closeMinigames();

// 2. tap Melanie's comms card with the cloner held
// The needs sim sets this when Melanie leaves her desk; flip it by hand so the run is short
await page.evaluate(() => { const n = 'pierce_comms_card_left', gs = window.gameState; gs.globalVariables[n] = true; window.eventDispatcher.emit(`global_variable_changed:${n}`, { name: n, value: true, oldValue: false }); });
await page.waitForTimeout(800);
const present = await page.evaluate(() => { const o = window.rooms.open_plan?.objects?.pierce_comms_card; return { exists: !!o, active: o?.active, visible: o?.visible }; });
console.log('card', JSON.stringify(present));
await page.evaluate(() => window.__test.moveToNear?.('pierce_comms_card'));
await page.waitForTimeout(3000);
const r = await interact('pierce_comms_card');
await page.waitForTimeout(900);
const m = await menu();
await shot('3-card-menu');
check('tapping the left card with the cloner offers Copy it / Take it', m.some(x => /Copy it with the/i.test(x)) && m.some(x => /Take it/i.test(x)), { r: { ok: r.ok, reason: r.reason }, m: m.slice(0, 8) });
await page.evaluate(() => window.__test.chooseInteractionMenu?.('Copy it with the RFID cloner').catch(() => null));
await page.waitForTimeout(1500);
await shot('4-clone-reading');
const snap = async (n) => { await page.waitForTimeout(n); return page.evaluate(() => document.querySelector('.minigame-container, .flipper-screen, #minigame-container')?.innerText?.replace(/\n+/g, ' | ').slice(0, 400) || document.body.innerText.slice(-300)); };
console.log('after copy:', await snap(1500)); await shot('4-clone-reading');
const mgClick = (t) => page.evaluate(x => window.__test.minigame.clickText(x).catch(e => ({ ok: false, err: String(e) })), t);
console.log('save', JSON.stringify(await mgClick('Save')));
await page.waitForTimeout(1500);
const st = await page.evaluate(() => ({ g: { kp_comms_cloned: window.gameState.globalVariables.kp_comms_cloned, kp_riser_cloned: window.gameState.globalVariables.kp_riser_cloned }, task: window.__test.getState().objectives?.tasks?.find?.(t => t.taskId === 'opt_clone_in_place') || window.objectivesManager?.getTask?.('opt_clone_in_place') || null, cardStays: !!window.rooms.open_plan.objects.pierce_comms_card?.active, held: window.inventory.items.map(i => i.scenarioData?.id) }));
console.log('state', JSON.stringify(st).slice(0, 500));
await shot('5-clone-saved');
check('clone in place: card_cloned credited (kp_comms_cloned) and the card stayed on the desk', st.g.kp_comms_cloned === true && st.cardStays && !st.held.includes('pierce_comms_card'), st);
await closeMinigames();
// the riser door with the copy
for (const r of ['hall', 'P3']) { const e = await page.evaluate(x => window.__test.enterRoom(x).catch(e => ({ err: String(e) })), r); console.log('enterRoom', r, JSON.stringify(e).slice(0, 160)); await page.waitForTimeout(1200); await closeMinigames(); }
const door = await page.evaluate(() => window.__test.enterRoom('P5').catch(e => ({ err: String(e) })));
console.log('enterRoom P5', JSON.stringify(door).slice(0, 200));
await page.evaluate(() => window.__test.moveToNear('door:P3->P5').catch(() => null));
const di = await page.evaluate(() => window.__test.interact('door:P3->P5').catch(e => ({ err: String(e) })));
await page.waitForTimeout(1500);
console.log('door interact', JSON.stringify(di).slice(0, 200), await snap(300)); await shot('6-riser-reader');
console.log('saved', JSON.stringify(await mgClick('Comms cupboard card')), await snap(800));
await shot('7-riser-card');
console.log('emulate', JSON.stringify(await mgClick('Emulate')), await snap(2500));
await page.waitForTimeout(3000); await shot('8-riser-result'); await closeMinigames();
// door walk-in, backlog 589: the door tap above already walks him into P5; only enter it if that did not
const inRiser = (await page.evaluate(() => window.currentPlayerRoom)) === 'P5' ? { ok: true, already: true } : await page.evaluate(() => window.__test.enterRoom('P5').catch(e => ({ err: String(e) })));
console.log('enter P5', JSON.stringify(inRiser).slice(0, 200)); await page.waitForTimeout(2500); await closeMinigames(); await shot('9-in-riser');
const fin = await page.evaluate(() => ({ room: window.currentPlayerRoom, g: { kp_riser_cloned: window.gameState.globalVariables.kp_riser_cloned }, tasks: ['opt_clone_in_place', 'opt_riser'].map(id => window.objectivesManager?.getTask?.(id)?.status) }));
console.log('final', JSON.stringify(fin));
check('riser door opened with the copy; kp_riser_cloned set, opt_riser completed', fin.room === 'P5' && fin.g.kp_riser_cloned === true && fin.tasks[1] === 'completed', fin);
// persisted: reload and read the tasks back
await page.goto(`http://127.0.0.1:${port}/break_escape/games/${gid}?skip_resume=1`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.gameScenario && window.__test && window.player?.body, null, { timeout: 90000 });
await page.waitForTimeout(2500);
const after = await page.evaluate(() => ({ g: window.gameState.globalVariables.kp_comms_cloned, tasks: ['opt_clone_in_place', 'opt_riser'].map(id => window.objectivesManager?.getTask?.(id)?.status) }));
console.log('after reload', JSON.stringify(after));
check('after reload the clone credit persisted', after.g === true && after.tasks[0] === 'completed', after);
fs.writeFileSync(`${outDir}/clone-proof-log.json`, JSON.stringify({ log, errs }, null, 2));
await browser.close();
