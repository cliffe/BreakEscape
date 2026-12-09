// Live check of Ghost's terminal voice on a real m02_ransomed_trust game (feat/terminal-theme-voice).
//
//   node tools/playtest/terminal-voice-m02-live.mjs <gameId> <cases> [port=3137]
//
//   cases "A,C" : A is the pickup path (device picked up, opening runs, every line spoken in order).
//                 C reopens the terminal on the same page afterwards (no new POSTs for shown lines).
//   cases "D"   : choice while Ghost's first opening clip is still being fetched (the response is held ~10 s,
//                 then released); a double click takes one choice; the late clip plays nothing. Fresh game.
//   cases "B"   : choice mid-opening. Needs a fresh game (the device is a once-only pickup).
//
// Only POST /tts is intercepted, matched by pathname. Every GET passes through, so tts-manager.js
// loads. Each POST is recorded and answered with a short silent WAV. The keyless server has no TTS
// key, so no audio is generated. Headless only. Writes JSON and screenshots to tmp/handover/terminal-voice/m02-live/.
import { createRequire } from 'node:module';
import fs from 'node:fs';
const REPO_ROOT = new URL('../../', import.meta.url).pathname;
const require = createRequire(`${REPO_ROOT}node_modules/`);
const { chromium } = require('playwright-core');
const EXEC = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || process.env.CHROMIUM
    || `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell`;
const [gid, casesArg = 'A,C', port = '3137'] = process.argv.slice(2);
if (!gid) { console.error('usage: terminal-voice-m02-live.mjs <gameId> <A,C|B> [port]'); process.exit(2); }
const CASES = casesArg.split(',').map(s => s.trim()).filter(Boolean);
const OUT = `${REPO_ROOT}tmp/handover/terminal-voice/m02-live`;
fs.mkdirSync(OUT, { recursive: true });
const DEVICE = 'ghost_terminal_device';
const TARGET_ROOM = 'it_department';
const CLIP_MS = 1500;
const HELD_MS = 2400;
const TAG = process.env.TAG || '';   // prefix for screenshots of a variant run
const sleep = ms => new Promise(r => setTimeout(r, ms));

function silentWav(ms) {   // 8 kHz mono 8-bit silence
    const n = Math.round(8 * ms), b = Buffer.alloc(44 + n, 128);
    b.write('RIFF', 0); b.writeUInt32LE(36 + n, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16);
    b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(8000, 24); b.writeUInt32LE(8000, 28);
    b.writeUInt16LE(1, 32); b.writeUInt16LE(8, 34); b.write('data', 36); b.writeUInt32LE(n, 40);
    return b;
}

const HOLD = { armed: false, ms: 10000, started: null, released: null };   // case D: hold the first Ghost POST
const report = { gameId: gid, port, cases: CASES, results: {}, pageErrors: [], consoleErrors: [], failedResponses: [] };
const isSystem = t => t.trim().startsWith('>');

async function openGame() {
    const browser = await chromium.launch({ headless: true, executablePath: EXEC, args: ['--autoplay-policy=no-user-gesture-required'] });
    const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
    const posts = [];
    page.on('pageerror', e => report.pageErrors.push(String(e).slice(0, 300)));
    page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) report.consoleErrors.push(m.text().slice(0, 200)); });
    page.on('response', r => { if (r.status() >= 400) report.failedResponses.push(`${r.status()} ${r.request().method()} ${new URL(r.url()).pathname}`); });
    await page.route(u => new URL(u).pathname.endsWith('/tts'), async (route) => {
        const req = route.request();
        if (req.method() !== 'POST') return route.continue();
        let body = {};
        try { body = JSON.parse(req.postData() || '{}'); } catch (e) { body = { unparsed: String(req.postData()).slice(0, 200) }; }
        posts.push({ at: Date.now(), body });
        if (HOLD.armed && !HOLD.started && body.npc_id === 'ghost') {
            HOLD.started = Date.now();
            await sleep(HOLD.ms);
            HOLD.released = Date.now();
            return route.fulfill({ status: 200, contentType: 'audio/wav', body: silentWav(HELD_MS) });   // a distinct length marks the late clip
        }
        return route.fulfill({ status: 200, contentType: 'audio/wav', body: silentWav(CLIP_MS) });
    });
    await page.addInitScript(() => {   // every audio play(): when, and the clip's length
        window.__plays = [];
        const orig = HTMLMediaElement.prototype.play;
        HTMLMediaElement.prototype.play = function () { window.__plays.push({ at: Date.now(), ms: Math.round((this.duration || 0) * 1000) }); return orig.apply(this, arguments); };
    });
    await page.addInitScript(() => { try { localStorage.setItem('tutorial_declined', 'true'); } catch (e) {} });
    await page.goto(`http://127.0.0.1:${port}/break_escape/games/${gid}?skip_resume=1`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.gameScenario && window.__test && window.player && window.player.body && window.npcManager, null, { timeout: 90000 });
    await sleep(2500);
    return { browser, page, posts };
}

