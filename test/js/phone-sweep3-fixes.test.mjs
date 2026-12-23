// Phone sweep 3: the CSS faults P55 to P58. Each rule is read from its file with comments stripped.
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
