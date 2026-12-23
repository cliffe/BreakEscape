// m10 end cards (PX m10b, owner's yes 23 Dec): the executed ending says "unarmed" once across the closing card and the
// credits, and the head start card names what Zero Day has. Read from the rendered scenario.
// Run with: node test/js/m10-end-card-text.test.mjs

import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';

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
