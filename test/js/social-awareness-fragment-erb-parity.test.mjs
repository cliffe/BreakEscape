// Guard against the fragment <-> full-episode drift DIALOGUE_REVIEW_C3 (C3-1) found: the
// learner-facing copy for each awareness episode lives twice over -- once in the planning
// fragment (`planning_notes/.../awareness/e<N>/defend.json`, the source of record that the
// defend-only / check shells are generated from) and once hand-mirrored into the shipped full
// episode (`scenarios/awareness_e<N>_*/scenario.json.erb`). Rounds 5-6 edited only one side in
// places, so the two told different stories (E7's fragment still described the retired
// voicemail-script design). This test fails, listing every mismatched key, if the shared copy
// drifts again.
//
// The awareness erbs carry no ERB tags, so they parse as plain JSON.
//
// What is compared (the keys meant to be shared):
//   - awarenessEpisode.strings (brief, flip* lines, noBlameLine, defendOnly, mondayCard, ...)
//   - awarenessEpisode.debrief
//   - the full-episode triage set (id == awarenessEpisode.defend.setId): every message's content
//     and truth block, and the set-level copy (factorStrings, channelTells, outcome, ...)
//
// Allow-listed intentional differences (each with a one-line reason):
//   - keys beginning with "_" are fragment-only authoring notes (_attack, _worked, _reusedFrom,
//     _prefix, _order, _calls, _audio), never learner-facing -- stripped before comparison.
//   - strings.defendIntro VALUE may differ: the full erb keeps a richer scene-set and the red-team
//     -> defend transition ("Now you're ..."); the fragment's trimmed value feeds the standalone
//     defend-only shell, which has no prior phase (DIALOG_LOG cycle 1 MINOR-5).
//   - strings keys present only in the erb are full-episode-only UI panels not needed in the
//     fragment / defend-only shell: conceptPanel, flipCallIntro, flipPageIntro, voicePanel,
//     defendIntro (E6/E7 carry it only in the erb).
//   - strings.flipDefenderLineByChoice (aw2) is erb-only: the per-pretext flip defender line needs
//     the attack's pretext choice (state.sent.templateId), which only a full episode makes; the
//     defend-only shell has no write/flip stage, and the generator pops the flip strings there.
//   - the triage set's erb-only "playerSentAuth" is the full episode's record of what the learner
//     sent on the red-team side; the fragment set (also feeding defend-only, which has no send) omits it.
//
// Run with: node --test test/js/social-awareness-fragment-erb-parity.test.mjs

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

const EPISODES = [
  { n: 1, dir: 'ca01_invoice_fraud' },
  { n: 2, dir: 'ca02_cv_lures' },
  { n: 3, dir: 'ca03_helpdesk_reset' },
  { n: 4, dir: 'ca04_exec_whaling' },
  { n: 5, dir: 'ca05_signin_pages' },
  { n: 6, dir: 'ca06_texts_and_qr' },
  { n: 7, dir: 'ca07_voice_ceo' },
  { n: 8, dir: 'ca08_after_the_click' },
  { n: 9, dir: 'ca09_passwords' },
  { n: 10, dir: 'ca10_downloads_and_fake_checks' },
  { n: 11, dir: 'ca11_misdirected_data' },
  { n: 13, dir: 'ca13_ai_assistant' },
  { n: 12, dir: 'ca12_visitor_tailgater' },
  { n: 14, dir: 'ca14_social_media' },
  { n: 15, dir: 'ca15_shadow_it' },
  { n: 16, dir: 'ca16_insider_risk' },
  { n: 19, dir: 'ca19_malware_and_updates' },
  { n: 20, dir: 'ca20_remote_and_mobile_working' },
  { n: 18, dir: 'ca18_credential_attacks_at_scale' },
];

