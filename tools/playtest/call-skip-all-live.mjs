// Live check of the voiced-call skip-all feature (feat/call-skip-all) with real keyboard and mouse input.
//
//   node tools/playtest/call-skip-all-live.mjs <gameId> <case> <outDir> [port=3892]
//
//   case m10keys   : Ghost's call on the Duty Handset (m10_full_disclosure). Space, Space, click a choice, Space.
//   case m10mouse  : the same with two real mouse clicks on the Skip button (the thread no longer skips).
//   case m05ring   : a ringing (incoming) voiced call on m05: answer it, two Space presses. Needs the call to ring
//                    after the seed; the driver waits for the ringer and answers by a real click on the answer button.
//   case textchat  : a non-voiced text chat (HaX's text thread on the phone): one Space press, no hint, no skip-all.
//   case probe     : open the game, clear the overlays, report the rooms with phones; no presses.
//
// Only POST /tts is intercepted, matched by pathname (every GET passes, so tts-manager.js loads). Each POST is
// recorded and answered with a silent WAV of CLIP_MS. The keyless server generates no audio itself. Headless only.
// Keys go through page.keyboard and clicks through page.mouse, so the game's own listeners see them as a player's.
// Any run of four digits in a recorded text is written as [code] (Ghost's reply names a code).
import { createRequire } from 'node:module';
import fs from 'node:fs';
const REPO_ROOT = new URL('../../', import.meta.url).pathname;
const require = createRequire(`${REPO_ROOT}node_modules/`);
const { chromium } = require('playwright-core');
const EXEC = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || process.env.CHROMIUM
    || `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell`;
const [gid, CASE, OUT, port = '3892'] = process.argv.slice(2);
if (!gid || !CASE || !OUT) { console.error('usage: call-skip-all-live.mjs <gameId> <case> <outDir> [port]'); process.exit(2); }
fs.mkdirSync(`${OUT}/shots`, { recursive: true });
const CLIP_MS = 4000;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const mask = s => String(s || '').replace(/\b\d{4}\b/g, '[code]');
const T0 = Date.now();
const rel = () => Date.now() - T0;

function silentWav(ms) {   // 8 kHz mono 8-bit silence
    const n = Math.round(8 * ms), b = Buffer.alloc(44 + n, 128);
    b.write('RIFF', 0); b.writeUInt32LE(36 + n, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16);
    b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(8000, 24); b.writeUInt32LE(8000, 28);
    b.writeUInt16LE(1, 32); b.writeUInt16LE(8, 34); b.write('data', 36); b.writeUInt32LE(n, 40);
    return b;
}

const report = { gameId: gid, case: CASE, port, clipMs: CLIP_MS, presses: [], notes: [], pageErrors: [], consoleErrors: [] };
const posts = [];

async function openGame() {
    const browser = await chromium.launch({ headless: true, executablePath: EXEC, args: ['--autoplay-policy=no-user-gesture-required'] });
    report.driverPid = process.pid;
    const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
    page.on('pageerror', e => report.pageErrors.push(mask(String(e).slice(0, 300))));
    page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) report.consoleErrors.push(mask(m.text().slice(0, 200))); });
    await page.route(u => new URL(u).pathname.endsWith('/tts'), async (route) => {
        const req = route.request();
        if (req.method() !== 'POST') return route.continue();
        let body = {};
        try { body = JSON.parse(req.postData() || '{}'); } catch (e) { body = {}; }
        posts.push({ t: rel(), npc: body.npc_id || null, len: String(body.text || '').length });
        return route.fulfill({ status: 200, contentType: 'audio/wav', body: silentWav(CLIP_MS) });
    });
    await page.addInitScript(() => {   // every audio element that plays, so "a clip is playing" can be read
        window.__els = [];
        const orig = HTMLMediaElement.prototype.play;
        HTMLMediaElement.prototype.play = function () { window.__els.push(this); return orig.apply(this, arguments); };
        try { localStorage.setItem('tutorial_declined', 'true'); } catch (e) {}
    });
    await page.goto(`http://127.0.0.1:${port}/break_escape/games/${gid}?skip_resume=1`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.gameScenario && window.__test && window.player && window.player.body && window.npcManager, null, { timeout: 90000 });
    await sleep(2500);
    return { browser, page };
}