// The m02 opening briefing is a person-chat. Take the first choice each time until the overworld is clear.
async function clearOverlays(page) {
    const log = [];
    for (let i = 0; i < 60; i++) {
        const s = await page.evaluate(() => {
            const st = window.__test.getState();
            return { mg: st.activeMinigame?.id || null, blocking: st.blockingUi?.kind || null, dlg: !!st.dialogue,
                choices: [...document.querySelectorAll('#choices-container .choice-button')].map(b => b.textContent.trim()) };
        });
        if (!s.mg && !s.blocking && !s.dlg) {
            // The opening overlays are staggered: require a stable clear before returning.
            let stable = 0;
            for (let k = 0; k < 8 && stable < 4; k++) {
                await sleep(300);
                const again = await page.evaluate(() => {
                    const st = window.__test.getState();
                    return !st.activeMinigame && !st.blockingUi && !st.dialogue;
                });
                stable = again ? stable + 1 : 0;
            }
            if (stable >= 4) return log;
            log.push({ stableRetry: true });
            continue;
        }
        log.push({ mg: s.mg, blocking: s.blocking, choices: s.choices.slice(0, 3) });
        if (s.choices.length) await page.evaluate(() => document.querySelector('#choices-container .choice-button').click());
        else await page.evaluate(() => { try { window.__test.dismissBlockingUi(); } catch (e) {} try { window.MinigameFramework?.endMinigame?.(true); } catch (e) {} });
        await sleep(400);
    }
    throw new Error('overlays did not clear: ' + JSON.stringify(log.slice(-3)));
}

async function walkToDevice(page) {
    const path = await page.evaluate((target) => {
        const rooms = window.gameScenario.rooms, start = window.__test.getState().room;
        const prev = { [start]: null }, q = [start];
        while (q.length) {
            const r = q.shift();
            if (r === target) break;
            for (const n of Object.values(rooms[r]?.connections || {})) if (!(n in prev)) { prev[n] = r; q.push(n); }
        }
        if (!(target in prev)) return null;
        const p = []; let cur = target;
        while (cur !== start) { p.unshift(cur); cur = prev[cur]; }
        return p;
    }, TARGET_ROOM);
    if (!path) throw new Error(`no room path to ${TARGET_ROOM}`);
    const trace = [];
    for (const hop of path) {
        let r = await page.evaluate((id) => window.__test.enterRoom(id, { timeoutMs: 45000 }), hop);
        if (!r.ok && r.reason === 'blocked-by-minigame') {   // a late overlay: clear it once and retry
            trace.push({ hop, ok: false, reason: r.reason, clearedAfter: await clearOverlays(page) });
            r = await page.evaluate((id) => window.__test.enterRoom(id, { timeoutMs: 45000 }), hop);
        }
        trace.push({ hop, ok: r.ok, reason: r.reason || null });
        if (!r.ok) break;
    }
    const room = await page.evaluate(() => window.__test.getState().room);
    return { path, trace, room };
}

// Samples every 25 ms: the most typing lines at once, and each open/close of the terminal container.
async function installMonitor(page) {
    await page.evaluate(() => {
        const w = window.__tv = { maxTyping: 0, opens: [], last: false };
        setInterval(() => {
            const n = document.querySelectorAll('.message-text.terminal-typing').length;
            if (n > w.maxTyping) w.maxTyping = n;
            const on = !!document.querySelector('.phone-messages-container');
            if (on !== w.last) { w.opens.push({ t: Date.now(), on }); w.last = on; }
        }, 25);
    });
}

const panel = (page) => page.evaluate(() => ({
    texts: [...document.querySelectorAll('#messages-container .message-bubble .message-text')].map(e => e.textContent),
    choices: [...document.querySelectorAll('#choices-container .choice-button')].map(b => b.textContent.trim()),
    typing: document.querySelectorAll('.message-text.terminal-typing').length,
    term: !!document.querySelector('.phone-messages-container'),
}));

