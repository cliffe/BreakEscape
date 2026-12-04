// Live proof of the terminal phone theme speaking its NPC's lines (feat/terminal-theme-voice).
//
//   MODE=voiced|503|layout node tools/playtest/terminal-voice-proof.mjs <gameId> <port> [outDir]
//
// Needs a game of test-phone-terminal (its `signal` contact is a terminal-theme phone). In memory
// only, the proof gives that contact the test-terminal-voice Ghost's voice and story (the real
// scenarios/test-terminal-voice/ghost.json), since the test scenario has no mission row here.
//   voiced : POST /tts is answered with a generated silent WAV (no TTS service, no audio spend).
//            Logs every /tts POST body, the contact's fx, the typeout pacing, and that `>` lines
//            make no request. Then Space mid-line: the clip stops.
//   503    : /tts answered 503. The lines type out, the thread closes, no page errors.
//   layout : the terminal shell at 1200x800, 800x600, 540x960 (9:16) and 360x640: rect inside the
//            viewport, no page overflow. Screenshots in outDir.
// Drive only a game id new-game.rb printed in this run. Headless only.
import { createRequire } from 'node:module';
import fs from 'node:fs';
const REPO_ROOT = new URL('../../', import.meta.url).pathname;
const require = createRequire(`${REPO_ROOT}node_modules/`);
const { chromium } = require('playwright-core');
const EXEC = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || process.env.CHROMIUM
    || `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell`;
const MODE = process.env.MODE || 'voiced';
const [gid, port, outDir = `${REPO_ROOT}tmp/terminal-voice-shots`] = process.argv.slice(2);
if (!gid || !port) { console.error('usage: MODE=voiced|503|layout terminal-voice-proof.mjs <gameId> <port> [outDir]'); process.exit(2); }
fs.mkdirSync(outDir, { recursive: true });
const ghostJson = fs.readFileSync(`${REPO_ROOT}scenarios/test-terminal-voice/ghost.json`, 'utf8');

function silentWav(ms) {   // 8 kHz mono 8-bit silence
    const n = Math.round(8 * ms), b = Buffer.alloc(44 + n, 128);
    b.write('RIFF', 0); b.writeUInt32LE(36 + n, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16);
    b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(8000, 24); b.writeUInt32LE(8000, 28);
    b.writeUInt16LE(1, 32); b.writeUInt16LE(8, 34); b.write('data', 36); b.writeUInt32LE(n, 40);
    return b;
}
const CLIP_MS = 2000;