async function clearOverlays(page) {
    const log = [];
    for (let i = 0; i < 60; i++) {
        const s = await page.evaluate(() => {
            const st = window.__test.getState();
            return { mg: st.activeMinigame?.id || null, blocking: st.blockingUi?.kind || null, dlg: !!st.dialogue,
                choices: [...document.querySelectorAll('#choices-container .choice-button')].length };
        });
        if (!s.mg && !s.blocking && !s.dlg) {
            let stable = 0;
            for (let k = 0; k < 8 && stable < 4; k++) {
                await sleep(300);
                const again = await page.evaluate(() => { const st = window.__test.getState(); return !st.activeMinigame && !st.blockingUi && !st.dialogue; });
                stable = again ? stable + 1 : 0;
            }
            if (stable >= 4) return log;
            continue;
        }
        log.push({ mg: s.mg, blocking: s.blocking });
        if (s.choices) await page.evaluate(() => document.querySelector('#choices-container .choice-button').click());
        else await page.evaluate(() => { try { window.__test.dismissBlockingUi(); } catch (e) {} try { window.MinigameFramework?.endMinigame?.(true); } catch (e) {} });
        await sleep(400);
    }
    throw new Error('overlays did not clear');
}

async function walkToRoom(page, target) {
    const path = await page.evaluate((target) => {
        const rooms = window.gameScenario.rooms, start = window.__test.getState().room;
        const prev = { [start]: null }, q = [start];
        while (q.length) {
            const r = q.shift();
            if (r === target) break;
            for (const n of Object.values(rooms[r]?.connections || {}).flat()) if (typeof n === 'string' && !(n in prev)) { prev[n] = r; q.push(n); }
        }
        if (!(target in prev)) return null;
        const p = []; let cur = target;
        while (cur !== start) { p.unshift(cur); cur = prev[cur]; }
        return p;
    }, target);
    if (!path) throw new Error(`no room path to ${target}`);
    for (const hop of path) {
        let r = await page.evaluate((id) => window.__test.enterRoom(id, { timeoutMs: 45000 }), hop);
        for (let k = 0; k < 5 && !r.ok; k++) {
            if (r.reason === 'blocked-by-minigame' || r.reason === 'minigame-active') {
                // an incoming call or a guard's talk fires on entering a room: let a call run out (or clear a chat), then retry
                report.blockedBy = (report.blockedBy || []).concat([`${hop}:${r.reason}`]);
                for (let i = 0; i < 90; i++) {
                    const mg = await page.evaluate(() => window.__test.getState().activeMinigame?.id || null);
                    if (!mg || mg === 'person-chat') break;
                    await sleep(1000);
                }
                await clearOverlays(page);
            } else if (r.reason === 'did-not-cross') await sleep(1500);
            else break;
            r = await page.evaluate((id) => window.__test.enterRoom(id, { timeoutMs: 45000 }), hop);
        }
        if (!r.ok) throw new Error(`enterRoom ${hop}: ${r.reason}`);
    }
    return path;
}

// The call screen as the player sees it. Texts are masked and cut to 70 chars.
const snap = (page) => page.evaluate(() => {
    const vis = el => { if (!el || el.hidden) return false; const cs = getComputedStyle(el); return cs.display !== 'none' && cs.visibility !== 'hidden' && el.offsetParent !== null; };
    const m = s => String(s || '').replace(/\b\d{4}\b/g, '[code]').trim();
    // call screen: one .call-subtitle per line (CSS shows only the last once choices are up); chat: .message-text per bubble
    const lineEls = [...document.querySelectorAll('#messages-container .call-subtitle-text, #messages-container .message-bubble .message-text')];
    const texts = lineEls.map(e => m(e.textContent));
    const visibleTexts = lineEls.filter(e => vis(e)).map(e => m(e.textContent).slice(0, 50));
    const hintEl = document.querySelector('#phone-skip-slot:not(.phone-skip-slot--empty) .phone-skip-label');
    const els = (window.__els || []).filter(a => !a.paused && !a.ended && a.currentTime > 0 || (!a.paused && !a.ended));
    return {
        n: texts.length, last: (texts[texts.length - 1] || '').slice(0, 70), all: texts.map(t => t.slice(0, 50)), visible: visibleTexts,
        choices: [...document.querySelectorAll('#choices-container .choice-button')].map(b => m(b.textContent).slice(0, 50)),
        hint: vis(hintEl) ? m(hintEl.textContent) : null,
        playing: els.length > 0,
        open: !!document.querySelector('#messages-container'),
    };
});

