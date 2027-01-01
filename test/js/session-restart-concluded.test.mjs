// Owner pick 7 Dec 2026, card 9 b: the Start over confirm panel has a second text for a concluded game
// (the page's missionConcludedAt is set), same panel, same button, nothing added about New Session.
//
// Run with: bin/test-js test/js/session-restart-concluded.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const js = join(root, 'public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'session-restart-concluded-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of ['ui/session-restart-confirm.js', 'utils/desktop-app.js', 'systems/npc-chase-leash.js']) {
  mkdirSync(dirname(join(dir, rel)), { recursive: true });
  writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}
const { installRestartConfirm, CONFIRM_TEXT, CONFIRM_TEXT_CONCLUDED } = await import(pathToFileURL(join(dir, 'ui/session-restart-confirm.js')));

function overlay(concluded) {
  const d = new JSDOM(`<!doctype html><body>
    <div id="session-main-row" style="display:flex"><button id="session-resume-btn">Resume</button>
      <button id="session-restart-btn">Start over</button><button id="session-new-btn">New Session</button></div>
    <div id="session-restart-confirm" style="display:none">
      <button id="session-restart-close-btn">X</button>
      <h2>START OVER?</h2>
      <p id="session-restart-confirm-text">stale text</p>
      <button id="session-restart-confirm-btn">Start over</button></div>
    <p id="session-restart-status" style="display:none"></p></body>`).window.document;
  const calls = [];
  installRestartConfirm({ doc: d, concluded, apiBasePath: '/g/1', csrfToken: 't',
    fetchFn: (u, o) => { calls.push({ u, o }); return Promise.resolve({ json: () => Promise.resolve({ success: true }) }); },
    reload: () => {} });
  return { d, calls };
}

test('an unfinished game keeps the original text', () => {
  const { d } = overlay(false);
  assert.equal(d.getElementById('session-restart-confirm-text').textContent, CONFIRM_TEXT);
  assert.equal(CONFIRM_TEXT, 'This erases your progress in this game and starts the mission again.');
});

test('a concluded game says the mission is complete and what Start over keeps', () => {
  const { d } = overlay(true);
  const p = d.getElementById('session-restart-confirm-text');
  assert.equal(p.textContent, 'This mission is complete. Starting over clears this run and keeps your completion record.');
  assert.equal(p.textContent, CONFIRM_TEXT_CONCLUDED);
  assert.doesNotMatch(p.textContent, /New Session/, 'no second line about New Session (option c was not picked)');
});

test('the concluded panel still needs the confirm click: same button, one POST', async () => {
  const { d, calls } = overlay(true);
  d.getElementById('session-restart-btn').click();
  assert.equal(calls.length, 0);
  d.getElementById('session-restart-confirm-btn').click();
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(calls.length, 1);
  assert.equal(calls[0].u, '/g/1/reset');
});

test('the page wires the panel text id and the concluded flag from missionConcludedAt', () => {
  const erb = readFileSync(join(root, 'app/views/break_escape/games/show.html.erb'), 'utf8');
  assert.match(erb, /<p id="session-restart-confirm-text"/);
  assert.match(erb, /concluded: !!window\.breakEscapeConfig\.missionConcludedAt/);
});

test('a Restart forgets which machines the assistant has been paid to look over, for that game only', async () => {
  const kept = new Map([['mythos-looked:7:Mythos:web', '1'], ['mythos-looked:71:Mythos:web', '1'], ['other', 'x']]);
  const win = { breakEscapeConfig: { gameId: 7 }, localStorage: {
    get length() { return kept.size; }, key: (i) => [...kept.keys()][i] ?? null,
    getItem: (k) => kept.get(k) ?? null, removeItem: (k) => kept.delete(k) } };
  const { d } = overlay(false);
  installRestartConfirm({ doc: d, win, fetchFn: () => Promise.resolve({ json: () => Promise.resolve({ success: true }) }), reload: () => {} });
  d.getElementById('session-restart-confirm-btn').click();
  await new Promise((r) => setTimeout(r, 5));
  assert.deepEqual([...kept.keys()], ['mythos-looked:71:Mythos:web', 'other']);
});