const browser = await chromium.launch({ headless: true, executablePath: EXEC, args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
const out = { mode: MODE, gid, ttsPosts: [], consoleErrors: [], pageErrors: [], failedResponses: [] };
page.on('pageerror', e => out.pageErrors.push(String(e).slice(0, 300)));
page.on('console', m => { if (m.type() === 'error') out.consoleErrors.push(m.text().slice(0, 200)); });
page.on('response', r => { if (r.status() >= 400) out.failedResponses.push(`${r.status()} ${r.request().method()} ${new URL(r.url()).pathname}`); });
await page.route('**/break_escape/games/*/tts', async (route) => {
    const req = route.request();
    if (req.method() !== 'POST') return route.continue();
    out.ttsPosts.push({ at: Date.now(), body: JSON.parse(req.postData() || '{}') });
    if (MODE === 'voiced') return route.fulfill({ status: 200, contentType: 'audio/wav', body: silentWav(CLIP_MS) });
    return route.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"tts unavailable"}' });   // the TTS service down (the keyless server answers 400 for this contact, which has no voice in the game row)
});
// The live thread loads its story from the game's /ink?npc=signal; answer it with the Ghost story
await page.route('**/break_escape/games/*/ink?npc=signal*', route => route.fulfill({ status: 200, contentType: 'application/json', body: ghostJson }));
await page.addInitScript(() => { try { localStorage.setItem('tutorial_declined', 'true'); } catch (e) {} });
const t = ms => page.waitForTimeout(ms);
await page.goto(`http://127.0.0.1:${port}/break_escape/games/${gid}?skip_resume=1`, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForFunction(() => window.gameScenario && window.__test && window.player && window.player.body && window.MinigameFramework && window.npcManager, null, { timeout: 90000 });
await t(2500);
for (let i = 0; i < 6; i++) {
    const busy = await page.evaluate(() => !!(window.MinigameFramework?.currentMinigame || window.__test.getState().blockingUi));
    if (!busy) break;
    await page.evaluate(() => { try { window.MinigameFramework?.endMinigame?.(true); } catch (e) {} window.__test.dismissBlockingUi?.(); });
    await t(300);
}
await page.evaluate(() => { const loop = window.game.sys.game.loop, raf = loop.raf; if (loop.actualFps < 10 && !raf.isSetTimeOut) { const cb = raf.callback; raf.stop(); raf.start(cb, true, 4); } loop.smoothStep = false; loop.minFps = 1; window.game.physics.world.setFPS(20); });
// In memory only: signal becomes the test-terminal-voice Ghost
await page.evaluate((story) => {
    const npc = window.npcManager.getNPC('signal');
    npc.displayName = 'Ghost';
    npc.voice = { name: 'Iapetus', style: 'Unhurried.', language: 'en-GB', fx: 'voice-distortion' };
    npc.currentKnot = 'start';
    const json = JSON.parse(story);
    window.npcManager.storyCache.set(npc.storyPath, json);
    window.npcManager._knotPreloads?.delete?.(npc.storyPath);
    npc.storyJSON = json;
    window.npcManager.conversationHistory.set('signal', []);   // drop the opening preloaded from signal.json at game start
    if (npc.timedMessages) npc.timedMessages = [];
}, ghostJson);
const open = () => page.evaluate(() => window.MinigameFramework.startMinigame('phone-chat', null, {
    phoneId: 'terminal_phone', npcIds: ['signal'], title: 'Ghost Terminal', theme: 'terminal' }));
const panel = () => page.evaluate(() => {
    const bubbles = [...document.querySelectorAll('#messages-container .message-bubble .message-text')];
    return { texts: bubbles.map(e => e.textContent), choices: document.querySelectorAll('#choices-container .choice-button').length,
        typing: !!document.querySelector('.message-text.terminal-typing') };
});
const waitChoices = async (ms = 40000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if ((await panel()).choices > 0) return Date.now() - t0; await t(100); } return null; };
const openContact = () => page.evaluate(() => { const el = [...document.querySelectorAll('.contact-item')].find(e => e.textContent.includes('Ghost')); el?.click(); return !!el; });
const rectInfo = () => page.evaluate(() => {
    const c = document.querySelector('.phone-messages-container');
    const r = c?.getBoundingClientRect();
    const de = document.documentElement;
    return { vw: innerWidth, vh: innerHeight, terminalClass: !!c?.classList.contains('phone-terminal-theme'),
        rect: r ? { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) } : null,
        inside: r ? r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight : null,
        pageOverflow: de.scrollWidth > de.clientWidth || de.scrollHeight > de.clientHeight };
});

await open();
await t(800);
await openContact();