async function waitFor(page, pred, ms, step = 50) {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) { const s = await snap(page); if (pred(s)) return s; await sleep(step); }
    return null;
}

async function messageAreaPoint(page) {   // a point inside the message area, away from bubbles' links and the scrollbar
    return page.evaluate(() => {
        const box = document.querySelector('#messages-container');
        if (!box) return null;
        const r = box.getBoundingClientRect();
        return { x: Math.round(r.left + Math.min(r.width - 40, r.width * 0.5)), y: Math.round(r.top + r.height * 0.5), w: r.width, h: r.height };
    });
}

// One real press. kind 'key' = Space, 'mouse' = a click on the Skip button. Records the visible text before
// and after (a settle of SETTLE ms), the /tts POSTs answered so far, and, when waitChoices, the time to the choices.
async function press(page, kind, label, { waitChoices = false, settle = 500, shot = null } = {}) {
    const before = await snap(page);
    const postsBefore = posts.length;
    const t = Date.now();
    if (kind === 'key') await page.keyboard.press('Space');
    else {
        const pt = await page.evaluate(() => {
            const b = document.querySelector('#phone-skip-slot:not(.phone-skip-slot--empty) #phone-skip-button');
            if (!b) return null;
            const r = b.getBoundingClientRect();
            return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
        });
        if (!pt) throw new Error('no Skip button to click');
        await page.mouse.click(pt.x, pt.y);
    }
    const rec = { label, kind, at: rel(), before: { n: before.n, last: before.last, visible: before.visible, choices: before.choices.length, hint: before.hint, playing: before.playing }, postsBefore };
    await sleep(settle);
    const after = await snap(page);
    rec.after = { n: after.n, last: after.last, visible: after.visible, choices: after.choices.length, hint: after.hint, playing: after.playing };
    rec.newLines = after.all.slice(before.n);
    rec.postsAfter = posts.length;
    if (shot) { await page.screenshot({ path: `${OUT}/shots/${shot}.png` }); rec.shot = `shots/${shot}.png`; }
    if (waitChoices) {
        if (after.choices.length) rec.msToChoices = Date.now() - t;
        else { const s = await waitFor(page, s2 => s2.choices.length > 0, 40000); rec.msToChoices = s ? Date.now() - t : null; }
        const fin = await snap(page);
        rec.afterChoices = { n: fin.n, choices: fin.choices, newLinesAll: fin.all.slice(before.n), hint: fin.hint, playing: fin.playing };
    }
    report.presses.push(rec);
    return rec;
}

// First press while a line plays, then (once the next line plays) the second press of the batch.
async function twoPressBatch(page, kind, tag, shotFirst) {
    const playing = await waitFor(page, s => s.playing, 45000);
    if (!playing) { report.notes.push(`${tag}: no clip playing within 45 s`); return false; }
    await sleep(600);
    const first = await press(page, kind, `${tag}-press1`, { shot: shotFirst, settle: 600 });
    const again = await waitFor(page, s => s.playing || s.choices.length > 0, 20000);
    if (!again) { report.notes.push(`${tag}: nothing after press 1`); return false; }
    if (again.choices.length) { report.notes.push(`${tag}: choices already up after press 1`); return true; }
    await sleep(600);
    await press(page, kind, `${tag}-press2`, { waitChoices: true, settle: 300 });
    return true;
}

async function clickChoice(page, idx = 0) {
    const pt = await page.evaluate((i) => { const b = document.querySelectorAll('#choices-container .choice-button')[i]; if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, text: b.textContent.trim().slice(0, 60) }; }, idx);
    if (!pt) throw new Error('no choice to click');
    await page.mouse.click(pt.x, pt.y);
    report.notes.push(`clicked choice ${idx}: "${mask(pt.text)}" at ${rel()} ms`);
}

