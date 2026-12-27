// Taking damage closes an open minigame (player-damage-interrupt.js).
// Run with: node --test test/js/player-damage-interrupt.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const src = join(here, '../../public/break_escape/js/systems/player-damage-interrupt.js');
const dir = mkdtempSync(join(tmpdir(), 'player-damage-interrupt-'));
writeFileSync(join(dir, 'interrupt.mjs'), readFileSync(src, 'utf8'));
const { closeMinigameOnDamage } = await import(pathToFileURL(join(dir, 'interrupt.mjs')).href);
globalThis.__interrupt = await import(pathToFileURL(join(dir, 'interrupt.mjs')).href);

// A framework whose endMinigame mirrors the real one: complete(false) -> endMinigame
function makeFramework(withMinigame = true) {
    const fw = { currentMinigame: null, ended: [], forced: 0 };
    fw.endMinigame = (success) => { fw.ended.push(success); fw.currentMinigame = null; };
    fw.forceCloseMinigame = () => { fw.forced++; fw.endMinigame(false); };
    if (withMinigame) {
        fw.currentMinigame = { complete(success) { fw.endMinigame(success); } };
    }
    return fw;
}

test('damage closes an open minigame as a failure and shows a notice', () => {
    const fw = makeFramework();
    const notes = [];
    const closed = closeMinigameOnDamage(10, { framework: fw, notify: (...a) => notes.push(a) });
    assert.equal(closed, true);
    assert.deepEqual(fw.ended, [false]);
    assert.equal(fw.currentMinigame, null);
    assert.equal(notes.length, 1);
    assert.match(notes[0][0], /attacked/i);
    assert.equal(notes[0][4]?.neverWait, true, 'attack advice never waits behind a panel opened after it');
});

test('no damage leaves the minigame open', () => {
    const fw = makeFramework();
    const notes = [];
    for (const amount of [0, -5, NaN, undefined, '10']) {
        assert.equal(closeMinigameOnDamage(amount, { framework: fw, notify: (...a) => notes.push(a) }), false);
    }
    assert.ok(fw.currentMinigame);
    assert.deepEqual(fw.ended, []);
    assert.equal(notes.length, 0);
});

test('damage with no minigame open is a no-op', () => {
    const fw = makeFramework(false);
    const notes = [];
    assert.equal(closeMinigameOnDamage(10, { framework: fw, notify: (...a) => notes.push(a) }), false);
    assert.deepEqual(fw.ended, []);
    assert.equal(notes.length, 0);
    assert.equal(closeMinigameOnDamage(10, { framework: null, notify: () => {} }), false);
});

test('a minigame already ending is not closed twice', () => {
    const fw = makeFramework();
    fw.currentMinigame._ending = true;
    assert.equal(closeMinigameOnDamage(10, { framework: fw, notify: () => {} }), false);
    assert.deepEqual(fw.ended, []);
});

test('falls back to forceCloseMinigame when complete() is missing or throws', () => {
    const fw = makeFramework();
    fw.currentMinigame = {};
    assert.equal(closeMinigameOnDamage(10, { framework: fw, notify: () => {} }), true);
    assert.equal(fw.forced, 1);

    const fw2 = makeFramework();
    fw2.currentMinigame = { complete() { throw new Error('boom'); } };
    const origErr = console.error; console.error = () => {};
    try { assert.equal(closeMinigameOnDamage(10, { framework: fw2, notify: () => {} }), true); }
    finally { console.error = origErr; }
    assert.equal(fw2.forced, 1);
});

// CF-F: the failure toasts stay quiet when the close came from damage.
test('minigameClosedByDamage is true just after a damage close, false later', async () => {
    const { minigameClosedByDamage } = await import(pathToFileURL(join(dir, 'interrupt.mjs')).href);
    const fw = makeFramework();
    closeMinigameOnDamage(5, { framework: fw, notify: () => {}, now: 1_000_000 });
    assert.equal(minigameClosedByDamage(1500, 1_000_500), true);
    assert.equal(minigameClosedByDamage(1500, 1_002_000), false);
});