if (MODE === 'layout') {
    await waitChoices();
    out.layout = [];
    for (const [w, h, tag] of [[1200, 800, 'wide'], [800, 600, 'small'], [540, 960, '9x16'], [360, 640, 'phone']]) {
        await page.setViewportSize({ width: w, height: h });
        await t(500);
        out.layout.push({ tag, ...(await rectInfo()) });
        await page.screenshot({ path: `${outDir}/layout-${tag}-${w}x${h}.png` });
    }
} else {
    const clickChoice = (re) => page.evaluate((src) => [...document.querySelectorAll('#choices-container .choice-button')].find(b => new RegExp(src).test(b.textContent))?.click(), re.source);
    // Sample the bubbles' text lengths until the choices come back
    const sampleUntilChoices = async (onSample) => {
        const t0 = Date.now(); const samples = [];
        while (Date.now() - t0 < 40000) {
            const p = await panel();
            const smp = { at: Date.now() - t0, lens: p.texts.map(x => x.length), choices: p.choices };
            samples.push(smp);
            if (onSample) await onSample(smp, p);
            if (p.choices > 0 && samples.length > 3) break;
            await t(40);
        }
        return { samples, final: await panel() };
    };
    // Per bubble: ms from its first character to its last
    const typeTimes = (samples, from) => {
        const n = Math.max(...samples.map(s => s.lens.length));
        const res = [];
        for (let i = from; i < n; i++) {
            const finalLen = samples.at(-1).lens[i];
            const a = samples.find(s => (s.lens[i] || 0) > 0), b = samples.find(s => s.lens[i] === finalLen);
            res.push({ bubble: i, chars: finalLen, typeMs: a && b ? b.at - a.at : null });
        }
        return res;
    };
    // The opening lines are preloaded on first open; a speaking terminal types and voices them in order
    await waitChoices();
    for (let i = 0; i < 400; i++) { const p = await panel(); if (p.texts.length >= 3 && !p.typing) break; await t(50); }   // the choices show before the opening has finished typing
    await t(2500);   // the last clip's POST and its run-out
    out.openingPosts = out.ttsPosts.map(p => p.body.text);
    out.opening = (await panel()).texts;
    await page.screenshot({ path: `${outDir}/${MODE}-1-opening.png` });

    // Branch 1 "Who is this?": a `> SIGNAL STRENGTH` line (silent), two spoken lines; Space during the first clip
    const before1 = out.ttsPosts.length;
    await clickChoice(/Who is this/);
    let pressed = false, shot = false;
    const r1 = await sampleUntilChoices(async (smp) => {
        if (MODE !== 'voiced') return;
        const spoken = out.ttsPosts.length - before1;
        if (spoken >= 1 && !pressed) {
            const st = await page.evaluate(() => { const v = window.MinigameFramework.currentMinigame?._callVoice; return { active: v?.active === true, playing: v?.tts?.isPlaying?.() === true }; });
            if (st.active && st.playing) {
                out.beforeSkip = st;
                await page.screenshot({ path: `${outDir}/voiced-2-speaking.png` }); shot = true;
                await page.keyboard.press('Space');
                await t(120);
                out.afterSkip = await page.evaluate(() => { const v = window.MinigameFramework.currentMinigame?._callVoice; return { active: v?.active === true, playing: v?.tts?.isPlaying?.() === true }; });
                pressed = true;
            }
        }
    });
    out.branch1 = { posts: out.ttsPosts.slice(before1).map(p => p.body), bubbles: r1.final.texts.slice(out.opening.length), typeTimes: typeTimes(r1.samples, out.opening.length + 1), totalMs: r1.samples.at(-1).at };
    await page.screenshot({ path: `${outDir}/${MODE}-3-branch1.png` });
    await clickChoice(/think about it/);
    await t(MODE === 'voiced' ? 4500 : 2500);
    out.phoneOpenAfterExit = await page.evaluate(() => !!document.querySelector('.phone-messages-container'));
    out.posts_branch1_exit = out.ttsPosts.map(p => p.body.text);

    // Branch 2 "What do you want?": two spoken lines, no skip: typeout paced to the clip; fx on the contact
    if (!out.phoneOpenAfterExit) { await open(); await t(800); await openContact(); await t(600); }
    const before2 = out.ttsPosts.length;
    const nBefore = (await panel()).texts.length;
    await clickChoice(/What do you want/);
    const r2 = await sampleUntilChoices(async (smp) => {
        if (MODE === 'voiced' && !out.fx) out.fx = await page.evaluate(() => { const v = window.MinigameFramework.currentMinigame?._callVoice; return v ? (v.tts._fxProfiles.get('signal') || null) : null; });
    });
    out.branch2 = { posts: out.ttsPosts.slice(before2).map(p => p.body), typeTimes: typeTimes(r2.samples, nBefore + 1), totalMs: r2.samples.at(-1).at, clipMs: CLIP_MS };
    await page.screenshot({ path: `${outDir}/${MODE}-4-branch2.png` });
    out.anySystemLineRequested = out.ttsPosts.some(p => /^\s*>/.test(p.body.text || ''));
    if (MODE === '503') {
        await page.evaluate(() => { try { window.MinigameFramework.endMinigame(true); } catch (e) {} });
        await t(500);
        out.phoneOpenAfterClose = await page.evaluate(() => !!document.querySelector('.phone-messages-container'));
    }
}
out.ttsCount = out.ttsPosts.length;
out.ttsPosts = out.ttsPosts.map(p => p.body);
fs.writeFileSync(`${outDir}/${MODE}-report.json`, JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1));
await browser.close();
