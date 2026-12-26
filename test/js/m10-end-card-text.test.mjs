// m10 end cards (PX m10b, owner's yes 23 Dec): the executed ending says "unarmed" once across the closing card and the
// credits, and the head start card names what Zero Day has. Read from the rendered scenario.
// Run with: node test/js/m10-end-card-text.test.mjs

import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import { expandCredits } from '../../public/break_escape/js/music/closing-sequence.js';
import { creditsThreat } from '../../public/break_escape/js/music/credits-theme.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const RUBY = 'print BreakEscape::ScenarioBinding.render(File.read(ARGV[0]))';
const scenario = JSON.parse(execFileSync('/usr/bin/ruby', ['-r', join(root, 'lib/break_escape/scenario_binding.rb'), '-e', RUBY,
  join(root, 'scenarios/m10_full_disclosure/scenario.json.erb')], { encoding: 'utf8', env: plainRubyEnv(), maxBuffer: 64 * 1024 * 1024 }));
const events = scenario.music.events.filter(e => e.closingCard && e.credits);
const texts = (n, out = []) => {
  if (typeof n === 'string') out.push(n);
  else if (n && typeof n === 'object') Object.values(n).forEach(v => texts(v, out));
  return out;
};

test('the executed credits do not say again that he was unarmed', () => {
  assert.ok(events.length >= 5);
  const all = events.flatMap(e => texts([e.closingCard, e.credits]));
  assert.ok(all.includes('Dr Adrian Tesseract: shot unarmed.'), 'the closing card says it');
  for (const e of events) {
    const said = new Set(texts([e.closingCard, e.credits]).filter(t => /unarmed/i.test(t)));
    assert.ok(said.size <= 1, `said more than once: ${[...said].join(' / ')}`);
  }
  assert.deepEqual(all.filter(t => /hands (were )?empty/i.test(t)), []);
  assert.ok(all.includes('Dead before any trial.'));
  assert.ok(all.includes('Hearing date not yet set.'));
});

test('the card names the early copy, traced or not', () => {
  const cards = events.map(e => e.closingCard.lines.filter(l => /^Zero Day has/.test(l.text ?? ''))).filter(l => l.length);
  assert.equal(cards.length, 5);
  for (const lines of cards) {
    assert.deepEqual(lines.map(l => l.text), ['Zero Day has the early copy. We followed it.', 'Zero Day has the early copy.']);
  }
});

// Seattle hit (the count reached zero) and Seattle safe, through the engine's own credits expander.
const seattle = 'Hit when the count ran out. Hospital systems went first.';
const shown = (event, release_fired) => {
  const vars = { release_fired };
  return expandCredits(event.credits, c => !!new Function('globalVars', `return (${c});`)(vars));
};
const threat = (event, credits) => creditsThreat({ threatText: event.threatText, threatTone: event.threatTone,
  outcome: event.outcome, headerText: event.creditsHeader, statusText: event.creditsStatus, credits, over: true });

test('Seattle hit: its own card, after SAFETYNET and before IN MEMORY, on every ending but Join', () => {
  const withCard = events.filter(e => shown(e, true).some(i => i.text === 'SEATTLE'));
  assert.equal(events.length - withCard.length, 1, 'only Join goes without');
  for (const e of withCard) {
    const items = shown(e, true);
    const at = items.findIndex(i => i.text === 'SEATTLE');
    const memory = items.findIndex(i => i.text === 'IN MEMORY');
    assert.equal(items[at].style, items[memory].style, 'drawn as a section heading');
    assert.match(items[at - 1].text, /KOWALCZYK/);
    assert.equal(items[at + 1].text, seattle);
    assert.equal(memory, at + 2);
    assert.equal(items.filter(i => i.text === seattle).length, 1);
  }
});

test('Seattle safe: no card, and nothing else in the credits differs', () => {
  for (const e of events) for (const never of [false, undefined]) {
    const safe = shown(e, never);
    assert.ok(!safe.some(i => i.text === 'SEATTLE' || i.text === seattle));
    assert.deepEqual(shown(e, true).filter(i => i.text !== 'SEATTLE' && i.text !== seattle), safe);
  }
});

test('the Seattle card leaves the THREAT row as it was', () => {
  for (const e of events) assert.deepEqual(threat(e, shown(e, true)), threat(e, shown(e, false)));
  assert.ok(events.some(e => threat(e, shown(e, true)).text === 'CONTAINED'));
});
