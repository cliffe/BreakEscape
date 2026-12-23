// Phone sweeps 3 and 3b: faults P55 to P61. CSS rules are read from their files with comments stripped.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = (f) => readFileSync(new URL(`../../public/break_escape/css/${f}`, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const bodies = (src, sel) => [...src.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => m[1].trim() === sel).map((m) => m[2]);
const px = (body, prop) => Number(new RegExp(`(?:^|[;\\s])${prop}:\\s*(\\d+)px`).exec(body)?.[1] ?? 0);
const lum = (hex) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

test('P55: the whole "How to use" row is the button, 40px tall, and the box keeps its look', () => {
    const src = css('scanner-panel.css');
    const box = bodies(src, '.scanner-panel .scan-instructions')[0];
    const sum = bodies(src, '.scanner-panel .scan-instructions summary')[0];
    assert.ok(px(sum, 'min-height') >= 40);
    const pad = /padding:\s*([^;]+)/.exec(box)[1].trim();
    assert.equal(/padding:\s*([^;]+)/.exec(sum)[1].trim(), pad, 'the summary takes the box padding');
    assert.equal(/margin:\s*([^;]+)/.exec(sum)[1].trim(), pad.split(' ').map((v) => `-${v}`).join(' '), 'and gives it back as margin');
});

test('P56: dusting option rows are 40px on a short screen, except the dust step that needs the room', () => {
    const src = css('dusting.css');
    assert.ok(px(bodies(src, '.dusting-short .dusting-options label')[0], 'min-height') >= 40);
});

