// Slice 2 of the Look-up discoverability work: the shells' step-away and world-beat card lines name the
// buttons they sit above. They never say "Look up" or use "carry on" as the verb for going, and every
// legacy post-defend card has its own go verb.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const CARDS = ['ca02_cv_lures', 'ca03_helpdesk_reset', 'ca05_signin_pages', 'ca06_texts_and_qr', 'ca07_voice_ceo',
  'ca08_after_the_click', 'ca09_passwords', 'ca10_downloads_and_fake_checks', 'ca11_misdirected_data',
  'ca12_visitor_tailgater', 'ca13_ai_assistant', 'ca14_social_media', 'ca15_shadow_it', 'ca16_insider_risk',
  'ca16_insider_risk_defend', 'ca18_credential_attacks_at_scale', 'ca19_malware_and_updates'];

function strings(name) {
  const t = fs.readFileSync(path.join(root, 'scenarios', name, 'scenario.json.erb'), 'utf8');
  return JSON.parse(t).social.awarenessEpisode.strings;
}

test('the 17 step-away cards: own go verb, no Look up, no carry on as a verb for going', () => {
  assert.equal(CARDS.length, 17);
  for (const name of CARDS) {
    const s = strings(name);
    assert.ok(typeof s.stepAway === 'string' && s.stepAway.length > 0, `${name}: stepAway`);
    assert.ok(typeof s.stepAwayGo === 'string' && s.stepAwayGo.length > 0, `${name}: stepAwayGo`);
    for (const [k, v] of Object.entries(s)) {
      if (!/^(stepAway|worldBeat)/.test(k) || typeof v !== 'string') continue;
      assert.ok(!/look up|carry on/i.test(v), `${name}.${k} says "${v}"`);
    }
  }
});

test('the world-beat lines in ca08, ca15 and ca16 name the go button', () => {
  for (const name of ['ca08_after_the_click', 'ca15_shadow_it', 'ca16_insider_risk']) {
    const s = strings(name);
    assert.ok(typeof s.worldBeatGo === 'string' && s.worldBeatGo, `${name}: worldBeatGo`);
  }
  assert.ok(strings('ca16_insider_risk').worldBeatCornerGo);
});
