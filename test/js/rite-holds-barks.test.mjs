// The rite screen holds barks like the other full-screen dialogs. A beaten member's line at a body search (lodge) started
// as the rite opened and its bar covered GO BELOW at 1280x720 (the narrow-screen-only CSS left wide screens bare).
// Now: .rite-overlay is in hud-lanes DIALOG_SELECTORS, so a new line waits for the close; one already up sits behind
// the card at every size; and GO BELOW drops held speech (npc-barks dropHeldSpeech), so it is never heard below.
// Run with: node test/js/rite-holds-barks.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const pub = join(here, '../../public/break_escape');
const js = join(pub, 'js');

const { DIALOG_SELECTORS, dialogLayerOpen } = await import(pathToFileURL(join(js, 'ui/hud-lanes.js')).href);

test('the rite overlay is one of the dialogs that hold barks', () => {
    assert.ok(DIALOG_SELECTORS.includes('.rite-overlay'));
    const rite = { style: {}, ownerDocument: null };
    const doc = { querySelectorAll: (sel) => (sel.split(', ').includes('.rite-overlay') ? [rite] : []) };
    const win = { getComputedStyle: () => ({ display: 'flex', visibility: 'visible' }) };
    assert.equal(dialogLayerOpen(doc, win), true, 'up: barks wait');
    assert.equal(dialogLayerOpen({ querySelectorAll: () => [] }, win), false, 'closed: barks go');
});

test('a line already up sits behind the rite at every size, not only on narrow screens', () => {
    const css = readFileSync(join(pub, 'css/hud.css'), 'utf8');
    const at = css.indexOf('html body:has(> .rite-overlay) #npc-speech-container[id]');
    assert.ok(at > 0, 'the rule exists');
    // Not inside an @media block: count the braces open before the rule
    const before = css.slice(0, at).replace(/\/\*[\s\S]*?\*\//g, '');
    const depth = (before.match(/\{/g) || []).length - (before.match(/\}/g) || []).length;
    assert.equal(depth, 0, 'top level, so 1280x720 gets it too');
    const block = css.slice(at, css.indexOf('}', at));
    assert.match(block, /z-index:\s*2800\s*!important/);
    assert.match(css, /\.rite-overlay \{[^}]*z-index: 2900;/, 'under the card (2900)');
});

// ---- the bark system: held behind the rite, heard on an X close, dropped on GO BELOW ----------------------------------

const dir = mkdtempSync(join(tmpdir(), 'rite-holds-barks-'));
writeFileSync(join(dir, 'policy.mjs'), readFileSync(join(js, 'systems/bark-release-policy.js'), 'utf8'));
writeFileSync(join(dir, 'npc-barks.mjs'), `
import { releaseHeldBarks as realRelease } from './policy.mjs';
const releaseHeldBarks = (q, o) => realRelease(q, { ...o, gapMs: 5, voiceCapMs: 5, pauseMs: 0 });
const ASSETS_PATH = '', overlayDepth = () => 0, displayDashes = (s) => s, HELD_BARK_VOICE_CAP_MS = 30000, HELD_BARK_VOICE_PAUSE_MS = 0;
const workstationPopupOpen = () => false, phoneThreadOpenFor = () => false, openPhoneThread = () => null, threadTextKey = () => '';
const dialogLayerOpen = () => globalThis.__riteUp === true;
const barkLifetimeMs = () => 0, barksToTrim = () => 0, BARK_RESUME_MIN_MS = 0, inventoryBlockedByForcedMinigame = () => false;
const phoneBarkText = (s) => s;
const barkSource = ({ channel = null } = {}) => (channel === 'phone' ? 'phone' : 'speech');
class TTSManager { stop() {} }
` + readFileSync(join(js, 'systems/npc-barks.js'), 'utf8')
    .replace(/^import [\s\S]*?;\s*$/gm, '').replace('export default class', 'export class'));
globalThis.window = globalThis.window || {};
const { NPCBarkSystem } = await import(pathToFileURL(join(dir, 'npc-barks.mjs')).href);

function system() {
    const s = new NPCBarkSystem();
    s.rendered = [];
    s._renderBark = async (p) => { s.rendered.push(p.text); return null; };
    s.container = { querySelectorAll: () => [] };
    return s;
}
const riteUp = (v) => { globalThis.__riteUp = v; };

test('a line that starts while the rite is up waits, and is heard once the X closes it', async () => {
    const s = system();
    riteUp(true);
    s.showBark({ npcId: 'ded_l_quayle', text: 'You assaulted me, and you were wrong.' });
    assert.deepEqual(s.rendered, [], 'nothing over the card');
    assert.equal(s.deferredBarkQueue.length, 1);
    riteUp(false);
    await s.drainDeferredBarks();
    assert.deepEqual(s.rendered, ['You assaulted me, and you were wrong.']);
    clearInterval(s._dialogHoldTimer);
});

test('GO BELOW drops held speech, keeps a phone text, and nothing upstairs is heard below', async () => {
    const s = system();
    riteUp(true);
    s.showBark({ npcId: 'ded_l_quayle', text: 'upstairs line' });
    s.showBark({ npcId: 'handler', channel: 'phone', text: 'a text' });
    (s._pacedLine ??= []).push({ npcId: 'ded_l_menon', text: 'paced line' });
    assert.equal(s.dropHeldSpeech('went below'), 2);
    assert.deepEqual(s.deferredBarkQueue.map((p) => p.text), ['a text']);
    assert.deepEqual(s._pacedLine, []);
    riteUp(false);
    await s.drainDeferredBarks();
    assert.deepEqual(s.rendered, ['a text']);
    clearInterval(s._dialogHoldTimer);
});

test('a held line whose mapping sets something when shown is kept (its global must land)', () => {
    const s = system();
    riteUp(true);
    s.showBark({ npcId: 'ded_l_quayle', text: 'sets a flag', applyOnShow: true });
    assert.equal(s.dropHeldSpeech('went below'), 0);
    assert.equal(s.deferredBarkQueue.length, 1);
    riteUp(false);
    clearInterval(s._dialogHoldTimer);
});