async function waitFor(page, pred, ms) {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) { const p = await panel(page); if (pred(p)) return p; await sleep(50); }
    return null;
}

const spokenTexts = (posts) => posts.map(p => (p.body.text || '').trim());

async function caseA(page, posts, res) {
    const t0 = Date.now();
    res.pickup = await page.evaluate((id) => window.__test.interact(id, { timeoutMs: 20000 }), DEVICE)
        .then(r => ({ ok: r.ok, reason: r.reason || null, menu: r.interactionMenu ? r.interactionMenu.items || true : null }));
    await waitFor(page, p => p.term, 15000);
    // The opening keeps arriving after the first choice shows, so wait for the stream to go quiet:
    // same bubble count and nothing typing for 6 s (60 s at most).
    let quiet = 0, lastN = -1, done = false;
    if (process.env.EARLY_CLOSE === '2') {   // close mid-stream, 1 s after the first Ghost line is voiced
        for (let i = 0; i < 300 && !posts.some(p => p.at >= t0 && p.body.npc_id === 'ghost'); i++) await sleep(100);
        await sleep(1000);
        done = true;
    } else if (process.env.EARLY_CLOSE === '1') {   // close mid-stream: 2.5 s after the first choice shows, no quiet wait
        await waitFor(page, p => p.choices.length > 0, 30000);
        await sleep(2500);
        done = true;
    }
    for (let i = 0; i < 240 && !done; i++) {
        const q = await panel(page);
        if (q.typing === 0 && q.texts.length === lastN && q.texts.length >= 3) quiet += 1; else quiet = 0;
        lastN = q.texts.length;
        if (quiet >= 24) done = true; else await sleep(250);
    }
    await sleep(500);
    const snap = await panel(page);
    res.openingDone = done;
    res.openingChoicesFirstShown = !!(await panel(page)).choices.length;
    res.opening = snap.texts;
    res.openingChoices = snap.choices;
    res.postsBeforePickup = posts.filter(p => p.at < t0).map(p => p.body.npc_id);   // other NPCs, not the terminal
    const terminalPosts = posts.filter(p => p.at >= t0 && p.body.npc_id === 'ghost');   // the terminal voices Ghost only
    res.postsTerminal = terminalPosts.map(p => p.body);
    res.expectedSpoken = snap.texts.filter(t => !isSystem(t)).map(t => t.trim());
    res.termOpens = await page.evaluate(() => window.__tv.opens);
    res.maxTyping = await page.evaluate(() => window.__tv.maxTyping);
    res.systemLinePosts = spokenTexts(posts).filter(isSystem).length;
    await page.screenshot({ path: `${OUT}/${TAG}A-1-opening.png` });
    const want = res.expectedSpoken, got = spokenTexts(terminalPosts);
    res.pass = !!done && JSON.stringify(got) === JSON.stringify(want) && res.systemLinePosts === 0
        && res.maxTyping <= 1 && terminalPosts.every(p => p.body.npc_id === 'ghost');
}

