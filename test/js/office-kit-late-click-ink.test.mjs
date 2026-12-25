// Step-away shells: a click on the colleague's answers after the beat has closed must not re-answer.
// ca07 playtest (R1209, F2): the reply window lapsed the choice to "silent" while Graham's chat was still open;
// a late click then overwrote "silent" with "ringback" and the debrief used it. The REAL compiled kit inks, one
// knot per step-away shell (14): the question is put (the ink sets "asked"), the engine writes the lapsed value
// into the open story (global-writer.js does this while a chat is open), then every answer is clicked.
// Run with: node --test test/js/office-kit-late-click-ink.test.mjs
// OFFICE_KIT_INK_DIR points the test at another copy of scenarios/_office_kit/ink (to prove it fails on the old inks).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const inkDir = process.env.OFFICE_KIT_INK_DIR || join(root, 'scenarios/_office_kit/ink');
const { Story } = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const load = (f) => readFileSync(join(inkDir, f), 'utf8').replace(/^﻿/, '');

// [ep, ink file, knot, choice global, value the reply window lapses it to]
const KNOTS = [
  ['ca02', 'chidi_okeke_ambient.json', 'ca02_cv', 'kit_ca02_cv_choice', 'silent'],
  ['ca03', 'anjali_rao_ambient.json', 'ca03_ask', 'kit_ca03_choice', 'silent'],
  ['ca05', 'darren_price_ambient.json', 'ca05_prompt', 'kit_ca05_prompt_choice', 'silent'],
  ['ca06', 'zainab_hussain_ambient.json', 'ca06_notice', 'kit_ca06_notice_choice', 'silent'],
  ['ca07', 'graham_whitfield_ambient.json', 'ca07_call', 'kit_ca07_call_choice', 'silent'],
  ['ca09', 'chidi_okeke_ambient.json', 'ca09_note', 'kit_ca09_note_choice', 'silent'],
  ['ca10', 'darren_price_ambient.json', 'ca10_check', 'kit_ca10_check_choice', 'silent'],
  ['ca12', 'thandiwe_moyo_ambient.json', 'ca12_screen', 'kit_ca12_screen_choice', 'silent'],
  ['ca12 visitor', 'camila_ospina_ca12.json', 'ca12_door', 'kit_ca12_door_choice', 'silent'],
  ['ca13', 'graham_whitfield_ambient.json', 'ca13_send', 'kit_ca13_send_choice', 'silent'],
  ['ca14', 'lorna_easton_ambient.json', 'ca14_photo', 'kit_ca14_photo_choice', 'silent'],
  ['ca15', 'fatima_begum_ambient.json', 'ca15_stick', 'kit_ca15_stick_choice', 'leave'],
  ['ca16', 'niamh_doherty_ambient.json', 'ca16_signin', 'kit_ca16_signin_choice', 'silent'],
  ['ca18', 'lorna_easton_ambient.json', 'ca18_reset', 'kit_ca18_reset_choice', 'silent'],
  ['ca19', 'darren_price_ambient.json', 'ca19_restart', 'kit_ca19_restart_choice', 'silent'],
  ['ca20', 'chidi_okeke_ambient.json', 'ca20_login', 'kit_ca20_login_choice', 'silent'],
];

// ca16: nothing records "silent" under an open chat, so a pick made after it still counts (67cd70a0c3).
const LATE_PICKS = { ca16: ['desk', 'lend', 'silent'] };

// The question is put and left open: a story at the knot with its choices showing and the global at "asked".
function asked(file, knot) {
  const story = new Story(load(file));
  const vs = story.variablesState;
  // choices that wait on the learner having seen the tell are shown
  for (const k of ['kit_ca12_screen_seen', 'kit_ca14_seen']) if (story.variablesState._defaultGlobalVariables.has(k)) vs[k] = true;
  story.ChoosePathString(knot);
  while (story.canContinue) story.Continue();
  return story;
}
const has = (story, name) => story.variablesState._defaultGlobalVariables.has(name);

test('the table covers every ink knot that sets "asked"', () => {
  const inks = ['chidi_okeke_ambient', 'anjali_rao_ambient', 'darren_price_ambient', 'zainab_hussain_ambient', 'graham_whitfield_ambient',
    'thandiwe_moyo_ambient', 'camila_ospina_ca12', 'lorna_easton_ambient', 'fatima_begum_ambient', 'niamh_doherty_ambient'];
  let n = 0;
  // A3 slip scenes (ca06, ca15) and A3d (ca14, ca18): a `<ep>_visit` knot sets "asked" on its first line (timer race rule, so the 45 s tail timer
  // cannot cut the visit lines off) but does not put the question itself; the question knot it falls into does, so the visit knots are left out of the count.
  for (const f of inks) {
    const src = readFileSync(join(inkDir, f + '.ink'), 'utf8').replace(/=== \w+_visit ===[\s\S]*?(?=\n===|$)/g, '');
    n += (src.match(/~ \w+ = "asked"/g) || []).length;
  }
  assert.equal(n, KNOTS.length);
});

for (const [ep, file, knot, v, lapsed] of KNOTS) {
  test(`${ep}: the question opens with the choice at "asked" and answers still count in time`, () => {
    const probe = asked(file, knot);
    assert.equal(probe.variablesState[v], 'asked');
    const n = probe.currentChoices.length;
    assert.ok(n >= 3, `${knot}: choices showing`);
    let changed = 0;
    for (let i = 0; i < n; i++) {
      const s = asked(file, knot);
      s.ChooseChoiceIndex(i);
      while (s.canContinue) s.Continue();
      if (s.variablesState[v] !== 'asked') changed++;
    }
    assert.ok(changed >= 2, `${knot}: answers in time still set ${v} (${changed})`);
  });

  test(`${ep}: after the reply window lapses the open chat, no click re-answers`, () => {
    const n = asked(file, knot).currentChoices.length;
    for (let i = 0; i < n; i++) {
      const s = asked(file, knot);
      assert.ok(has(s, v));
      s.variablesState[v] = lapsed;   // the engine writes the lapsed value into the open story
      const text = s.currentChoices[i].text;
      s.ChooseChoiceIndex(i);
      while (s.canContinue) s.Continue();
      assert.equal(s.variablesState[v], LATE_PICKS[ep]?.[i] ?? lapsed, `${knot}: late click on choice ${i} ("${text}") left ${v} as ${lapsed}`);
    }
  });
}