// strings keys whose VALUE is allowed to differ between fragment and erb.
//   - conceptPanel (E3, P6 m-4): the full episode's learner just ran the attack ("Why the call and
//     the prompts worked"), while the defend-only learner only defended, so the fragment carries a
//     defender-framed version ("Why these are hard to catch"). Both are present and intentionally differ.
const STRINGS_VALUE_EXEMPT = new Set(['defendIntro', 'conceptPanel']);
// strings keys allowed to exist only in the erb (full-episode-only panels).
//   - flipMontageByChoice, flipMontageIntro, sandbox (ENG-04): the montage flip's lines and the sandbox's wording exist only in a full consequence episode; the
//     defend-only shell has no mistake or flip stage, so its generated fragment never carries them (like
//     flipDefenderLineByChoice).
//   - stages (E13 B2): per-stage text overrides for the red-team stages (write), which the defend-only
//     shell does not have.
//   - sandboxRecapHeading/Move, assistantRecapHeading/Move (batch 11): debrief recaps of the
//     consequence sandbox and the assistant stage, which only a full episode has.
//   - flipDefenderLineByGlobal (E5): the ca12 full shell carries it (one line per ending, chosen by the world's globals);
//     the defend-only fragment has no flip. Keep it here until the ca12 shell uses it, then it stays: the defend twin never will.
//   - flipPlay (caepfix): the landed and missed flip leads after a play stage; the defend twin drops play and flip.
//   - flipHaulHeading (CA R5 C7b O2): the heading over the flip haul; only the full ca02 episode has a second-step haul, the defend twin has no flip.
//   - allRight (ca14, Lane A): the full episode's inbox-only 'handled every message' line replaces the engine default. The line now also
//     lives in e14/defend.json (shared, so the twin shows it too); it stays on this list because other fragments carry it in the erb only.
//   - stepAwayHeading, stepAway, stepAwayGo, stepAwayWaiting, stepAwayWaitingOutcome (ca12 fix 1A; ca07 R1205; the Outcome line is the opt-in outcomeGlobal card): the step-away panel copy
//     (prompt, go verb, and the waiting card while the beat plays out) lives only in the hand-written full shell,
//     which has the panel; the defend-only fragment has none. stepAwayWaiting is the step-away's analogue of worldBeatWaiting.
//   - worldBeatHeading, worldBeat, worldBeatWaiting (ca15, plan E3): the copy for a mid-episode world beat in a `stepAways`
//     list; only the full shell has the beat, the defend-only fragment has none.
//   - worldBeatCorner, worldBeatCornerHeading, worldBeatCornerWaiting, flipMontageWorld (ca16): the second world beat (the corner, W2) and the
//     montage lines gated on what the learner did in the room; the defend twin has no world and no beat.
//   - endCardNext (E): the end card's line sending the learner back to their episodes; only the 19 full shells carry it,
//     E scoped it to the full shells, so the defend-only fragments do not have it.
const STRINGS_ERB_ONLY_OK = new Set(['endCardNext', 'conceptPanel', 'flipCallIntro', 'flipPageIntro', 'flipPageHeading', 'voicePanel', 'defendIntro', 'flipDefenderLineByChoice', 'flipMontageByChoice', 'flipMontageIntro', 'flipMontageUnplayed', 'finished', 'replayLine', 'sandbox', 'stages',
    'sandboxRecapHeading', 'sandboxRecapMove', 'sandboxTallyLine', 'assistantRecapHeading', 'assistantRecapMove', 'stepAwayHeading', 'stepAway', 'stepAwayGo', 'stepAwayWaiting', 'stepAwayWaitingOutcome', 'worldBeat', 'worldBeatGo', 'worldBeatHeading', 'worldBeatWaiting', 'worldBeatCorner', 'worldBeatCornerGo', 'worldBeatCornerHeading', 'worldBeatCornerWaiting', 'flipMontageWorld',
    'worldBeatTrap', 'worldBeatTrapHeading', 'worldBeatTrapWaiting', 'worldBeatCafe', 'worldBeatCafeHeading', 'worldBeatCafeWaiting',
    'worldBeatSkip', 'worldBeatBack', 'worldBeatTime', 'worldBeatTag', 'worldBeatCornerSkip', 'worldBeatCornerTime', 'worldBeatTrapGo', 'worldBeatTrapSkip', 'worldBeatTrapBack', 'worldBeatTrapTime', 'worldBeatCafeGo', 'worldBeatCafeSkip', 'worldBeatCafeBack', 'worldBeatCafeTime',
    'flipGuessIntroNoSpray', 'flipDefenderLineNoSpray', 'flipPageIntroByHost', 'flipDefenderLineByHost', 'flipDefenderLineByGlobal', 'debriefHostLineByHost',
    'flipPlay', 'flipHaulHeading', 'allRight',
    // ca03 R5 C13: stepLabels relabels the red-team "write" stage to "Call" (the defend-only twin has no write stage,
    // like `stages`).
    'stepLabels']);