async function caseC(page, posts, res) {
    const before = posts.length;
    const textsShown = (await panel(page)).texts;
    const textsBefore = textsShown.length;
    await page.evaluate(() => { try { window.MinigameFramework.endMinigame(true); } catch (e) {} });
    await sleep(800);
    res.closed = !(await panel(page)).term;
    const iid = await page.evaluate((dev) => {
        const it = window.__test.getState().inventory.find(i => i.id === dev || /Network Device/.test(i.name || ''));
        return it ? it.id : null;
    }, DEVICE);
    res.reopenItem = iid;
    await page.evaluate(() => { window.__tv.maxTyping = 0; });
    const r = await page.evaluate((iid) => window.__test.openInventoryItem(iid, { timeoutMs: 15000 }), iid).catch(e => ({ ok: false, reason: String(e).slice(0, 200) }));
    res.reopenResult = { ok: r.ok, reason: r.reason || null };
    const shown = await waitFor(page, p => p.term, 10000);
    await sleep(1500);
    res.reopenedOnList = (await panel(page)).texts.length === 0;   // the terminal reopens on the contact list
    await page.screenshot({ path: `${OUT}/${TAG}C-1-reopen-list.png` });
    await page.evaluate(() => { const el = [...document.querySelectorAll('.contact-item')].find(e => /Ghost/.test(e.textContent)); el?.click(); });
    res.timeline = [];   // the thread after opening it from the list: count, typing, and Ghost POSTs, every 400 ms
    const tl0 = Date.now();
    for (let i = 0; i < 20; i++) {
        const q = await panel(page);
        res.timeline.push({ at: Date.now() - tl0, n: q.texts.length, typing: q.typing, ghostPosts: posts.slice(before).filter(p => p.body.npc_id === 'ghost').length });
        await sleep(400);
    }
    const snap = await panel(page);
    res.textsReopenFinal = snap.texts;
    res.reopened = !!shown;
    res.textsBefore = textsBefore;
    res.textsAfter = snap.texts.length;
    res.textsAfterSame = JSON.stringify(snap.texts) === JSON.stringify(textsShown);
    res.newPosts = posts.slice(before).map(p => p.body);
    res.newGhostPosts = res.newPosts.filter(b => b.npc_id === 'ghost');
    res.newPostsNonGhost = res.newPosts.filter(b => b.npc_id !== 'ghost').map(b => b.npc_id);
    res.maxTypingOnReopen = await page.evaluate(() => window.__tv.maxTyping);
    await page.screenshot({ path: `${OUT}/${TAG}C-2-reopen-thread.png` });
    // A close mid-stream (EARLY_CLOSE) leaves lines the player never reached: those are voiced on reopen.
    // Pass there means no line already shown (typed out) before the close is voiced again.
    const shownTrim = new Set(textsShown.map(t => t.trim()));
    res.repeatedPosts = res.newGhostPosts.filter(b => shownTrim.has((b.text || '').trim())).map(b => b.text);
    res.pass = process.env.EARLY_CLOSE
        ? res.closed && !!shown && res.repeatedPosts.length === 0
        : res.closed && !!shown && res.newGhostPosts.length === 0 && res.textsAfterSame && res.maxTypingOnReopen === 0;
}

async function caseB(page, posts, res) {
    res.pickup = await page.evaluate((id) => window.__test.interact(id, { timeoutMs: 20000 }), DEVICE)
        .then(r => ({ ok: r.ok, reason: r.reason || null }));
    await waitFor(page, p => p.term, 15000);
    const mid = await waitFor(page, p => p.choices.length > 0 && p.typing > 0, 20000);
    res.midOpening = mid && { texts: mid.texts, typing: mid.typing, choices: mid.choices };
    if (!mid) { res.pass = false; res.note = 'no choice appeared while the opening was typing'; return; }
    await page.screenshot({ path: `${OUT}/${TAG}B-1-mid-opening.png` });
    const postsAtClick = posts.length;
    let openingCount = mid.texts.length;   // reset below to the rows on screen just after the click (the rest of the opening fast-forwards in)
    const clickT = Date.now();
    await page.evaluate(() => document.querySelector('#choices-container .choice-button').click());
    res.clickedChoice = (mid.choices[0] || '');
    const samples = [];
    for (let i = 0; i < 30; i++) {
        const p = await panel(page);
        samples.push({ at: Date.now() - clickT, n: p.texts.length, typing: p.typing });
        await sleep(50);
    }
    openingCount = samples[0].n;   // opening rows plus the player's choice bubble
    res.afterClick = samples.filter((_, i) => i % 5 === 0);
    await page.screenshot({ path: `${OUT}/${TAG}B-2-just-after-choice.png` });
    await waitFor(page, p => p.choices.length > 0 && p.typing === 0 && p.texts.length > openingCount, 60000);
    await sleep(2500);
    const snap = await panel(page);
    res.final = snap.texts;
    res.postsAll = posts.map(p => p.body);
    const afterClick = posts.slice(postsAtClick).map(p => (p.body.text || '').trim());
    const openingTexts = snap.texts.slice(0, openingCount).map(t => t.trim());
    const replyTexts = snap.texts.slice(openingCount).map(t => t.trim());
    res.openingPostedAfterClick = afterClick.filter(t => openingTexts.includes(t));
    res.replyPosted = afterClick.filter(t => replyTexts.includes(t));
    res.unvoicedReplyLines = replyTexts.filter(t => !isSystem(t) && !afterClick.includes(t));
    res.emptyBubbles = snap.texts.filter(t => !t.trim()).length;
    res.maxTyping = await page.evaluate(() => window.__tv.maxTyping);
    res.systemLinePostsAny = posts.some(p => isSystem(p.body.text || ''));
    await page.screenshot({ path: `${OUT}/${TAG}B-3-after-reply.png` });
    res.pass = afterClick.length >= 1 && res.openingPostedAfterClick.length === 0 && res.replyPosted.length === afterClick.length
        && res.unvoicedReplyLines.length === 0 && res.emptyBubbles === 0 && res.maxTyping <= 1 && !res.systemLinePostsAny;
}