async function runM10(page, kind) {
    // Room objects load lazily: ask the room endpoint (as the client does) which room holds the handset. Only the answer is kept.
    const room = await page.evaluate(async (g) => {
        for (const id of Object.keys(window.gameScenario.rooms)) {
            try {
                const res = await fetch(`/break_escape/games/${g}/room/${id}`);
                const txt = res.ok ? await res.text() : '';
                (window.__roomStatus = window.__roomStatus || {})[id] = res.status;
                if (/"id"\s*:\s*"duty_handset"/.test(txt)) return id;
            } catch (e) { /* next room */ }
        }
        return null;
    }, gid);
    report.roomStatus = await page.evaluate(() => window.__roomStatus);
    report.handsetRoom = room;
    if (!room) throw new Error('duty_handset not found in any room');
    report.path = await walkToRoom(page, room);
    for (let i = 0; i < 90; i++) {   // an incoming call or chat from the room entry: let it run out first
        const mg = await page.evaluate(() => window.__test.getState().activeMinigame?.id || null);
        if (!mg) break;
        if (i === 0) report.beforeInteractMinigame = mg;
        await sleep(1000);
    }
    await clearOverlays(page);
    const postsBeforeCall = posts.length;
    const r = await page.evaluate(() => window.__test.interact('duty_handset', { timeoutMs: 20000 })).then(x => ({ ok: x.ok, reason: x.reason || null }));
    report.interact = r;
    const open = await waitFor(page, s => s.open && s.n > 0, 30000);
    if (!open) throw new Error('the call did not open');
    report.callOpenedAt = rel();
    await sleep(300);
    report.firstPostsAt = posts.map(p => ({ t: p.t, npc: p.npc, len: p.len })).slice(postsBeforeCall);
    // Batch 1 (the opener): press, press, choices
    const ok = await twoPressBatch(page, kind, 'opener', `hint_${CASE}`);
    if (!ok) return;
    const ch = await snap(page);
    report.openerChoices = ch.choices;
    await page.screenshot({ path: `${OUT}/shots/${CASE}_choices.png` });
    // Take the first choice with a real click, then press once in the reply batch: it must be a single-line skip.
    await clickChoice(page, 0);
    const reply = await waitFor(page, s => s.playing, 45000);
    if (!reply) { report.notes.push('reply: no clip playing within 45 s'); return; }
    await sleep(600);
    const p1 = await press(page, kind, 'reply-press1', { settle: 600 });
    const nxt = await waitFor(page, s => s.playing || s.choices.length > 0, 20000);
    report.notes.push(`reply after press1: ${nxt ? (nxt.choices.length ? 'choices up' : 'next line playing') : 'nothing'}`);
    if (nxt && !nxt.choices.length) { await sleep(600); await press(page, kind, 'reply-press2', { waitChoices: true, settle: 300 }); }
}