// A3 (slip scenes): the slip card copy of a post-defend beat. Only the full shell has the beat; the defend-only twin has none.
for (const k of ['stepAwaySlipHeading', 'stepAwaySlip', 'stepAwaySlipGo', 'stepAwaySaving']) STRINGS_ERB_ONLY_OK.add(k);
// ca05: the Write step's reload note. The defend-only twin has no write stage (like `stages`).
STRINGS_ERB_ONLY_OK.add('writeReloadNote');
// triage-set-level keys allowed to exist only in the erb.
const SET_ERB_ONLY_OK = new Set(['playerSentAuth']);

// ca12 full shell plays its defend stage in the room (desk mode): the player never sees a card's
// "Today's list" line, and has already told Lorna about a visitor turned away. These paths are
// worded for the desk in the erb only; the fragment (and the card-based defend twin) keep theirs.
const DESK_ONLY = {
  12: {
    set: ['labels.verdictFeedback.delete.phish'],
    messages: {
      e12_call_fire_inspector: ['truth.perFlagNote.not_expected', 'truth.reportReply', 'truth.reportReplyByVerdict', 'factorStrings.not_expected.redFlag'],
    },
  },
};
// Blank each listed path that exists, so a missing or extra key still counts as drift.
function blank(obj, paths) {
  const out = JSON.parse(JSON.stringify(obj));
  for (const path of paths) {
    const parts = path.split('.');
    const last = parts.pop();
    const parent = parts.reduce((o, k) => o?.[k], out);
    if (parent && last in parent) parent[last] = '(desk wording)';
  }
  return out;
}

const readJson = (p) =>JSON.parse(readFileSync(join(root, p), 'utf8'));
const fragPath = (n) => `planning_notes/phishing_and_social_engineering/awareness/e${n}/defend.json`;
const erbPath = (dir) => `scenarios/${dir}/scenario.json.erb`;

// recursively drop "_"-prefixed authoring-note keys, so only shippable content is compared.
function stripNotes(v) {
  if (Array.isArray(v)) return v.map(stripNotes);
  if (v && typeof v === 'object') {
    const out = {};
    for (const [k, val] of Object.entries(v)) {
      if (k.startsWith('_')) continue;
      out[k] = stripNotes(val);
    }
    return out;
  }
  return v;
}
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// ENG-09d: a full episode on disk must be registered in EPISODES, or it slips past parity. A full
// episode is ca<NN>_<name> without the _defend suffix (the defend-only twin and the
// pre/post check shells are generated from the fragment, so they are not compared here).
test('every full awareness episode under scenarios/ is registered for parity', () => {
  const onDisk = readdirSync(join(root, 'scenarios'), { withFileTypes: true })
    .filter((d) => d.isDirectory() && /^ca(0[1-9]|[1-9]\d)_/.test(d.name) && !d.name.endsWith('_defend'))
    .map((d) => d.name).sort();
  const registered = EPISODES.map((e) => e.dir).sort();
  assert.deepEqual(onDisk.filter((d) => !registered.includes(d)), [],
    'full episode(s) with no EPISODES entry (add { n, dir } here and a fragment under planning_notes/.../awareness/e<N>/)');
  assert.deepEqual(registered.filter((d) => !onDisk.includes(d)), [], 'EPISODES entry with no folder under scenarios/');
  for (const { n, dir } of EPISODES) {
    assert.ok(new RegExp(`^ca${String(n).padStart(2, '0')}_`).test(dir), `EPISODES entry n=${n} does not match its folder ${dir}`);
  }
  assert.equal(new Set(EPISODES.map((e) => e.n)).size, EPISODES.length, 'an episode number is registered twice');
});