test('P57: the board notices read on cork and cream, and follow the dark skin', () => {
    const src = css('intel-board-deduction.css');
    const paper = bodies(src, '.ded-root .se-notice')[0];
    const bg = /background:\s*(#\w{6})/.exec(paper)[1];
    const ink = /(?:^|[;\s])color:\s*(#\w{6})/.exec(paper)[1];
    assert.ok(ratio(ink, bg) >= 4.5, `${ink} on ${bg}`);
    const dark = bodies(src, '.ded-root[data-skin="safetynet"] .se-notice')[0];
    assert.match(dark, /background:\s*var\(--ded-sk-raised\)/);
    assert.match(dark, /color:\s*var\(--ded-sk-text\)/);
});

test('P58: the scroll chevron is a 40px target', () => {
    const cue = bodies(css('intel-board-deduction.css'), '.ded-root .ded-more-cue').find((b) => /position:\s*absolute/.test(b));
    assert.ok(px(cue, 'height') >= 40 && px(cue, 'width') >= 40);
});

// ── Sweep 3b ────────────────────────────────────────────────────────────────

const minigame = (f) => readFileSync(new URL(`../../public/break_escape/js/minigames/${f}`, import.meta.url), 'utf8');
/** A class method's source as a plain function, without loading the engine modules its file imports. */
const method = (src, name, args) => {
    const start = src.search(new RegExp(`^ {4}${name}\\(`, 'm'));
    assert.ok(start >= 0, `${name} exists`);
    const open = src.indexOf('{', start);
    return new Function(...args, src.slice(open + 1, src.indexOf('\n    }\n', open)));
};

test('P59: the chain graph scrolls its open node into view, and leaves a visible one alone', () => {
    const show = method(minigame('blockchain-explorer/blockchain-explorer-minigame.js'), '_showCurrentNode', ['pane']);
    const rect = (left, top, w, h) => ({ left, top, right: left + w, bottom: top + h, width: w, height: h });
    const pane = (node, box = rect(26, 112, 314, 203)) => ({
        scrollTop: 0, scrollLeft: 0, getBoundingClientRect: () => box,
        querySelector: (s) => (node && s === '.bce-gnode-active' ? { getBoundingClientRect: () => node } : null),
    });
    const hidden = pane(rect(226, 339, 130, 40));
    show(hidden);
    assert.equal(hidden.scrollTop, 145.5, 'centred from below the fold');
    assert.equal(hidden.scrollLeft, 108);
    const seen = pane(rect(60, 150, 130, 40));
    show(seen);
    assert.deepEqual([seen.scrollTop, seen.scrollLeft], [0, 0]);
    const unsized = pane(rect(0, 0, 0, 0), rect(0, 0, 0, 0));
    show(unsized);
    assert.deepEqual([unsized.scrollTop, unsized.scrollLeft], [0, 0], 'no size yet: nothing to measure');
    show(pane(null));
});

test('P60: a risk marker carries a 44px unseen tap area, under the triangle', () => {
    const make = method(minigame('network-segmentation-map/network-segmentation-map-minigame.js'), '_svgWarning', ['svg', 'ns', 'x', 'y']);
    const el = (tag) => ({ tag, attrs: {}, kids: [], style: {}, classList: { add() {} }, setAttribute(k, v) { this.attrs[k] = v; }, appendChild(k) { this.kids.push(k); return k; } });
    const had = globalThis.document;
    globalThis.document = { createElementNS: (_n, t) => el(t) };
    try {
        const svg = el('svg');
        const g = make.call({}, svg, 'ns', 100, 50) ?? svg.kids[0];
        const pad = g.kids[0];
        assert.equal(pad.tag, 'rect');
        assert.ok(pad.attrs.width >= 44 && pad.attrs.height >= 44);
        assert.equal(pad.attrs.fill, 'transparent', 'painted, so it takes the tap; "none" would not');
        assert.ok(pad.attrs.x + pad.attrs.width / 2 === 100, 'centred on the marker');
    } finally { globalThis.document = had; }
});

test('P61: the stacked consequence panel stays in view while the map pans', () => {
    const src = css('network-segmentation-map-minigame.css');
    const narrow = src.slice(src.indexOf('@media (max-width: 1180px)'));
    const body = bodies(narrow.slice(narrow.indexOf('{') + 1), '.nsm-body')[0];
    const panel = bodies(narrow.slice(narrow.indexOf('{') + 1), '.nsm-consequence-panel')[0];
    assert.match(body, /container-type:\s*inline-size/);
    assert.match(body, /minmax\(100%,\s*max-content\)/, 'the column is as wide as the map, so sticky has room to slide');
    assert.match(panel, /position:\s*sticky/);
    assert.match(panel, /left:\s*0/);
    assert.match(panel, /width:\s*100cqw/);
});

test('P62: the kiosk title wraps on an upright phone instead of being cut', () => {
    assert.match(css('episode-runner.css'), /@media \(max-width: 480px\) \{\s*\.epr-kiosk-cap \{\s*white-space: normal/);
});

test('the phone\'s own notice keeps off the replies: top of the messages in a conversation, the foot elsewhere', () => {
    const show = method(minigame('phone-chat/phone-chat-ui.js'), 'showNotification', ['message', 'type', 'duration']);
    const had = [globalThis.document, globalThis.setTimeout];
    const run = (currentView, height) => {
        let made;
        const host = { getBoundingClientRect: () => ({ top: 30 }), appendChild(n) { made = n; } };
        globalThis.document = { createElement: () => ({ style: {}, classList: { add() {} }, remove() {} }) };
        globalThis.setTimeout = () => 0;
        try {
            show.call({ currentView, container: { querySelector: () => host },
                elements: { messagesContainer: { getBoundingClientRect: () => ({ top: 170, height }) } } }, 'Received: Catalogue', 'success', 2000);
        } finally { [globalThis.document, globalThis.setTimeout] = had; }
        return made;
    };
    const chat = run('conversation', 450);
    assert.deepEqual([chat.style.top, chat.style.bottom], ['148px', 'auto']);
    assert.equal(chat.textContent, 'Received: Catalogue');
    assert.deepEqual(run('contact-list', 0).style, {}, 'the contact list keeps the stylesheet\'s foot');
    assert.deepEqual(run('conversation', 0).style, {}, 'no messages drawn yet: the foot');
});
