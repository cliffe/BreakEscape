// The phone held sideways is laid out against the height you can see. A phone browser measures vh with
// its address bar hidden, so with the bar showing (about 308px seen of 364px) a call that opened
// sideways had its third reply and the "more choices" cue below the screen. Every vh height in the
// sideways frame and call thread needs the same sum in dvh straight after it (vh is the fallback).
// Reads the CSS, no browser.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';

const here = path.dirname(fileURLToPath(import.meta.url));
const css = readFileSync(path.join(here, '../../public/break_escape/css/phone-chat-minigame.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const flat = t => t.replace(/\s+/g, ' ').trim();

// Every innermost rule with the at-rules round it
function rules(src, around = []) {
    const out = [];
    let i = 0;
    for (;;) {
        const open = src.indexOf('{', i);
        if (open < 0) return out;
        const head = flat(src.slice(src.lastIndexOf('}', open) + 1 > i ? src.lastIndexOf('}', open) + 1 : i, open));
        let depth = 1, j = open + 1;
        while (j < src.length && depth) { if (src[j] === '{') depth++; else if (src[j] === '}') depth--; j++; }
        const inner = src.slice(open + 1, j - 1);
        if (/^@(media|supports)/.test(head)) out.push(...rules(inner, [...around, head]));
        else if (!head.startsWith('@')) out.push({ selector: head, around, decls: inner.split(';').map(flat).filter(Boolean) });
        i = j;
    }
}
const all = rules(css);
const SUPPORTS = '@supports (height: 100dvh)';
const sideways = all.filter(r => r.around.some(a => /max-height:\s*500px/.test(a)));
const usesVh = d => /\d+vh/.test(d);
let pass = 0;
function check(name, fn) {
    try { fn(); pass++; console.log('ok   ' + name); }
    catch (e) { console.error('FAIL ' + name + '\n  ' + e.message); process.exitCode = 1; }
}

check('sideways: every vh height has the same sum in dvh after it', () => {
    let seen = 0;
    sideways.forEach(r => r.decls.forEach((d, i) => {
        if (!usesVh(d)) return;
        seen++;
        const twin = d.replaceAll(/(\d)vh/g, '$1dvh');
        if (!d.includes('var(')) return assert.equal(r.decls[i + 1], twin, r.selector);
        const at = all.indexOf(r);
        const later = all.slice(at + 1).find(x => x.selector === r.selector && x.around.join() === [...r.around, SUPPORTS].join());
        assert.ok(later && later.decls.includes(twin), 'in @supports after it: ' + r.selector + ' ' + d);
    }));
    assert.ok(seen >= 8, 'the text chat frame, the call frame and the call thread: ' + seen);
});
check('a dvh height that has var() in it is always inside @supports', () => {
    for (const r of all) for (const d of r.decls) {
        if (/\d+dvh/.test(d) && d.includes('var(')) assert.ok(r.around.includes(SUPPORTS), r.selector + ' ' + d);
    }
});
console.log(`phone-visible-height: ${pass} checks passed`);