async function caseD(page, posts, res) {
    HOLD.armed = true;
    res.pickup = await page.evaluate((id) => window.__test.interact(id, { timeoutMs: 20000 }), DEVICE)
        .then(r => ({ ok: r.ok, reason: r.reason || null }));
    await waitFor(page, p => p.term, 15000);
    for (let i = 0; i < 300 && !HOLD.started; i++) await sleep(100);
    res.heldAt = HOLD.started && HOLD.started;
    const mid = await waitFor(page, p => p.choices.length > 0, 20000);
    res.midOpening = mid && { texts: mid.texts, typing: mid.typing, choices: mid.choices };
    if (!HOLD.started || !mid) { res.pass = false; res.note = 'no held Ghost fetch or no choice shown'; return; }
    await page.screenshot({ path: `${OUT}/${TAG}D-1-held.png` });
    const playerCount = () => page.evaluate(() => document.querySelectorAll('#messages-container .message-bubble.player').length);
    const playersBefore = await playerCount();
    const postsAtClick = posts.length;
    const clickT = Date.now();
    // a double click: two clicks in the same tick on the first choice, then a third on the second choice
    await page.evaluate(() => { const b = [...document.querySelectorAll('#choices-container .choice-button')]; b[0].click(); b[0].click(); if (b[1]) b[1].click(); });
    res.clickedChoice = mid.choices[0] || '';
    const samples = [];
    let replyAt = null;
    const baseTexts = mid.texts.length;
    for (let i = 0; i < 60; i++) {
        const p = await panel(page);
        const players = await playerCount();
        samples.push({ at: Date.now() - clickT, n: p.texts.length, players, typing: p.typing });
        if (replyAt === null && players > playersBefore && p.texts.length > baseTexts + 1) replyAt = Date.now() - clickT;
        await sleep(100);
    }
    res.afterClick = samples.filter((_, i) => i % 5 === 0);
    res.replyVisibleMs = replyAt;
    res.heldStillPending = !HOLD.released;
    await page.screenshot({ path: `${OUT}/${TAG}D-2-reply-while-held.png` });
    // let the held response go and watch for anything playing over the reply
    for (let i = 0; i < 200 && !HOLD.released; i++) await sleep(100);
    await sleep(500);
    const playsAfterRelease = await page.evaluate((t) => window.__plays.filter(p => p.at >= t), HOLD.released);
    const settle0 = await panel(page);
    await sleep(3000);
    const snap = await panel(page);
    res.playersAfter = await playerCount();
    res.playerBubblesAdded = res.playersAfter - playersBefore;
    res.playsAfterRelease = playsAfterRelease.length;
    res.lateClipPlays = (await page.evaluate((t) => window.__plays.filter(p => p.at >= t && Math.abs(p.ms - 2400) < 120).length, HOLD.released));
    res.textsAfterRelease = { before: settle0.texts.length, after: snap.texts.length };
    res.final = snap.texts;
    res.maxTyping = await page.evaluate(() => window.__tv.maxTyping);
    await page.screenshot({ path: `${OUT}/${TAG}D-3-after-release.png` });
    res.pass = replyAt !== null && replyAt <= 1500 && res.heldStillPending && res.playerBubblesAdded === 1
        && res.lateClipPlays === 0 && res.maxTyping <= 1;
}

const { browser, page, posts } = await openGame();
try {
    report.preClear = await clearOverlays(page);
    await page.evaluate(() => { try { window.__test.throttleFps(20); } catch (e) {} });
    report.walk = await walkToDevice(page);
    if (report.walk.room !== TARGET_ROOM) throw new Error(`walk stopped in ${report.walk.room}`);
    await installMonitor(page);
    for (const c of CASES) {
        const res = report.results[c] = {};
        if (c === 'A') await caseA(page, posts, res);
        else if (c === 'C') await caseC(page, posts, res);
        else if (c === 'B') await caseB(page, posts, res);
        else if (c === 'D') await caseD(page, posts, res);
        else res.error = `unknown case ${c}`;
    }
} catch (e) {
    report.error = String(e).slice(0, 500);
} finally {
    report.failedResponses = [...new Set(report.failedResponses)];
    report.ttsCount = posts.length;
    fs.writeFileSync(`${OUT}/${TAG}report-${CASES.join('')}-${gid}.json`, JSON.stringify(report, null, 1));
    console.log(JSON.stringify(report, null, 1));
    await browser.close();
}
