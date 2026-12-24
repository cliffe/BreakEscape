/**
 * Three desk panels on a short screen (phone landscape, 844x390): the button that sends the
 * answer stays in view with the answers. Every rule sits in a max-height: 500px block, so
 * desktop and an upright phone see no change.
 * Run: node test/js/panels-short-screen-css.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const cssDir = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/css');
const HEAD = '@media (max-height: 500px) {';

/** What is inside a stylesheet's max-height: 500px blocks, and what is outside them. */
function split(name) {
    const css = readFileSync(join(cssDir, name), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    let inside = '', outside = '', from = 0;
    for (let at = css.indexOf(HEAD); at !== -1; at = css.indexOf(HEAD, from)) {
        let depth = 1, i = at + HEAD.length;
        for (; depth && i < css.length; i++) depth += css[i] === '{' ? 1 : css[i] === '}' ? -1 : 0;
        outside += css.slice(from, at);
        inside += css.slice(at + HEAD.length, i - 1);
        from = i;
    }
    assert.ok(inside, `${name} has a short-screen block`);
    return { inside, outside: outside + css.slice(from) };
}
const decls = (css, selector) => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter(m => m[1].split(',').map(s => s.trim()).includes(selector)).map(m => m[2]).join(';');

test('warranty checklist: Submit is pinned to the bottom, on short screens only', () => {
    const { inside, outside } = split('warranty-checklist-minigame.css');
    assert.match(decls(inside, '.wcc-header-actions'), /position:\s*sticky;[^}]*bottom:\s*0/);
    assert.match(decls(inside, '.wcc-doc-header'), /display:\s*contents/);
    assert.doesNotMatch(decls(outside, '.wcc-header-actions'), /sticky/);
    assert.doesNotMatch(decls(outside, '.wcc-doc-header'), /contents/);
});

test('coverage form: Submit and the hint take a line each, on short screens only', () => {
    const { inside, outside } = split('coverage-decision-form-minigame.css');
    assert.match(decls(inside, '.cdf-footer'), /flex-flow:\s*row wrap/);
    assert.match(decls(inside, '.cdf-submit-btn'), /min-height:\s*4\dpx/);
    assert.match(decls(inside, '.cdf-radio-row'), /min-height:\s*4\dpx/);
    assert.doesNotMatch(decls(outside, '.cdf-footer'), /row wrap/);
});

test('authenticator choice panel: groups side by side and Confirm pinned, on short screens only', () => {
    const { inside, outside } = split('authenticator-minigame.css');
    assert.match(decls(inside, '.auth-choice'), /flex-flow:\s*row wrap/);
    assert.match(decls(inside, '.auth-choice .auth-confirm'), /position:\s*sticky/);
    assert.doesNotMatch(decls(outside, '.auth-choice'), /row wrap/);
    assert.doesNotMatch(decls(outside, '.auth-choice .auth-confirm'), /sticky/);
    // The live phone view has no choice panel: nothing in the block may reach it
    for (const m of inside.matchAll(/([^{}]+)\{/g)) assert.match(m[1], /auth-choice/);
});
