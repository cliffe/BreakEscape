// Cyber Aware regate content fixes (blind persona playtests). Text-level checks on the shells.
// Run with: node --test test/js/ca-regate-content.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
// renderBodyText, the real mail-bridge function, from a temp copy (the copy list of social-mail-bridge).
const jsDir = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const tmp = mkdtempSync(join(tmpdir(), 'ca-regate-'));
writeFileSync(join(tmp, 'package.json'), '{"type":"module"}\n');
for (const rel of [
  'minigames/framework/base-minigame.js', 'minigames/framework/social-overlay.js',
  'utils/display-dashes.js', 'utils/escape-html.js', 'utils/author-html.js', 'ui/modal-stack.js',
  'systems/phish-rules.js', 'systems/global-writer.js', 'systems/captures.js', 'systems/capture-client.js', 'systems/social-influence.js', 'ui/influence-bar.js', 'systems/mail-scheduler.js',
  'systems/mail-ink.js', 'minigames/mail-client/mail-client-minigame.js', 'systems/se-lure-send-client.js', 'minigames/mail-client/mail-reader.js',
  'minigames/mail-client/mail-data.js', 'minigames/mail-client/mail-notification.js',
  'minigames/mail-client/mail-composer.js', 'minigames/mail-client/mail-bridge.js', 'minigames/landing-page-builder/landing-page-model.js'
]) {
  mkdirSync(dirname(join(tmp, rel)), { recursive: true });
  writeFileSync(join(tmp, rel), readFileSync(join(jsDir, rel), 'utf8'));
}
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const { renderBodyText } = await import(pathToFileURL(join(tmp, 'minigames/mail-client/mail-bridge.js')));
const json = (n) => JSON.parse(erb(n));

const erb = (n) => readFileSync(join(root, 'scenarios', n, 'scenario.json.erb'), 'utf8');

test('ca11: only data-rights, disputes, complaints and breaches go to the DPO; contact updates are ordinary work', () => {
  for (const n of ['ca11_misdirected_data', 'ca11_misdirected_data_defend']) {
    const t = erb(n);
    assert.ok(!/see, correct or delete/.test(t), `${n}: still says correct goes to the DPO`);
    assert.match(t, /routine update, (such as|like) a new contact number, is ordinary work/);
    assert.match(t, /Correcting a contact detail on a claim is ordinary work/);
  }
});

test('ca11: teamLine has no fixed bracket about a deleted item', () => {
  for (const n of ['ca11_misdirected_data', 'ca11_misdirected_data_defend']) {
    const t = erb(n);
    assert.ok(!/one you deleted counts/.test(t), n);
    const m = t.match(/"teamLine": "([^"]*)"/);
    assert.ok(m && m[1].includes('{n}'), n);
  }
});

test('ca10: the supplier is Fernside everywhere, no Hatherby', () => {
  assert.ok(!/Hatherby/.test(erb('ca10_downloads_and_fake_checks')));
  const kit = readFileSync(join(root, 'planning_notes/phishing_and_social_engineering/awareness/office_kits/quayholt_insurance.json'), 'utf8');
  assert.ok(!/Hatherby/.test(kit));
});

test('ca02: the careers page lists the HGV driver role the genuine application names', () => {
  const t = erb('ca02_cv_lures');
  assert.match(t, /"id": "blk_vacancy_driver"/);
  assert.match(t, /Also hiring: HGV driver \(Class 1\)/);
  assert.match(t, /the Class 1 driver job on your website/);
});

