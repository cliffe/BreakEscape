// The pause menu's "Show techniques that fit" row (ui/technique-hints-setting.js): hidden without the
// scenario's `techniqueHints`, the value read when drawn, saved on change, put back when it isn't.
// Run with: node test/js/technique-hints-setting.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'technique-hints-setting-'));
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
mkdirSync(join(dir, 'ui'), { recursive: true });
writeFileSync(join(dir, 'ui/technique-hints-setting.js'), readFileSync(join(js, 'ui/technique-hints-setting.js'), 'utf8'));

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
console.warn = () => {};
const S = await import(pathToFileURL(join(dir, 'ui/technique-hints-setting.js')));

const settle = () => new Promise(r => setTimeout(r, 0));
let calls, changed, getImpl, postImpl, host;
window.addEventListener(S.CHANGED_EVENT, () => changed++);

async function draw(mode, { on = false } = {}) {
    calls = []; changed = 0;
    getImpl = async () => ({ on, default_on: false });
    postImpl = async (body) => ({ on: body.on, default_on: false });
    window.gameScenario = mode ? { techniqueHints: mode } : {};
    window.ApiClient = {
        get: (path) => { calls.push(['get', path]); return getImpl(); },
        post: (path, body) => { calls.push(['post', path, body]); return postImpl(body); }
    };
    document.body.innerHTML = '<div></div>';
    host = document.querySelector('div');
    await S.mountTechniqueHintsSetting(host);
}
const box = () => host.querySelector('input[type="checkbox"]');
const error = () => host.querySelector('.game-menu-technique-hints-error').textContent;
const flip = async () => { box().click(); await settle(); };

test('nothing is drawn, and nothing asked, without the setting', async () => {
    for (const mode of ['', 'always']) {
        await draw(mode);
        assert.equal(host.innerHTML, '');
        assert.deepEqual(calls, []);
    }
});

test('the row shows the server value, for either scenario setting', async () => {
    for (const [mode, on] of [['ask', false], ['ask', true], ['show', true], ['show', false]]) {
        await draw(mode, { on });
        assert.equal(box().checked, on);
        assert.equal(box().disabled, false);
        assert.match(host.textContent, /Show techniques that fit/);
        assert.ok(host.textContent.includes('Saved with this game.'));
        assert.deepEqual(calls, [['get', '/technique_hints']]);
    }
});

test('a change is saved, the box waits for it, and the change is announced', async () => {
    await draw('ask');
    let finish;
    postImpl = () => new Promise(r => { finish = r; });
    box().click();
    assert.equal(box().disabled, true);
    assert.equal(changed, 0);
    finish({ on: true, default_on: false });
    await settle();
    assert.deepEqual(calls[1], ['post', '/technique_hints', { on: true }]);
    assert.deepEqual([box().checked, box().disabled, changed, error()], [true, false, 1, '']);
});

test('a failed save puts the box back and says so; the next good one clears the line', async () => {
    await draw('show', { on: true });
    postImpl = async () => { throw new Error('offline'); };
    await flip();
    assert.deepEqual([box().checked, box().disabled, changed], [true, false, 0]);
    assert.equal(error(), 'Couldn\'t save that. Try again.');
    postImpl = async () => ({ on: false });
    await flip();
    assert.deepEqual([box().checked, changed, error()], [false, 1, '']);
});

test('a value that can\'t be read leaves the box off limits and says so', async () => {
    calls = [];
    window.gameScenario = { techniqueHints: 'ask' };
    window.ApiClient = { get: async () => { throw new Error('offline'); } };
    document.body.innerHTML = '<div></div>';
    host = document.querySelector('div');
    await S.mountTechniqueHintsSetting(host);
    assert.equal(box().disabled, true);
    assert.equal(error(), S.LOAD_FAILED_TEXT);
});

test('after a failed save the tick is what the server has, even if the save landed', async () => {
    await draw('ask');
    postImpl = async () => { throw new Error('timeout'); };
    getImpl = async () => ({ on: true });
    await flip();
    assert.equal(box().checked, true);
    assert.equal(error(), S.SAVE_FAILED_TEXT);
});

test('the slot sits below Reset to defaults, is refilled by a redraw, and the box is no display setting', async () => {
    const menu = readFileSync(join(js, 'ui/game-menu.js'), 'utf8');
    assert.ok(menu.indexOf('class="game-menu-reset">Reset to defaults') < menu.indexOf('class="game-menu-technique-hints"'));
    assert.ok(menu.indexOf('mountTechniqueHintsSetting(page') > menu.indexOf('_renderDisplay() {'));
    await draw('ask');
    assert.equal(box().dataset.setting, undefined);
});
