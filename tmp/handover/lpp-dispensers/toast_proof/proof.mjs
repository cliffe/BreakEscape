// Live proof for fix/lpp-toast-timing: pickup toasts on time, "Card copied" over Len's chat.
//   node proof.mjs <gameId> [port] [outDir]
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire('/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/p-9-2-h/node_modules/');
const { chromium } = require('playwright-core');
const EXEC = '/home/cliffe/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell';
const [gid, port = '3070', outDir = 'tmp/handover/lpp-dispensers/toast_proof'] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ headless: true, executablePath: EXEC });
try {
const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
const errs = [];
page.on('pageerror', e => errs.push(String(e).slice(0, 300)));
await page.addInitScript(() => { try { localStorage.setItem('tutorial_declined', 'true'); } catch (e) {} });
await page.goto(`http://127.0.0.1:${port}/break_escape/games/${gid}?skip_resume=1`, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForFunction(() => window.gameScenario && window.rooms && window.__test && window.player?.body, null, { timeout: 90000 });
await page.waitForTimeout(2000);
const mgId = () => page.evaluate(() => window.__test.getState().activeMinigame?.id || null);
async function closeMinigames() {
    for (let i = 0; i < 30; i++) {
        const mg = await mgId(); if (!mg) return;
        if (mg === 'person-chat' || mg === 'title-screen') await page.keyboard.press('Space');
        await page.evaluate(() => { try { window.__test.minigame.close(); } catch (e) {} });
        await page.waitForTimeout(500);
    }
}
await page.keyboard.press('Escape'); await closeMinigames();
await page.evaluate(() => window.__test.throttleFps(20));
await page.waitForTimeout(3000); await closeMinigames();
const shot = (n) => page.screenshot({ path: `${outDir}/${n}.png` });
const log = [];
const check = (name, pass, d = {}) => { log.push({ name, pass: !!pass, ...d }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(d).slice(0, 500)); };
// record every toast with the time it was rendered
await page.evaluate(() => {
    window.__toastLog = [];
    const seen = new Set();
    const tick = () => { document.querySelectorAll('.notification').forEach(el => { if (!seen.has(el)) { seen.add(el); window.__toastLog.push({ t: Date.now(), text: el.innerText.replace(/\s+/g, ' ').slice(0, 90) }); } }); };
    setInterval(tick, 50);
});
const toasts = () => page.evaluate(() => [...document.querySelectorAll('.notification')].map(e => e.innerText.replace(/\s+/g, ' ').slice(0, 90)));
const interact = (id) => page.evaluate(i => window.__test.interact(i).catch(e => ({ ok: false, err: String(e) })), id);
const firstSeen = (re, since) => page.evaluate(([s, since]) => { const m = window.__toastLog.find(x => new RegExp(s, 'i').test(x.text) && x.t >= since); return m ? m.t : null; }, [re, since]);
const probe = process.env.PROBE;
console.log('start room', await page.evaluate(() => window.__test.getState().currentRoom || null));
// 1. kit pickups: time from the click to the pickup toast, with the briefing's task toasts up
const leaveIt = () => page.evaluate(() => { const b = [...document.querySelectorAll('.game-confirm-dialog button')].find(x => /Leave it off/.test(x.innerText)); if (b) { b.click(); return true; } return false; });
const pk = {};
for (const [id, re] of [['kit_hivis', 'vest|hi-vis'], ['kit_qr', 'QR'], ['kit_cloner', 'cloner']]) {
    const t0 = Date.now();
    const r = await interact(id);
    await page.waitForTimeout(300);
    const dismissed = await leaveIt();
    let seenAt = null;
    for (let i = 0; i < 40 && !seenAt; i++) { await page.waitForTimeout(150); seenAt = await firstSeen('(picked up|added|you now have|took|taken)[^]*(' + re + ')|(' + re + ')[^]*(picked up|added|inventory)', t0); }
    pk[id] = { click: r.ok, dialog: dismissed, ms: seenAt ? seenAt - t0 : null };
    console.log(id, JSON.stringify(pk[id]), 'on screen', JSON.stringify(await toasts()));
    await shot(`1-pickup-${id}`);
    await page.waitForTimeout(600);
}
check('kit pickup toasts appear within 1.5 s of the click (hi-vis includes the dialog answer)', Object.values(pk).every(p => p.ms != null && p.ms < 1500), pk);
console.log('toast log', JSON.stringify(await page.evaluate(() => window.__toastLog.map(x => x.text))));
// 2. Len: clone his badge from the chat, "Card copied" must show over the reopened chat
const tl = Date.now();
for (const rm of ["reception", "hall", "open_plan"]) { const e = await page.evaluate(x => window.__test.enterRoom(x).catch(e => ({ err: String(e) })), rm); console.log("enterRoom", rm, JSON.stringify(e).slice(0, 120)); await page.waitForTimeout(1500); await closeMinigames(); }
const lr = await interact("len");
await page.waitForTimeout(2500);
console.log('len', JSON.stringify(lr).slice(0, 200), 'mg', await mgId());
await shot('2-len-chat-open');
const click = (t) => page.evaluate(x => window.__test.minigame.clickText(x).catch(e => ({ ok: false, err: String(e) })), t);
for (let i = 0; i < 6; i++) { await page.waitForTimeout(1200); }
console.log('choose', JSON.stringify(await click('Chat with Len')));
let mg = null;
for (let i = 0; i < 60 && mg !== 'rfid'; i++) { await page.waitForTimeout(500); mg = await mgId(); if (i % 6 === 5) await page.keyboard.press('Space'); }
console.log('minigame now', mg);
await shot('3-rfid-open');
await page.waitForTimeout(2500);
console.log('rfid text', await page.evaluate(() => document.body.innerText.slice(-300).replace(/\n+/g, ' | ')));
const tsave = Date.now();
console.log('save', JSON.stringify(await click('Save')));
let copied = null;
for (let i = 0; i < 40 && !copied; i++) { await page.waitForTimeout(250); copied = await firstSeen('Card copied|copied', tsave); }
await page.waitForTimeout(500);
const after = await page.evaluate(() => ({ mg: window.__test.getState().activeMinigame?.id || null, ...(window.__test.getState().globals ? {} : {}), held: window.gameState.globalVariables.records_clone_held, toasts: [...document.querySelectorAll('.notification')].map(e => e.innerText.replace(/\s+/g, ' ').slice(0, 90)), chatText: document.body.innerText.slice(-500).replace(/\n+/g, ' | ') }));
console.log('after save', JSON.stringify(after).slice(0, 700), 'copied ms', copied ? copied - tsave : null);
await shot('4-card-copied-over-chat');
check('Card copied toast shows while Len\'s chat is open (ms after Save)', copied != null && after.mg === 'person-chat' && copied - tsave < 3500, { ms: copied ? copied - tsave : null, mg: after.mg });
check('records_clone_held set', after.held === true, { held: after.held });
check('chat-again option gone from the hub', !/Stand close and chat again/.test(after.chatText), {});
await page.waitForTimeout(1500); await shot('5-hub-no-loop');
check('no page errors', errs.length === 0, { errs });
fs.writeFileSync(`${outDir}/probe.json`, JSON.stringify({ log, errs }, null, 1));
} finally { await browser.close(); }