test('ca13: the "your brief" debrief names the contact list the brief asked for, not a payment', () => {
  const t = erb('ca13_ai_assistant');
  assert.ok(!/small payment banked/.test(t));
  assert.ok(!/small invoice is paid/.test(t));
  assert.match(t, /the brief you handed the assistant is Brightwell's site contact list/);
});

test('ca18: the brief asks for the staff list and address pattern; the debrief and flip follow whether the spray ran', () => {
  const t = erb('ca18_credential_attacks_at_scale');
  assert.ok(!/not individual staff/.test(t), 'brief still steers away from the staff pins');
  assert.match(t, /A spray needs two of them before it can aim at anyone: a list of who works there, and the pattern their email addresses follow/);
  assert.match(t, /"sprayedGlobal": "guess_e18_sprayed"/);
  assert.match(t, /"guess_e18_sprayed": false/);
  assert.match(t, /"flipGuessIntroNoSpray": "The spray needs both the staff names/);
  assert.match(t, /"flipDefenderLineNoSpray"/);
  // the spray claim ("The spray and the stolen list hand a real attacker ...") sits only under the sprayed condition
  const panels = [...t.matchAll(/\{\s*"heading": "([^"]+)",\s*"text": "((?:[^"\\]|\\.)*)"(?:,\s*"condition": "([^"]*)")?/g)];
  const claim = panels.filter((m) => /the spray and the stolen list hand over/.test(m[2]));
  assert.equal(claim.length, 1);
  assert.equal(claim[0][3], 'globalVars.guess_e18_sprayed');
  const noSpray = panels.find((m) => m[1] === 'What a spray would have needed');
  assert.equal(noSpray[3], 'globalVars.guess_e18_landed && !globalVars.guess_e18_sprayed');
  assert.match(noSpray[2], /needs both the staff list and the address pattern to aim at anyone, and you did not note both, so it never ran/);
  assert.equal(panels.find((m) => m[1] === 'What the campaign would have needed')[3], '!globalVars.guess_e18_landed');
  assert.ok(!/sprayed and stuffed from its public pages/.test(t));
});

test('ca18: the no-spray text is true for names-only and pattern-only runs (it names both halves, never "no staff list")', () => {
  const t = erb('ca18_credential_attacks_at_scale');
  assert.ok(!/You built no staff list/.test(t), 'claims no staff list although the names may be pinned');
  for (const key of ['flipGuessIntroNoSpray', 'flipDefenderLineNoSpray']) {
    const m = t.match(new RegExp('"' + key + '": "((?:[^"\\\\]|\\\\.)*)"'));
    assert.ok(m, key);
    assert.match(m[1], /both the staff names and the address pattern/, key);
  }
  assert.ok(!/morning's spray/.test(t), 'the morning attack wording must hold on the no-spray path');
});

test('ca07: the debrief tells one payment story, and the opening card makes no claim about a released payment', () => {
  const t = erb('ca07_voice_ceo');
  const panels = [...t.matchAll(/"heading": "(When the voice wins|Ringing back|What the call bought)",\s*"text": "((?:[^"\\]|\\.)*)"(?:,\s*"condition": "([^"]*)")?/g)];
  assert.equal(panels.length, 3);
  const opening = panels.find((m) => m[1] === 'When the voice wins')[2];
  assert.ok(!/The payment released here/.test(opening));
  assert.ok(!/18,400/.test(opening), 'the Leeds deposit is the attacker-side pretext, not a second debrief payment');
  assert.match(opening, /can be moved on before anyone looks/);
  // the Ashcarr payment appears once as paid (pay or silent) and once as a call that falls apart before any money moves (ringback)
  assert.match(panels.find((m) => m[1] === 'What the call bought')[3], /pay.*silent/);
  assert.equal(panels.find((m) => m[1] === 'Ringing back')[3], "globalVars.kit_ca07_call_choice === 'ringback'");
  assert.match(panels.find((m) => m[1] === 'Ringing back')[2], /before any money moves/);
});

test('ca07: the "When the voice wins" card points at no card that may not show, and the call is the call-taker\'s (no ambient name in an unconditioned card)', () => {
  const t = erb('ca07_voice_ceo');
  assert.ok(!/is in the next card/.test(t), 'a pointer to a conditional card');
  assert.ok(!/in your own seat/.test(t.match(/"heading": "When the voice wins"[\s\S]*?"condition"/)[0]));
  assert.match(t, /Whether the payment left depended on the person who took the call/);
});

test('ca11: teamLine says a checked item still needs reporting; only see/correct/delete are called legal rights, a dispute or complaint goes to the DPO too', () => {
  for (const n of ['ca11_misdirected_data', 'ca11_misdirected_data_defend']) {
    const t = erb(n);
    assert.match(t, /rather than handling them alone\. Anything you only checked still needs reporting/, n);
    // aabf79dc5 (27 Nov): the see-everything-you-hold item and its note were removed on purpose, so nothing may call a request to delete or dispute a legal right any more
    assert.ok(!/data_rights_request|a data access request/.test(t), n);
    assert.ok(!/a complaint about how it was used, is a legal right/.test(t), n);
  }
});

test('ca11: the debrief agrees with the inbox breach', () => {
  const t = erb('ca11_misdirected_data');
  const panel = t.match(/"conceptPanel": \[\s*\{[^}]*?"text": "([^"]*)"/)[1];
  // e03a8b100 (27 Nov): the choice-2 verdict lines (check_then_send, send_wrong_sam) went when the episode became a sheet-marker play stage, so only the debrief and inbox checks remain.
  assert.ok(!/check_then_send|send_wrong_sam/.test(t), 'old choice-2 verdict keys are back');
  // Debrief does not say details never leave, against the inbox breach.
  assert.ok(!/never leave the building/.test(panel), 'debrief still says details never leave');
  assert.match(panel, /slips out anyway/);
  // The inbox item and Yusuf still treat the sheet as already sent outside.
  assert.match(t, /"id": "e11_wrong_sam_breach"/);
  const ink = readFileSync(join(root, 'scenarios/_office_kit/ink/yusuf_demir_ambient.ink'), 'utf8');
  assert.match(ink, /had already gone outside Carrholme/);
});

test('ca07 D287: the brief before the calls says caller ID can be faked, and voicemail 1 feedback says a matching number is not proof', () => {
  for (const n of ['ca07_voice_ceo', 'ca07_voice_ceo_defend']) {
    const t = erb(n);
    assert.match(t, /Nobody will ask whether a voice sounded real: what counts is what each message asks you to do\. Caller ID can be faked, so the number on the screen alone doesn't prove who is calling\./, n);
    assert.match(t, /"default": "The number matched, but that alone doesn't prove it\. It asks you to do nothing/, n);
  }
  const frag = readFileSync(join(root, 'planning_notes/phishing_and_social_engineering/awareness/e7/defend.json'), 'utf8');
  assert.match(frag, /Caller ID can be faked/);
  assert.match(frag, /The number matched, but that alone doesn't prove it\./);
});

test('ca10 D286: the shell has a debrief line per host and the schema knows the key', () => {
  const t = erb('ca10_downloads_and_fake_checks');
  const b = t.match(/"debriefHostLineByHost": \{([^}]*)\}/)[1];
  for (const h of ['genuine', 'lookalike', 'unrelated']) assert.match(b, new RegExp('"' + h + '": "'));
  assert.match(readFileSync(join(root, 'scripts/scenario-schema.json'), 'utf8'), /"debriefHostLineByHost"/);
});

// ── ca13 build (assistant approval, draft guard) ─────────────────────────────────

test('ca13 (a): D has the desk station, its exercise with draft and closeGuard, the task, the conclude global and the desk mapping last', () => {
  const D = json('ca13_ai_assistant_defend');
  const ex = D.social.exercises.find((e) => e.id === 'e13_assist_desk');
  assert.ok(ex, 'exercise e13_assist_desk');
  assert.equal(ex.scene, 'assistant-chat');
  assert.ok(ex.config.draft && ex.config.closeGuard, 'draft and closeGuard');
  const desk = D.rooms.training_room.objects.find((o) => o.type === 'exercise-station');
  assert.equal(desk.minigameData.exerciseId, 'e13_assist_desk');
  const tasks = D.objectives.flatMap((o) => o.tasks.map((t) => t.taskId));
  assert.ok(tasks.includes('check_assistant_draft'));
  const aim = D.objectives.find((o) => o.tasks.some((t) => t.taskId === 'check_assistant_draft'));
  assert.ok(aim.concludeRequires.globals.includes('e13_assist_desk_done'));
  const maps = D.rooms.training_room.npcs.find((n) => n.id === 'gwen_pritchard').eventMappings;
  assert.equal(maps[maps.length - 1].eventPattern, 'global_variable_changed:e13_assist_desk_done', 'appended last: the server keys mappings by index');
});

test("ca13 (b): S's two \"as you'd read it\" rows equal the rendered body of the sent templates", () => {
  const S = json('ca13_ai_assistant');
  const templates = S.social.templates;
  const by = S.social.awarenessEpisode.assistant.summarise.byChoice;
  for (const id of ['inject_contacts', 'pretext_invoice']) {
    const rows = by[id].approval.review.rows;
    const row = rows.find((r) => /as you'd read it/.test(r.label));
    const expected = renderBodyText({ templates: { greeting: 'greet_plain', pretext: id, ask: 'ask_attach' } }, templates, null);
    assert.equal(row.text, expected, id);
  }
});

test('ca13 (c): neither Gwen ink file says red team or authorised exercise', () => {
  for (const n of ['ca13_ai_assistant', 'ca13_ai_assistant_defend']) {
    const ink = readFileSync(join(root, 'scenarios', n, 'ink/gwen_pritchard.ink'), 'utf8');
    assert.ok(!/red team|authorised exercise/i.test(ink), n);
  }
});

test('ca13 (d): draft.feedback.missed is the same in S and D and does not say "would have"', () => {
  const s = json('ca13_ai_assistant').social.awarenessEpisode.assistant.draft.feedback;
  const d = json('ca13_ai_assistant_defend').social.exercises.find((e) => e.id === 'e13_assist_desk').config.draft.feedback;
  assert.equal(s.missed, d.missed);
  assert.ok(!/would have/.test(s.missed));
  assert.equal(s.caught, d.caught);
});

test("ca13 (e): S's button and both \"You asked for\" rows mention filing invoices; the plain reply does not say nothing else to action", () => {
  const sum = json('ca13_ai_assistant').social.awarenessEpisode.assistant.summarise;
  assert.match(sum.button, /file invoices/i);
  const asked = [sum.approval, sum.byChoice.inject_contacts.approval, sum.byChoice.pretext_invoice.approval]
    .map((a) => a.review.rows.find((r) => /You asked for/.test(r.label)).text);
  for (const t of asked) assert.match(t, /invoices filed/i);
  assert.ok(!/Nothing else to action/.test(sum.byChoice.pretext_invoice.reply));
  assert.match(sum.byChoice.pretext_invoice.reply, /file it/i, 'the plain reply offers the filing');
});
