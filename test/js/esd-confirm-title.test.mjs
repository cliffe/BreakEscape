// ESD pushbutton: optional confirmTitle and confirmButtonText; absent, the modal is unchanged.
// Run with: node --test test/js/esd-confirm-title.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const real = (rel) => dataUrl(readFileSync(join(js, rel), 'utf8'));

const { EsdPushbuttonMinigame } = await import(dataUrl(readFileSync(join(js, 'minigames/esd-pushbutton/esd-pushbutton-minigame.js'), 'utf8')
    .split("'../framework/base-minigame.js'").join(`'${dataUrl('export class MinigameScene {}')}'`)
    .split("'../../systems/apply-actions.js'").join(`'${dataUrl('export function applyActions() {}')}'`)
    .split("'../../systems/global-writer.js'").join(`'${dataUrl('export function writeGlobal() {}')}'`)
    .split("'../../utils/scroll-cue.js'").join(`'${dataUrl('export const attachMoreBelowCue = () => ({ destroy() {} });')}'`)
    .split("'../../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)
    .split("'../../utils/conditional-text.js'").join(`'${dataUrl('export const resolveConditionalText = (s) => s;')}'`)
    .split("'../../utils/escape-html.js'").join(`'${real('utils/escape-html.js')}'`)));

const render = (sd) => {
    const stub = { _sd: sd, gameContainer: { innerHTML: '', querySelector: () => null } };
    EsdPushbuttonMinigame.prototype.render.call(stub);
    return stub.gameContainer.innerHTML;
};

test('defaults are unchanged', () => {
    const html = render({});
    assert.ok(html.includes('<h3>CONFIRM EMERGENCY SHUTDOWN?</h3>'));
    assert.ok(html.includes('id="esd-confirm">CONFIRM - INITIATE SHUTDOWN</button>'));
});

test('custom values show, escaped', () => {
    const html = render({ confirmTitle: 'ISOLATE <b>PLANT</b>?', confirmButtonText: 'ISOLATE & LOCK' });
    assert.ok(html.includes('<h3>ISOLATE &lt;b&gt;PLANT&lt;/b&gt;?</h3>'));
    assert.ok(html.includes('id="esd-confirm">ISOLATE &amp; LOCK</button>'));
    assert.ok(!html.includes('EMERGENCY SHUTDOWN?'));
});
