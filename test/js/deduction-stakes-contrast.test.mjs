// T4FIX item 3 (timing-04): the casebook's Stakes line (.se-notice.ded-stakes) and the brief under it (.ded-brief) were
// too faint. .se-notice colours its text with the UI theme's --ui-text-dim, about 2:1 on the board's paper in the
// default and eldritch themes. The deduction CSS now gives both the board ink. This reads the CSS text: it checks the
// rules exist, outrank .se-notice, and that their colours reach 4.5:1 on both papers and in the safetynet skin.
// Run with: node test/js/deduction-stakes-contrast.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const css = (f) => readFileSync(join(root, 'public/break_escape/css', f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const DED = css('intel-board-deduction.css');
const THEMES = css('ui-themes.css');

const hex = (h) => { const v = h.replace('#', ''); return [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16) / 255); };
const lum = (h) => { const [r, g, b] = hex(h).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

// Declarations of the first rule whose selector list holds exactly `sel`, or null
function rule(text, sel) {
    const re = /([^{}]+)\{([^{}]*)\}/g;
    let m;
    while ((m = re.exec(text))) if (m[1].split(',').map((s) => s.trim()).includes(sel)) return m[2];
    return null;
}
const decl = (body, prop) => (body.match(new RegExp(`(?:^|;)\\s*${prop}\\s*:\\s*([^;]+)`)) || [])[1]?.trim();
const fallback = (v) => (v.match(/#[0-9a-fA-F]{6}/) || [])[0];
const themeVar = (sel, name) => decl(rule(THEMES, sel) || '', name);

const PAPERS = { 'text board (.ded-profiles)': '#f4ecd8', 'icon board (.ded-info, --ded-paper)': '#fffaf0' };

test('the paper is why the old colour failed: the theme dim text is under 4.5:1 on it (general and eldritch)', () => {
    for (const sel of [':root', '[data-ui-theme="eldritch"]']) {
        const dim = themeVar(sel, '--ui-text-dim');
        assert.ok(dim, `${sel} has --ui-text-dim`);
        assert.ok(ratio(dim, '#f4ecd8') < 4.5, `${sel} dim ${dim}`);
    }
});

for (const sel of ['.ded-root .ded-stakes', '.ded-root .ded-brief', '.ded-root .ded-ko']) {
    test(`${sel} has its own colour, at least 4.5:1 on both papers`, () => {
        const body = rule(DED, sel);
        assert.ok(body, `${sel} rule exists in intel-board-deduction.css`);
        const color = decl(body, 'color');
        assert.match(color, /^var\(--ded-ink,\s*#[0-9a-fA-F]{6}\)$/, 'takes the board ink (the safetynet skin remaps it)');
        // two classes outrank the single-class .se-notice of utilities.css
        assert.equal((sel.match(/\./g) || []).length, 2);
        for (const [where, bg] of Object.entries(PAPERS)) {
            const r = ratio(fallback(color), bg);
            assert.ok(r >= 4.5, `${sel} on ${where}: ${r.toFixed(2)}`);
        }
    });
}

test('in the safetynet skin the ink is its text colour, at least 4.5:1 on its raised panel', () => {
    const sk = rule(DED, '.ded-root[data-skin="safetynet"]');
    const text = fallback(decl(sk, '--ded-sk-text')), raised = fallback(decl(sk, '--ded-sk-raised'));
    assert.match(decl(sk, '--ded-ink'), /var\(--ded-sk-text\)/);
    assert.ok(ratio(text, raised) >= 4.5, `${text} on ${raised}`);
});