async function runM05Ring(page) {
    // m05 seed: --set torres_print_collected=true. The game_loaded twin rings the Recruiter (early_threat) ~6 s after load.
    // Answer with a real click on the answer button, then two Space presses; take choices until the call ends.
    const sel = '[aria-label^="Answer call from"]';
    const ring = await page.waitForSelector(sel, { state: 'visible', timeout: 120000 }).catch(() => null);
    report.notes.push(ring ? `answer button found at ${rel()} ms` : 'no answer button within 120 s');
    if (!ring) return;
    await sleep(800);
    const pt = await page.evaluate((s) => { const b = document.querySelector(s); const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, sel);
    const postsBeforeAnswer = posts.length;
    await page.mouse.click(pt.x, pt.y);
    const open = await waitFor(page, s => s.open && s.n > 0, 30000);
    if (!open) throw new Error('the ringing call did not open after the answer click');
    report.callOpenedAt = rel();
    report.postsOnAnswer = posts.slice(postsBeforeAnswer).map(p => ({ t: p.t, npc: p.npc, len: p.len }));
    report.closeButton = await page.evaluate(() => { const e = document.querySelector('.call-end-button, .minigame-close, .close-button'); return e ? { cls: e.className, shown: e.offsetParent !== null } : null; });
    const ok = await twoPressBatch(page, 'key', 'ring', 'hint_m05ring');
    if (!ok) return;
    // finish the call normally: first choice each time until the phone closes (60 s per step, 8 steps)
    let steps = 0;
    for (; steps < 8; steps++) {
        const s = await waitFor(page, s2 => s2.choices.length > 0 || !s2.open, 60000);
        if (!s || !s.open) break;
        report.notes.push(`ring step ${steps}: choices ${s.choices.length}`);
        await clickChoice(page, 0);
        await sleep(1500);
        const lines = await waitFor(page, s2 => s2.choices.length > 0 || !s2.open, 60000);
        if (!lines || !lines.open) break;
    }
    const end = await page.evaluate(() => window.__test.getState().activeMinigame?.id || null);
    report.callEndedNormally = !end;
    report.notes.push(`call finished: activeMinigame=${end}, steps=${steps}`);
}

// A non-voiced text chat: open the phone, open a thread by clicking its contact, press Space once while lines arrive.
async function runTextChat(page) {
    const opened = await page.evaluate(() => window.__test.openInventoryItem('phone', { timeoutMs: 15000 })).then(r => ({ ok: r.ok, reason: r.reason || null }));
    report.notes.push(`phone open: ${JSON.stringify(opened)}`);
    await sleep(1000);
    report.contacts = await page.evaluate(() => [...document.querySelectorAll('.contact-item')].map(e => e.textContent.trim().replace(/\s+/g, ' ').slice(0, 60)));
    const idx = await page.evaluate(() => [...document.querySelectorAll('.contact-item')].findIndex(e => /HaX/.test(e.textContent)));
    if (idx < 0) throw new Error('no HaX contact in the list');
    const pt = await page.evaluate((i) => { const r = document.querySelectorAll('.contact-item')[i].getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, idx);
    await page.mouse.click(pt.x, pt.y);
    await sleep(1500);
    let s = await snap(page);
    report.textThreadOpened = { n: s.n, choices: s.choices, hint: s.hint };
    report.voicedPostsInThread = posts.length;
    // Take the first choice with a real click when there is one, so lines arrive with pauses, then press Space once mid-batch.
    // the longest answer first (the second choice), then Space at once and again 1 s later, while its lines are still arriving
    if (s.choices.length) { await clickChoice(page, s.choices.length > 1 ? 1 : 0); await sleep(150); }
    const before = await snap(page);
    await press(page, 'key', 'text-press1', { settle: 700, shot: 'text_after_space' });
    await press(page, 'key', 'text-press2', { settle: 700 });
    await sleep(4000);
    const fin = await snap(page);
    report.textFinal = { n: fin.n, choices: fin.choices.length, hint: fin.hint, playing: fin.playing, ttsPosts: posts.length };
    report.notes.push(`text chat lines before press: ${before.n}, after settle: ${fin.n}`);
}

const { browser, page } = await openGame();
try {
    report.preClear = await clearOverlays(page);
    await page.evaluate(() => { try { window.__test.throttleFps(20); } catch (e) {} });
    report.scenarioName = await page.evaluate(() => `${document.title} | ${(window.gameScenario?.scenario_name || window.gameScenario?.scenarioName || '')} | rooms: ${Object.keys(window.gameScenario.rooms).slice(0, 4).join(',')}`);
    if (CASE === 'm10keys') await runM10(page, 'key');
    else if (CASE === 'm10mouse') await runM10(page, 'mouse');
    else if (CASE === 'm05ring') await runM05Ring(page);
    else if (CASE === 'textchat') await runTextChat(page);
    else if (CASE === 'm05all') { await runM05Ring(page); await sleep(1500); await clearOverlays(page); await runTextChat(page); }
    else if (CASE === 'probe') {
        report.rooms = await page.evaluate(() => Object.keys(window.gameScenario.rooms));
        report.current = await page.evaluate(() => window.__test.getState().room);
        report.hasHandset = await page.evaluate(() => Object.keys(window.gameScenario.rooms).filter(id => { try { return JSON.stringify(window.__test.roomContents(id)).includes('duty_handset'); } catch (e) { return 'err'; } }));
        report.roomKeys = await page.evaluate(() => Object.keys(window.gameScenario.rooms[window.__test.getState().room]));
    }
    else report.notes.push(`unknown case ${CASE}`);
} catch (e) {
    report.error = mask(String(e).slice(0, 500));
    try { await page.screenshot({ path: `${OUT}/shots/${CASE}_error.png` }); } catch (e2) {}
} finally {
    report.ttsPosts = posts.length;
    report.posts = posts;
    fs.writeFileSync(`${OUT}/report-${CASE}-${gid}.json`, JSON.stringify(report, null, 1));
    console.log(JSON.stringify(report, null, 1));
    await browser.close();
}