for (const { n, dir } of EPISODES) {
  test(`E${n}: fragment and full erb share the same learner-facing copy`, () => {
    const frag = readJson(fragPath(n));
    const erb = readJson(erbPath(dir));
    const fe = frag.awarenessEpisode;
    const ee = erb?.social?.awarenessEpisode;
    assert.ok(fe, `E${n}: fragment has no awarenessEpisode`);
    assert.ok(ee, `E${n}: erb has no social.awarenessEpisode`);

    const mismatches = [];

    // --- strings ---
    const fs = fe.strings || {};
    const es = ee.strings || {};
    const keys = new Set([...Object.keys(fs), ...Object.keys(es)].filter((k) => !k.startsWith('_')));
    for (const k of keys) {
      const inF = k in fs;
      const inE = k in es;
      if (inF && inE) {
        if (STRINGS_VALUE_EXEMPT.has(k)) continue;
        if (!eq(stripNotes(fs[k]), stripNotes(es[k]))) {
          mismatches.push(`strings.${k} differs:\n    frag: ${JSON.stringify(fs[k])}\n    erb : ${JSON.stringify(es[k])}`);
        }
      } else if (inE && !inF) {
        if (!STRINGS_ERB_ONLY_OK.has(k)) mismatches.push(`strings.${k} present only in the erb (not allow-listed)`);
      } else if (inF && !inE) {
        mismatches.push(`strings.${k} present only in the fragment (not allow-listed)`);
      }
    }

    // --- debrief ---
    if (!eq(stripNotes(fe.debrief), stripNotes(ee.debrief))) {
      mismatches.push(`debrief differs:\n    frag: ${JSON.stringify(stripNotes(fe.debrief))}\n    erb : ${JSON.stringify(stripNotes(ee.debrief))}`);
    }

    // --- the shared full-episode triage set ---
    const setId = fe.defend?.setId;
    const fset = (frag.triageSets || []).find((t) => t.id === setId);
    const eset = (erb.social.triageSets || []).find((t) => t.id === setId);
    assert.ok(fset, `E${n}: fragment has no triage set ${setId}`);
    assert.ok(eset, `E${n}: erb has no triage set ${setId}`);

    // set-level keys (excluding messages)
    const fsetKeys = new Set(Object.keys(fset).filter((k) => !k.startsWith('_') && k !== 'messages'));
    const esetKeys = new Set(Object.keys(eset).filter((k) => !k.startsWith('_') && k !== 'messages'));
    for (const k of new Set([...fsetKeys, ...esetKeys])) {
      const inF = fsetKeys.has(k);
      const inE = esetKeys.has(k);
      if (inF && inE) {
        // outcome.messageGlobals and outcome.messageCaughtVerdicts are written into a kit shell by office_kit.py from its row (keyMessage, keyCaughtVerdicts), not by the fragment
        const noKit = (x) => { if (k !== 'outcome' || !x || typeof x !== 'object') return x; const { messageGlobals, messageCaughtVerdicts, ...rest } = x; return rest; };
        const desk = (x) => blank({ [k]: x }, DESK_ONLY[n]?.set || [])[k];
        if (!eq(desk(noKit(stripNotes(fset[k]))), desk(noKit(stripNotes(eset[k]))))) mismatches.push(`set[${setId}].${k} differs`);
      } else if (inE && !inF) {
        if (!SET_ERB_ONLY_OK.has(k)) mismatches.push(`set[${setId}].${k} present only in the erb (not allow-listed)`);
      } else if (inF && !inE) {
        mismatches.push(`set[${setId}].${k} present only in the fragment (not allow-listed)`);
      }
    }

    // messages, matched by id
    const fm = new Map((fset.messages || []).map((m) => [m.id, m]));
    const em = new Map((eset.messages || []).map((m) => [m.id, m]));
    for (const id of fm.keys()) {
      if (!em.has(id)) { mismatches.push(`message ${id} present only in the fragment`); continue; }
      const paths = DESK_ONLY[n]?.messages?.[id] || [];
      if (!eq(blank(stripNotes(fm.get(id)), paths), blank(stripNotes(em.get(id)), paths))) mismatches.push(`message ${id} content/truth differs`);
    }
    for (const id of em.keys()) if (!fm.has(id)) mismatches.push(`message ${id} present only in the erb`);

    assert.equal(mismatches.length, 0,
      `E${n}: fragment (${fragPath(n)}) and full erb (${erbPath(dir)}) have drifted:\n  - ${mismatches.join('\n  - ')}`);
  });
}