test('lockpick failure toasts check minigameClosedByDamage', () => {
    const starters = readFileSync(join(here, '../../public/break_escape/js/systems/minigame-starters.js'), 'utf8');
    const unlock = readFileSync(join(here, '../../public/break_escape/js/systems/unlock-system.js'), 'utf8');
    // The starter no longer toasts (closing is not a failure; lockpick-close-toast.test.mjs),
    // so the one remaining toast, in unlock-system, carries the guard.
    assert.doesNotMatch(starters, /gameAlert\('Failed to pick the lock/);
    const i = unlock.indexOf("'Failed to pick the lock. Try again.'");
    assert.ok(i > 0, 'unlock-system: toast present');
    assert.match(unlock.slice(i - 200, i), /minigameClosedByDamage/, 'unlock-system: toast guarded');
});

// F2: the other failure toasts on close paths (wrong key, PIN, password) are guarded too.
test('key, PIN and password failure toasts check minigameClosedByDamage', () => {
    const starters = readFileSync(join(here, '../../public/break_escape/js/systems/minigame-starters.js'), 'utf8');
    for (const msg of ["'Wrong Key', lockedHintDuration(", '"Failed to enter correct PIN."', '"Failed to enter correct password."']) {
        const i = starters.indexOf(msg);
        assert.ok(i > 0, `${msg}: toast present`);
        assert.match(starters.slice(i - 220, i), /minigameClosedByDamage/, `${msg}: toast guarded`);
    }
});

// m07 U12 (2026-10-17): a hit leaves the phone open, so HaX's fight texts can be
// read. Attacks carry on (npc-attack-pause.test.mjs), so the phone is no shield.
test('a hit leaves the phone open, with an HP notice that every hit refreshes', async () => {
    const { PHONE_HIT_NOTICE_MS } = await import(pathToFileURL(join(dir, 'interrupt.mjs')).href);
    closeMinigameOnDamage(1, { framework: makeFramework(false) }); // a hit in the quiet window, as in a fight
    const fw = makeFramework();
    fw.currentMinigame._sceneType = 'phone-chat';
    fw.currentMinigame._openedInFight = true;
    fw.currentMinigame.params = {};
    // A stand-in toast column: notify() returns the toast element, as showNotification does
    const column = { children: [], removeChild(el) { this.children.splice(this.children.indexOf(el), 1); el.parentNode = null; } };
    const notes = [];
    const notify = (...a) => { notes.push(a); const el = { text: a[0], parentNode: column }; column.children.push(el); return el; };
    assert.equal(closeMinigameOnDamage(4, { framework: fw, notify, hp: 52, maxHP: 100 }), false);
    assert.ok(fw.currentMinigame, 'still open');
    assert.deepEqual(fw.ended, []);
    assert.equal(notes.length, 1);
    assert.match(notes[0][0], /You're being hit! HP 52\/100\. Close the phone \(Esc\) to fight back\./);
    assert.equal(notes[0][1], 'warning', 'warnings are not held behind an open minigame');
    assert.equal(notes[0][3], PHONE_HIT_NOTICE_MS);
    assert.equal(notes[0][4]?.neverWait, true, 'never waits behind a panel opened after it');
    assert.ok(PHONE_HIT_NOTICE_MS > 2000, 'outlasts the gap between hits (default cooldown 2 s)');
    // The next hit, a second later: a new notice with the new HP replaces the old one
    closeMinigameOnDamage(4, { framework: fw, notify, hp: 48, maxHP: 100 });
    assert.equal(notes.length, 2, 'not throttled');
    assert.equal(column.children.length, 1, 'one notice at a time');
    assert.match(column.children[0].text, /48\/100/);
    // A notify that holds the toast (returns null) doesn't break the next hit
    closeMinigameOnDamage(4, { framework: fw, notify: () => null, hp: 44, maxHP: 100 });
    assert.equal(column.children.length, 0, 'the last shown notice is removed');
    closeMinigameOnDamage(4, { framework: fw, notify, hp: 40, maxHP: 100 });
    assert.equal(column.children.length, 1);
});

// BE0 19 Dec: the toast alone was easy to miss while the phone was open, so a hit also shakes the
// phone frame and flashes a red edge; and a hit that leaves HP at or below 30% closes the phone.
function fakeDoc() {
    const made = [];
    const el = () => {
        const e = { style: {}, className: '', children: [], animations: [], attrs: {} };
        e.setAttribute = (k, v) => { e.attrs[k] = v; };
        e.remove = () => { e.removed = true; if (e.parent) e.parent.children.splice(e.parent.children.indexOf(e), 1); };
        e.animate = (frames, opts) => { e.animations.push({ frames, opts }); };
        e.appendChild = (c) => { c.parent = e; e.children.push(c); };
        e.querySelector = (sel) => e.children.find(c => sel === '.' + c.className) || null;
        return e;
    };
    return { createElement: () => { const e = el(); made.push(e); return e; }, made, el };
}

test('a hit with the phone open shakes the frame and flashes a red edge, on top of the toast', () => {
    closeMinigameOnDamage(1, { framework: makeFramework(false) }); // a hit in the quiet window, as in a fight
    const doc = fakeDoc();
    const fw = makeFramework();
    const frame = doc.el();
    const container = doc.el();
    fw.currentMinigame._sceneType = 'phone-chat';
    fw.currentMinigame._openedInFight = true;
    fw.currentMinigame.params = {};
    fw.currentMinigame.container = container;
    fw.currentMinigame.gameContainer = frame;
    const notes = [];
    const realDoc = globalThis.document;
    globalThis.document = doc;
    try {
        assert.equal(closeMinigameOnDamage(4, { framework: fw, notify: (...a) => { notes.push(a); return null; }, hp: 70, maxHP: 100 }), false);
        assert.ok(fw.currentMinigame, 'still open above 30%');
        assert.equal(notes.length, 1, 'toast still shown');
        const flash = container.children.find(c => c.className === 'phone-hit-flash');
        assert.ok(flash, 'red edge element added inside the phone window');
        assert.match(flash.style.cssText, /border:\s*8px solid #e0201c/);
        assert.match(flash.style.cssText, /border-radius:\s*0/, 'square edge, no radius');
        assert.match(flash.style.cssText, /pointer-events:none/, 'never eats a click');
        assert.equal(flash.animations.length, 1);
        assert.equal(frame.animations.length, 1, 'frame shake');
        assert.ok(frame.animations[0].frames.some(f => /translate\(-?[1-9]/.test(f.transform)), 'it moves');
        // A second hit replaces the flash rather than stacking
        closeMinigameOnDamage(4, { framework: fw, notify: () => null, hp: 66, maxHP: 100 });
        assert.equal(container.children.filter(c => c.className === 'phone-hit-flash' && !c.removed).length, 1);
    } finally { globalThis.document = realDoc; }
});

test('a hit that leaves the player at or below 30% HP closes the phone, saying why', () => {
    const { PHONE_CLOSE_HP_FRACTION } = globalThis.__interrupt;
    assert.equal(PHONE_CLOSE_HP_FRACTION, 0.3);
    for (const [hp, closes] of [[31, false], [30, true], [12, true], [1, true]]) {
        closeMinigameOnDamage(1, { framework: makeFramework(false) });
        const fw = makeFramework();
        fw.currentMinigame._sceneType = 'phone-chat';
        fw.currentMinigame._openedInFight = true;
        fw.currentMinigame.params = {};
        const notes = [];
        const got = closeMinigameOnDamage(5, { framework: fw, notify: (...a) => { notes.push(a); return null; }, hp, maxHP: 100 });
        assert.equal(got, closes, `hp ${hp}`);
        assert.deepEqual(fw.ended, closes ? [false] : [], `hp ${hp} closed through complete(false)`);
        if (closes) {
            assert.match(notes[0][0], new RegExp(`badly hurt.*HP ${hp}/100.*phone closed`), 'the toast says why');
            assert.equal(notes[0][4]?.neverWait, true, 'never waits behind a panel opened after it');
        } else {
            assert.match(notes[0][0], /Close the phone \(Esc\)/);
        }
    }
    // Scales with max HP: 3 of 10 is 30%
    const fw = makeFramework();
    fw.currentMinigame._sceneType = 'phone-chat';
    fw.currentMinigame._openedInFight = true;
    fw.currentMinigame.params = {};
    assert.equal(closeMinigameOnDamage(1, { framework: fw, notify: () => null, hp: 3, maxHP: 10 }), true);
    // Unknown HP never closes the phone by guess
    const fw2 = makeFramework();
    fw2.currentMinigame._sceneType = 'phone-chat';
    fw2.currentMinigame._openedInFight = true;
    fw2.currentMinigame.params = {};
    assert.equal(closeMinigameOnDamage(1, { framework: fw2, notify: () => null, playerHealth: null }), false);
});

test('a knockout or a phone cutscene still closes the phone', () => {
    const fw = makeFramework();
    fw.currentMinigame._sceneType = 'phone-chat';
    fw.currentMinigame.params = {};
    assert.equal(closeMinigameOnDamage(10, { framework: fw, notify: () => {}, ko: true }), true);
    assert.deepEqual(fw.ended, [false]);

    const fw2 = makeFramework();
    fw2.currentMinigame._sceneType = 'phone-chat';
    fw2.currentMinigame.params = { cutscene: true };
    assert.equal(closeMinigameOnDamage(10, { framework: fw2, notify: () => {} }), true);
});

// m04 fix round 3 (game 25873): a locked reader under a hunter's hits closed on every hit (a hit about
// each second, a pick plus an 800 ms scan to do), so the player was KO'd at the door from 100 HP.
// What happens now: an attack already in flight can land while the reader is open and it stays open
// (HP notice); no new attack starts while it is open (minigameBlocksAttacks, npc-attack-guard.test.mjs);
// a knockout closes it.
test('a hit leaves the fingerprint reader open, with an HP notice; a knockout still closes it', () => {
    const fw = makeFramework();
    fw.currentMinigame._sceneType = 'fingerprint-reader';
    const notes = [];
    assert.equal(closeMinigameOnDamage(5, { framework: fw, notify: (...a) => notes.push(a), hp: 85, maxHP: 100 }), false);
    assert.ok(fw.currentMinigame, 'still open');
    assert.deepEqual(fw.ended, []);
    assert.equal(notes.length, 1);
    assert.match(notes[0][0], /You're being hit! HP 85\/100\. Keep going, or step away \(Esc\) to fight back\./);
    assert.equal(notes[0][1], 'warning');
    // Other minigames still close on a hit (a lockpick, a keypad)
    const fw2 = makeFramework();
    fw2.currentMinigame._sceneType = 'lockpicking';
    assert.equal(closeMinigameOnDamage(5, { framework: fw2, notify: () => {} }), true);
    // The knockout hit closes the reader
    assert.equal(closeMinigameOnDamage(5, { framework: fw, notify: () => {}, ko: true }), true);
    assert.deepEqual(fw.ended, [false]);
    assert.equal(fw.currentMinigame, null, 'closed by the knockout');
});

test('a hit on the open reader is not a damage close: minigameClosedByDamage stays false', async () => {
    const { minigameClosedByDamage } = await import(pathToFileURL(join(dir, 'interrupt.mjs')).href);
    const fw = makeFramework();
    fw.currentMinigame._sceneType = 'fingerprint-reader';
    const now = Date.now() + 10 * 60 * 1000; // well clear of any earlier test's close
    assert.equal(closeMinigameOnDamage(5, { framework: fw, notify: () => {}, now }), false);
    assert.equal(minigameClosedByDamage(1500, now + 1), false);
});

test('a reader that takes no hit raises no notice: dismissPhoneHitNotice finds nothing to take down', async () => {
    const { dismissPhoneHitNotice } = await import(pathToFileURL(join(dir, 'interrupt.mjs')).href);
    dismissPhoneHitNotice(); // clear any notice an earlier test left
    const fw = makeFramework();
    fw.currentMinigame._sceneType = 'fingerprint-reader';
    const notes = [];
    assert.equal(closeMinigameOnDamage(0, { framework: fw, notify: (...a) => notes.push(a) }), false);
    assert.equal(notes.length, 0);
    assert.equal(dismissPhoneHitNotice(), false);
});

test('player-health tells the interrupt when a hit is a knockout', () => {
    const src = readFileSync(join(here, '../../public/break_escape/js/systems/player-health.js'), 'utf8');
    assert.match(src, /closeMinigameOnDamage\(amount, \{ ko: state\.currentHP <= 0, attackerId: source\?\.npcId \}\)/);
});

// ---- A2c: the hit stamp the phone ringer reads (plan 2.3 rows 16, 22, 26) ----------------------

test('every hit is stamped on the performance clock, with or without a minigame open; playerHitWithin reads it', async () => {
    const { lastPlayerHitAt, playerHitWithin } = await import(pathToFileURL(join(dir, 'interrupt.mjs')).href);
    closeMinigameOnDamage(5, { framework: makeFramework(false), perfNow: 10000 });
    assert.equal(lastPlayerHitAt(), 10000, 'stamped with no minigame open');
    assert.equal(playerHitWithin(4000, 13999), true);
    assert.equal(playerHitWithin(4000, 14000), false);
    assert.equal(playerHitWithin(4000, 9000), false, 'a stamp ahead of the clock is not a hit');
    closeMinigameOnDamage(0, { framework: makeFramework(false), perfNow: 20000 });
    assert.equal(lastPlayerHitAt(), 10000, 'no damage, no stamp');
});

test('the hit is stamped before a forced call is closed, so the ringer sees it inside the close', () => {
    const fw = { currentMinigame: null, ended: [] };
    let seen = null;
    fw.currentMinigame = {
        _sceneType: 'phone-chat', params: { disableClose: true },
        complete() { seen = lastSeen(); fw.currentMinigame = null; },
    };
    let lastSeen = () => null;
    return import(pathToFileURL(join(dir, 'interrupt.mjs')).href).then(({ lastPlayerHitAt }) => {
        lastSeen = lastPlayerHitAt;
        closeMinigameOnDamage(5, { framework: fw, notify: () => {}, perfNow: 31000 });
        assert.equal(seen, 31000);
    });
});

// ---- First hit closes the phone (m09 PX postmerge238, 20 Dec 2026) -------------------------------

function phoneFw(params = {}, inFight = false) {
    const fw = makeFramework();
    fw.currentMinigame._sceneType = 'phone-chat';
    fw.currentMinigame.params = params;
    fw.currentMinigame._openedInFight = inFight;   // recorded when it opened (noteMinigameOpened)
    return fw;
}
function panelFw(callParams, inFight = false) {
    const fw = makeFramework();
    fw.currentMinigame._openedInFight = inFight;
    fw.currentMinigame._sceneType = 'notes';
    fw.currentMinigame.params = { returnTo: { sceneType: 'phone-chat', onOwnClose: true, _parentParams: callParams } };
    return fw;
}
const quiet = (ms) => ({ framework: makeFramework(false), perfNow: ms });

test('the first hit of a fight closes an open phone chat, with the under-attack notice', () => {
    const { COMBAT_QUIET_MS } = globalThis.__interrupt;
    closeMinigameOnDamage(1, quiet(100000));            // an earlier fight
    const t = 100000 + COMBAT_QUIET_MS + 1;
    const fw = phoneFw();
    const notes = [];
    assert.equal(closeMinigameOnDamage(4, { framework: fw, notify: (...a) => { notes.push(a); return null; }, hp: 96, maxHP: 100, perfNow: t }), true);
    assert.deepEqual(fw.ended, [false], 'closed through complete(false)');
    assert.equal(notes.length, 1);
    assert.equal(notes[0][0], "You're under attack! HP 96/100. The phone closed so you can fight or run.");
    assert.equal(notes[0][1], 'warning');
});

test('on a short sideways phone the notice is short and whole; upright and desktop keep the long one', () => {
    const { COMBAT_QUIET_MS } = globalThis.__interrupt;
    let t = 5000000;
    for (const [sideways, short] of [[true, true], [false, false], [undefined, false]]) {
        t += COMBAT_QUIET_MS + 1;
        closeMinigameOnDamage(1, quiet(t));
        t += COMBAT_QUIET_MS + 1;
        const notes = [];
        closeMinigameOnDamage(4, { framework: phoneFw(), notify: (...a) => { notes.push(a); return null; }, hp: 96, maxHP: 100, perfNow: t,
            win: { __hudLanes: { lanes: { sideways } } } });
        if (short) {
            assert.equal(notes[0][0], "You're under attack! Fight or run.", `sideways ${sideways}`);
            assert.equal(notes[0][4].whole, true);
        } else assert.match(notes[0][0], /The phone closed so you can fight or run/, `sideways ${sideways}`);
    }
});

test('a chat cut by the hit: the short sideways notice still says it comes back', () => {
    const { COMBAT_QUIET_MS } = globalThis.__interrupt;
    const t = 9000000 + COMBAT_QUIET_MS;
    closeMinigameOnDamage(1, quiet(t));
    const notes = [];
    closeMinigameOnDamage(4, { framework: phoneFw(), notify: (...a) => { notes.push(a); return null; }, hp: 96, maxHP: 100, perfNow: t + COMBAT_QUIET_MS + 1,
        npcManager: { holdChatCutByDamage: () => true }, win: { __hudLanes: { lanes: { sideways: true } } } });
    assert.equal(notes[0][0], "You're under attack! Fight or run. The chat comes back after the fight.");
    assert.equal(notes[0][4].whole, true);
});

test('the very first hit of a session closes the phone too', async () => {
    // A fresh copy of the module has no earlier hit stamp
    const fresh = join(dir, 'fresh.mjs');
    writeFileSync(fresh, readFileSync(src, 'utf8'));
    const m = await import(pathToFileURL(fresh).href + '?fresh');
    const fw = phoneFw();
    assert.equal(m.closeMinigameOnDamage(4, { framework: fw, notify: () => null, hp: 90, maxHP: 100, perfNow: 500 }), true);
    assert.deepEqual(fw.ended, [false]);
});

test('a phone opened in peace closes on the first hit; one opened mid-fight stays open on every later hit, slow hitter included', () => {
    const { COMBAT_QUIET_MS, noteMinigameOpened } = globalThis.__interrupt;
    // Opened in peace: no hit in the window
    const peace = { _sceneType: 'phone-chat' };
    assert.equal(noteMinigameOpened(peace, 800000), false);
    assert.equal(peace._openedInFight, false);
    // A hit, then the player reopens the phone within the window: opened in a fight
    closeMinigameOnDamage(4, { framework: makeFramework(false), perfNow: 800000 });
    const mid = { _sceneType: 'phone-chat' };
    assert.equal(noteMinigameOpened(mid, 800000 + COMBAT_QUIET_MS - 1), true);
    assert.equal(noteMinigameOpened({}, 800000 + COMBAT_QUIET_MS), false, 'a quiet gap of COMBAT_QUIET_MS is peace again');
    // A slow hitter (3200 ms cooldown plus jitter, one hit about every 5 s): the phone stays open on each
    let t = 800000 + COMBAT_QUIET_MS - 1;
    for (const gap of [3200, 3700, 5200, 9000]) {
        t += gap;
        const fw = phoneFw();
        fw.currentMinigame._openedInFight = true;
        const notes = [];
        assert.equal(closeMinigameOnDamage(4, { framework: fw, notify: (...a) => { notes.push(a); return null; }, hp: 92, maxHP: 100, perfNow: t }), false, `gap ${gap}`);
        assert.deepEqual(fw.ended, [], 'still open');
        assert.match(notes[0][0], /You're being hit! HP 92\/100\. Close the phone \(Esc\) to fight back\./);
    }
    // Opened in peace, the first hit closes it whatever came before
    const calm = phoneFw();
    const cn = [];
    assert.equal(closeMinigameOnDamage(4, { framework: calm, notify: (...a) => { cn.push(a); return null; }, hp: 88, maxHP: 100, perfNow: t + 100 }), true);
    assert.deepEqual(calm.ended, [false]);
    assert.match(cn[0][0], /You're under attack!/);
    // A minigame the opener hook never saw counts as opened in peace
    const unseen = phoneFw();
    delete unseen.currentMinigame._openedInFight;
    assert.equal(closeMinigameOnDamage(4, { framework: unseen, notify: () => null, perfNow: t + 200 }), true);
});

test('the first hit removes a showing phone hit notice before the under-attack one', () => {
    const { COMBAT_QUIET_MS } = globalThis.__interrupt;
    closeMinigameOnDamage(1, quiet(300000));
    const column = { children: [], removeChild(el) { this.children.splice(this.children.indexOf(el), 1); el.parentNode = null; } };
    const notify = (...a) => { const el = { text: a[0], parentNode: column, shown: true, classList: { remove() { el.shown = false; } } }; column.children.push(el); return el; };
    // A held hit leaves a notice up (a hit within the window, phone open)
    closeMinigameOnDamage(1, quiet(300000 + COMBAT_QUIET_MS + 5));
    closeMinigameOnDamage(4, { framework: phoneFw({}, true), notify, hp: 80, maxHP: 100, perfNow: 300000 + COMBAT_QUIET_MS + 1000 });
    assert.equal(column.children.length, 1);
    assert.match(column.children[0].text, /being hit/);
    const shown = column.children[0];
    // A new fight starts after a quiet gap: the old notice is dismissed (slides out), the new one shows
    closeMinigameOnDamage(4, { framework: phoneFw(), notify, hp: 76, maxHP: 100, perfNow: 300000 + 3 * COMBAT_QUIET_MS });
    assert.ok(column.children.some(c => /under attack/.test(c.text)));
    assert.equal(shown.shown, false, 'the old phone notice was dismissed first');
});

test('a panel (Notepad or Casebook) over a call closes the whole phone on the first hit, saying so', () => {
    const { COMBAT_QUIET_MS } = globalThis.__interrupt;
    closeMinigameOnDamage(1, quiet(400000));
    const fw = panelFw({ ringerCall: { id: 'c' } });
    const closes = [];
    fw.currentMinigame.complete = function (s) { closes.push({ s, own: this.closedByPlayer === true }); fw.currentMinigame = null; };
    const notes = [];
    const r = closeMinigameOnDamage(4, { framework: fw, notify: (...a) => { notes.push(a); return null; }, hp: 90, maxHP: 100, perfNow: 400000 + COMBAT_QUIET_MS + 1 });
    assert.equal(r, true);
    assert.deepEqual(closes, [{ s: false, own: false }], 'a normal close: the call does not come straight back');
    assert.match(notes[0][0], /You're under attack! HP 90\/100\. The phone closed/);
});

test('a phone cutscene is not closed by the first hit (nor given the phone notice)', () => {
    const { COMBAT_QUIET_MS } = globalThis.__interrupt;
    closeMinigameOnDamage(1, quiet(500000));
    // Existing behaviour for a cutscene: it takes the normal close with "You were attacked!"
    const fw = phoneFw({ cutscene: true });
    const notes = [];
    closeMinigameOnDamage(4, { framework: fw, notify: (...a) => { notes.push(a); return null; }, hp: 90, maxHP: 100, perfNow: 500000 + COMBAT_QUIET_MS + 1 });
    assert.equal(notes[0][0], 'You were attacked! Get clear first.');
    assert.doesNotMatch(notes[0][0], /under attack/);
    // A panel over a cutscene call: not given the under-attack notice either
    const p = panelFw({ ringerCall: { id: 'c' }, cutscene: true });
    const pn = [];
    closeMinigameOnDamage(4, { framework: p, notify: (...a) => { pn.push(a); return null; }, hp: 90, maxHP: 100, perfNow: 500000 + 3 * COMBAT_QUIET_MS });
    assert.doesNotMatch(pn[0]?.[0] ?? '', /under attack/);
});

test('the low-HP, KO and forced-call closes are unchanged on a first hit and a later hit', () => {
    const { COMBAT_QUIET_MS } = globalThis.__interrupt;
    closeMinigameOnDamage(1, quiet(600000));
    let t = 600000 + COMBAT_QUIET_MS + 1;
    // Low HP on a first hit: still the badly-hurt notice
    const low = phoneFw(); const ln = [];
    closeMinigameOnDamage(5, { framework: low, notify: (...a) => { ln.push(a); return null; }, hp: 20, maxHP: 100, perfNow: t });
    assert.deepEqual(low.ended, [false]);
    assert.match(ln[0][0], /badly hurt! HP 20\/100/);
    // Low HP on a later hit: same
    const low2 = phoneFw(); const ln2 = [];
    closeMinigameOnDamage(5, { framework: low2, notify: (...a) => { ln2.push(a); return null; }, hp: 15, maxHP: 100, perfNow: t + 1000 });
    assert.deepEqual(low2.ended, [false]);
    assert.match(ln2[0][0], /badly hurt! HP 15\/100/);
    // KO, first or later: closes, plain notice
    const ko = phoneFw(); const kn = [];
    closeMinigameOnDamage(50, { framework: ko, notify: (...a) => { kn.push(a); return null; }, ko: true, perfNow: t + 2000 });
    assert.deepEqual(ko.ended, [false]);
    assert.equal(kn[0][0], 'You were attacked!', 'a knock-out is not told to get clear');
    // A forced call closes on a later hit (and on a first hit)
    const forced = phoneFw({ disableClose: true });
    assert.equal(closeMinigameOnDamage(5, { framework: forced, notify: () => null, hp: 90, maxHP: 100, perfNow: t + 3000 }), true);
    assert.deepEqual(forced.ended, [false]);
    const forced2 = phoneFw({ disableClose: true });
    assert.equal(closeMinigameOnDamage(5, { framework: forced2, notify: () => null, hp: 90, maxHP: 100, perfNow: t + 3 * COMBAT_QUIET_MS }), true);
    assert.deepEqual(forced2.ended, [false]);
});

test('a non-phone minigame is unaffected by the first-hit rule (the fingerprint reader stays open)', () => {
    const { COMBAT_QUIET_MS } = globalThis.__interrupt;
    closeMinigameOnDamage(1, quiet(700000));
    const fw = makeFramework();
    fw.currentMinigame._sceneType = 'fingerprint-reader';
    assert.equal(closeMinigameOnDamage(4, { framework: fw, notify: () => null, hp: 90, maxHP: 100, perfNow: 700000 + COMBAT_QUIET_MS + 1 }), false);
    assert.deepEqual(fw.ended, []);
});

test('m1: a phone opened mid-fight and left open closes on the first hit of a later fight (the record expires)', () => {
    const { COMBAT_QUIET_MS, OPENED_IN_FIGHT_EXPIRY_MS } = globalThis.__interrupt;
    assert.equal(OPENED_IN_FIGHT_EXPIRY_MS, COMBAT_QUIET_MS * 2.5);
    const base = 900000;
    // A fight: hits keep a mid-fight phone open
    closeMinigameOnDamage(4, { framework: makeFramework(false), perfNow: base });
    const fw = phoneFw({}, true);
    assert.equal(closeMinigameOnDamage(4, { framework: fw, notify: () => null, hp: 90, maxHP: 100, perfNow: base + 3000 }), false);
    assert.deepEqual(fw.ended, []);
    // 9 s after that hit: still the same fight
    assert.equal(closeMinigameOnDamage(4, { framework: fw, notify: () => null, hp: 86, maxHP: 100, perfNow: base + 3000 + 9000 }), false);
    // The next hit lands more than 10 s later: a new fight, the left-open phone closes, saying so
    const notes = [];
    const last = base + 12000 + OPENED_IN_FIGHT_EXPIRY_MS;
    assert.equal(closeMinigameOnDamage(4, { framework: fw, notify: (...a) => { notes.push(a); return null; }, hp: 82, maxHP: 100, perfNow: last }), true);
    assert.deepEqual(fw.ended, [false]);
    assert.match(notes[0][0], /You're under attack!/);
});

test('the hit tells the ringer (noteHitCut) just before it closes a ringer call, and only then', () => {
    let calls = 0; let order = [];
    const phoneRinger = { noteHitCut() { calls++; order.push('latch'); } };
    const fw = phoneFw({ ringerCall: { id: 'c' } });
    fw.currentMinigame.complete = function () { order.push('close'); fw.currentMinigame = null; };
    closeMinigameOnDamage(4, { framework: fw, notify: () => null, hp: 90, maxHP: 100, perfNow: 950000, phoneRinger });
    assert.deepEqual(order, ['latch', 'close']);
    // An ordinary text thread, or a phone kept open by an earlier fight, does not set it
    const plain = phoneFw({});
    closeMinigameOnDamage(4, { framework: plain, notify: () => null, hp: 90, maxHP: 100, perfNow: 951000, phoneRinger });
    const kept = phoneFw({ ringerCall: { id: 'c' } }, true);
    closeMinigameOnDamage(4, { framework: kept, notify: () => null, hp: 90, maxHP: 100, perfNow: 952000, phoneRinger });
    assert.equal(calls, 1);
    // A panel over a ringer call that the hit closes also tells it
    const panel = panelFw({ ringerCall: { id: 'c' } });
    panel.currentMinigame.complete = function () { panel.currentMinigame = null; };
    closeMinigameOnDamage(4, { framework: panel, notify: () => null, hp: 90, maxHP: 100, perfNow: 970000, phoneRinger });
    assert.equal(calls, 2);
});

test('m3: MinigameFramework.startMinigame calls window.noteMinigameOpened (without it every phone closes on every hit)', () => {
    const mm = readFileSync(join(here, '..', '..', 'public', 'break_escape', 'js', 'minigames', 'framework', 'minigame-manager.js'), 'utf8');
    const start = mm.indexOf('startMinigame(sceneType');
    assert.ok(start > 0, 'startMinigame exists');
    const hook = mm.indexOf('window.noteMinigameOpened?.(this.currentMinigame)', start);
    assert.ok(hook > start, 'the opener hook is called in startMinigame');
    assert.ok(mm.indexOf('this.currentMinigame = new MinigameClass', start) < hook, 'after the minigame instance is created');
});

// Phone sweep 4: a touch phone has no Esc key, so neither held notice names it
test('on a touch-first device the held hit notices leave out (Esc)', () => {
    const cases = [['phone-chat', 'Close the phone to fight back.'],
        ['fingerprint-reader', 'Keep going, or step away to fight back.']];
    for (const [sceneType, advice] of cases) {
        for (const touchDeps of [{ touch: true }, { tutorial: { touchFirst: true } }]) {
            const fw = makeFramework();
            fw.currentMinigame._sceneType = sceneType;
            fw.currentMinigame._openedInFight = true;
            fw.currentMinigame.params = {};
            const notes = [];
            closeMinigameOnDamage(5, { framework: fw, notify: (...a) => notes.push(a), hp: 85, maxHP: 100, ...touchDeps });
            assert.equal(notes[0][0], `You're being hit! HP 85/100. ${advice}`);
        }
    }
});
