// noticeStyle: the pure helper (which objects count as written, object beats scenario, invalid
// values), the examine startExamine pass-through, gameDisplay's options.className, and author
// HTML staying text. Run with: node test/js/notice-style.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'notice-style-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const f of ['systems/notice-style.js', 'systems/examine.js', 'systems/forced-minigame-guard.js', 'systems/notifications.js',
    'ui/modal-stack.js', 'utils/display-dashes.js', 'utils/aim-closed-by-skip.js', 'utils/overlay-open.js', 'ui/objectives-panel.js', 'ui/hud-lanes.js']) {
    mkdirSync(dirname(join(dir, f)), { recursive: true });
    writeFileSync(join(dir, f), readFileSync(join(js, f), 'utf8'));
}
const load = (f) => import(pathToFileURL(join(dir, f)).href);
const { isWrittenObject, noteNoticeStyle, observationNoticeStyle, noticeClass, normaliseNoticeStyle } = await load('systems/notice-style.js');

const dom = new JSDOM('<!doctype html><html><body></body></html>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const { gameDisplay } = await load('systems/notifications.js');
const { startExamine, observationNoticeClass } = await load('systems/examine.js');

test('written and posted things count; devices and solid things do not', () => {
    for (const n of ['notice_board1', 'hq_poster_postit', 'clipboard_chart1', 'wet_floor_sign',
        'qr_card', 'lw_guest_card', 'technique_card', 'uni_doorcard1', 'notes4', 'lw_evac_plan1', 'm10_map_board1']) {
        assert.equal(isWrittenObject(n, null), true, n);
    }
    for (const n of ['whiteboard1', 'chalkboard', 'chalkboard5', 'plaque1', 'keycard', 'pc1_locked_note', 'm01_paper_tray1', 'leaflet_holder1', 'hce_chart_screen1',
        'helpdesk_form', 'paper_shredder1', 'rfid_tag', 'visitor_tag', 'access_card', 'sim_card', 'bank_card', 'id_card', 'banknote', 'safe1']) {
        assert.equal(isWrittenObject(n, null), false, n);
    }
    assert.equal(isWrittenObject('coverage_decision_form', 'pc12'), false, 'a PC is a PC whatever its type says');
    assert.equal(isWrittenObject('generic', '/break_escape/assets/objects/notice_board1.png?v=2'), true, 'an image path');
});

test('the object beats the scenario, and invalid values are as if unset', () => {
    const poster = { type: 'poster' };
    assert.equal(observationNoticeStyle(poster, {}), 'paper');
    assert.equal(observationNoticeStyle(poster, { noticeStyle: 'aged' }), 'aged');
    assert.equal(observationNoticeStyle({ ...poster, noticeStyle: 'panel' }, { noticeStyle: 'aged' }), 'panel');
    assert.equal(observationNoticeStyle({ type: 'plaque1' }, { noticeStyle: 'aged' }), 'panel', 'a scenario default never papers a plain object');
    assert.equal(observationNoticeStyle({ type: 'plaque1', noticeStyle: 'paper' }, {}), 'paper', 'an object override does');
    assert.equal(noteNoticeStyle({ noticeStyle: 'aged' }, { noticeStyle: 'notepad' }), 'aged');
    assert.equal(noteNoticeStyle({}, { noticeStyle: 'panel' }), 'notepad');
    assert.equal(noteNoticeStyle(null, null), 'paper');
    for (const bad of ['', 'parchment', 7, true, null, {}, ['aged'], '__proto__', 'constructor', '"><img>']) {
        assert.equal(normaliseNoticeStyle(bad), null, String(bad));
        assert.equal(noteNoticeStyle({ noticeStyle: bad }, { noticeStyle: 'aged' }), 'aged');
        assert.equal(observationNoticeStyle({ ...poster, noticeStyle: bad }, { noticeStyle: bad }), 'paper');
    }
    assert.equal(normaliseNoticeStyle(' Aged '), 'aged');
    assert.deepEqual(['paper', 'aged', 'notepad', 'panel', 'x'].map(noticeClass), ['notice-paper', 'notice-aged', '', '', '']);
});

test('examine and the popup get the same decision', () => {
    const started = [];
    const framework = { registeredScenes: { examine: class {} }, startMinigame: (t, c, p) => started.push(p) };
    const sprite = { scenarioData: { name: 'Poster', type: 'poster' }, texture: { key: 'hq_poster_postit' } };
    assert.equal(startExamine(sprite, { observations: 'x' }, { framework, displayScale: 2, scenario: { noticeStyle: 'aged' } }), true);
    assert.equal(started[0].noticeStyle, 'aged');
    assert.equal(observationNoticeClass(sprite.scenarioData, sprite, { noticeStyle: 'aged' }), 'notice-aged');
    assert.equal(observationNoticeClass({ type: 'plaque1' }, { texture: { key: 'plaque1' } }, {}), '');
});

test('gameDisplay adds options.className to the dialog and ignores anything that is not a string', async () => {
    let n = 0;
    const open = (className) => {
        gameDisplay(`m ${++n}`, 't', { html: true, className });
        const all = document.querySelectorAll('.game-display-dialog');
        return all[all.length - 1];
    };
    assert.ok(open('notice-aged  extra').classList.contains('notice-aged'));
    for (const bad of [undefined, null, 5, ['notice-aged'], { toString: () => 'x' }, '', '   ']) {
        assert.equal(open(bad).className, 'game-confirm-dialog game-display-dialog', String(bad));
    }
    const hostile = open('"><img src=x onerror=alert(1)> notice-paper');
    assert.ok(hostile.classList.contains('notice-paper'));
    assert.equal(document.querySelector('img'), null, 'class names are never markup');
});

test('plain-mode text with HTML stays text on paper', () => {
    gameDisplay('<b>bold</b> <img src=x>', '<i>t</i>', { className: 'notice-paper' });
    const all = document.querySelectorAll('.game-display-dialog');
    const d = all[all.length - 1];
    assert.equal(d.querySelector('b, i, img'), null);
    assert.ok(d.textContent.includes('<b>bold</b>'));
});
