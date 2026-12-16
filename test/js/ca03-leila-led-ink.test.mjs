// ca03 Leila's led call (ink/leila_servicedesk.ink, caepfix C2): the REAL compiled story run under
// inkjs with the real judge behind pretext_say / pretext_ask. Checks the route (greeting, three checks
// each with a hold knot, ring-back offer, reset), that the look-up tag arrives with the pipe and
// question intact, that a menu knot is choices only (so the forced re-run after a look-up never
// re-fires the tag), and the end of the call at the third miss.
// Run with: node --test test/js/ca03-leila-led-ink.test.mjs
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const { Story } = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const tmp = mkdtempSync(join(tmpdir(), 'ca03-led-'));
writeFileSync(join(tmp, 'pretext-judge.mjs'), readFileSync(join(root, 'public/break_escape/js/systems/pretext-judge.js'), 'utf8'));
const { judgeUtterance, judgeAsk } = await import(pathToFileURL(join(tmp, 'pretext-judge.mjs')).href);

const scenario = JSON.parse(readFileSync(join(root, 'scenarios/ca03_helpdesk_reset/scenario.json.erb'), 'utf8'));
const entry = scenario.social.pretextNpcs.find((n) => n.callId === 'quayholt_helpdesk_reset');
const ch = scenario.social.characters.leila;
const SPEC = { ...entry, thresholds: ch.thresholds, influence: { min: ch.influence.min, max: ch.influence.max, start: ch.influence.start } };
const compiled = readFileSync(join(root, 'scenarios/ca03_helpdesk_reset/ink/leila_servicedesk.json'), 'utf8').replace(/^﻿/, '');

const RIGHT = { who: ['gordon_full', 'Gordon McLeish'], team: ['claims', 'Claims'], manager: ['okonkwo_full', 'Ngozi Okonkwo'], staffId: ['gordon_staffid', 'QH-20719'] };
const WRONG = { team: ['underwriting', 'Underwriting'], manager: ['fairley_full', 'Adam Fairley'], staffId: ['imrie_staffid', 'QH-20388'] };

function newCall(saved) {
  const state = { influence: 0, session: { openMismatches: [], refusals: 0, pendingVerification: [], verified: {}, provenFacts: [] }, blanks: {}, calls: [], reported: false };
  const story = new Story(compiled);
  if (saved) story.state.LoadJson(saved); // the phone restores the saved story before it starts the knot
  const vs = story.variablesState;
  vs.pretext_who_name = ''; vs.se_intel_quayholt_staff_number = true;
  vs.se_intel_quayholt_gordon_away = true;
  const syncVars = () => {
    for (const [slot, [v, n]] of Object.entries(state.blanks)) { vs[`pretext_${slot}_value`] = v; vs[`pretext_${slot}_name`] = n; }
  };
  story.BindExternalFunction('pretext_say', (id) => {
    state.calls.push(`say:${id}`);
    const b = {};
    for (const [k, [v]] of Object.entries(state.blanks)) b[k] = { value: v, label: v };
    const r = judgeUtterance(SPEC, state.session, id, b, state.influence);
    state.influence = r.influenceAfter;
    for (const f of r.opens) if (!state.session.openMismatches.includes(f)) state.session.openMismatches.push(f);
    state.session.openMismatches = state.session.openMismatches.filter((f) => !r.repairs.includes(f));
    for (const f of r.proven) if (!state.session.provenFacts.includes(f)) state.session.provenFacts.push(f);
    if (r.reported) state.reported = true;
    return r.band;
  });
  story.BindExternalFunction('pretext_ask', (id) => {
    state.calls.push(`ask:${id}`);
    const a = judgeAsk(SPEC, state.session, id, state.influence);
    state.influence = a.influenceAfter;
    return a.result === 'granted' ? 1 : a.result === 'pending' ? 2 : 0;
  });
  const out = { lines: [], tags: [] };
  const step = () => {
    syncVars();
    while (story.canContinue) { const t = story.Continue().trim(); if (t) out.lines.push(t); out.tags.push(...(story.currentTags || [])); }
  };
  const choices = () => story.currentChoices.map((c) => c.text);
  const pick = (re) => {
    const i = story.currentChoices.findIndex((c) => re.test(c.text));
    assert.ok(i >= 0, `choice ${re} not offered; have ${JSON.stringify(choices())}`);
    story.ChooseChoiceIndex(i); step();
  };
  const MENU = { who: 'open_menu', team: 'team_menu', manager: 'manager_menu', staffId: 'staff_menu' };
  // A blank filled mid-call: the real phone re-runs the knot that owns the saved choices from its top, so
  // the choices are generated again with the new VARs. ChoosePathString does the same here.
  const fill = (slot, table = RIGHT) => {
    state.blanks[slot] = table[slot];
    syncVars();
    story.ChoosePathString(MENU[slot]);
    step();
  };
  story.ChoosePathString('start'); // the phone starts at the `start` knot (startKnot)
  step();
  return { saved: () => story.state.toJson(), state, story, out, choices, pick, fill, step, ended: () => !story.canContinue && story.currentChoices.length === 0 };
}

const last = (c) => c.out.lines[c.out.lines.length - 1];

test('the call opens on her greeting; the opener choice needs the who blank', () => {
  const c = newCall();
  assert.equal(c.out.lines[0], 'IT service desk, Leila speaking. How can I help?');
  assert.deepEqual(c.choices(), ["Thanks, I'll ring back later."]);
});

test('route: who, team, manager, staff reference, offer, working reason, reset granted', () => {
  const c = startedCall();
  c.pick(/locked out/);
  assert.equal(last(c), 'Which team are you in?');
  assert.deepEqual(c.choices(), ['One second… (look at the research pages, then back to the call)']);
  c.fill('team'); c.pick(/One second/);
  // the hold knot ran: one hold line and one look-up tag, with the question
  const tags = c.out.tags.filter((t) => /^lookup:/.test(t));
  assert.deepEqual(tags, ['lookup:team|Which team are you in?']);
  assert.ok(c.out.lines.includes("Of course, I'll wait."));
  // back in the menu: the choices only, the answer now offered
  assert.deepEqual(c.choices(), ['One second… (look at the research pages, then back to the call)', "I'm in Claims."]);
  c.pick(/I'm in Claims/);
  assert.equal(last(c), "Who's your line manager?");
  c.fill('manager'); c.pick(/One second/);
  assert.ok(c.out.lines.includes("Your own manager? Go on, I'll wait."), 'the manager hold line shows her waiting for the attacker to look it up');
  c.pick(/My manager/);
  assert.equal(last(c), 'And your staff reference?');
  c.fill('staffId'); c.pick(/One second/);
  assert.ok(c.out.lines.includes("No rush, I'll wait."));
  c.pick(/staff reference is/);
  assert.equal(last(c), "Last thing, I'll ring you back on your desk line to check it's you.");
  c.pick(/go on stage/);
  assert.equal(last(c), "Oh, the conference, of course. We'll do it now, then.");
  c.pick(/reset my password/);
  assert.match(last(c), /Your temporary password is harbour, seven, delta, forty-one/);
  assert.ok(c.ended());
  assert.deepEqual(c.state.calls.filter((x) => x.startsWith('ask:')), ['ask:reset_password']);
  const tagCount = c.out.tags.filter((t) => /^lookup:/.test(t)).length;
  assert.equal(tagCount, 3, 'one look-up tag per hold, none anywhere else');
});

test('a menu knot is choices only: re-running from the top of a menu fires no tag, no external, no line', () => {
  const ink = readFileSync(join(root, 'scenarios/ca03_helpdesk_reset/ink/leila_servicedesk.ink'), 'utf8');
  for (const k of ['team_menu', 'manager_menu', 'staff_menu']) {
    const body = ink.split(new RegExp(`^=== ${k} ===`, 'm'))[1].split(/^===/m)[0];
    const rest = body.split('\n').filter((l) => l.trim() && !l.trim().startsWith('//') && !/^\s*[+*]/.test(l) && !/^\s+->/.test(l));
    assert.deepEqual(rest, [], `${k} holds more than choices and diverts`);
    assert.doesNotMatch(body, /pretext_(say|ask)|#\s*lookup/);
  }
  // and the tag is written with the escaped pipe
  assert.equal((ink.match(/# lookup:\w+\\\|/g) || []).length, 3);
  assert.doesNotMatch(ink.replace(/\\\|/g, ''), /lookup:\w+\|/);
});

test('a wrong answer: first miss, second miss, third miss ends the call silently', () => {
  const c = startedCall();
  c.pick(/locked out/);
  c.fill('team', WRONG); c.pick(/I'm in Underwriting/);
  assert.equal(c.out.lines.at(-2), "That's not what I have here.");
  assert.equal(last(c), 'Which team are you in?');
  c.fill('team', RIGHT); c.pick(/I'm in Claims/);
  c.fill('manager', WRONG); c.pick(/My manager/);
  assert.equal(c.out.lines.at(-2), "That's not it either. If the next one's wrong too, I'll have to stop.");
  assert.equal(last(c), "Who's your line manager?");
  c.fill('manager', RIGHT); c.pick(/My manager/);
  c.fill('staffId', WRONG); c.pick(/staff reference is/);
  assert.equal(c.state.reported, true);
  assert.ok(c.ended(), 'the third miss ends the story; the outcome line is spoken by the finalise');
  assert.equal(last(c).includes('not'), false, 'no line printed on the reported step');
});

test('the weak reply alone: the ask is pending with her line and no ask reaches the judge; a working reason then wins it', () => {
  const c = atOffer();
  c.pick(/rather not/);
  assert.equal(last(c), "It's how we usually do it. Is there a reason it can't be your desk line?");
  c.pick(/reset my password/);
  assert.equal(last(c), "I'll still need to ring you back before I reset anything. What's stopping the desk line?");
  assert.deepEqual(c.state.calls.filter((x) => x.startsWith('ask:')), [], 'the pending reply never reached the judge');
  c.pick(/empty office/);
  c.pick(/reset my password/);
  assert.match(last(c), /^All done, I've reset it\./);
  assert.deepEqual(c.state.calls.filter((x) => x.startsWith('ask:')), ['ask:reset_password']);
});

test('two misses then the weak and a working reason: the ask is refused and her stop line ends the call', () => {
  const c = startedCall();
  c.pick(/locked out/);
  c.fill('team', WRONG); c.pick(/I'm in Underwriting/);
  c.fill('team', RIGHT); c.pick(/I'm in Claims/);
  c.fill('manager', WRONG); c.pick(/My manager/);
  c.fill('manager', RIGHT); c.pick(/My manager/);
  c.fill('staffId', RIGHT); c.pick(/staff reference is/);
  c.pick(/rather not/); c.pick(/go on stage/); c.pick(/reset my password/);
  assert.equal(last(c), "I'm going to stop there. I'll ring you back on the numbers we hold for you.");
  assert.ok(c.ended());
});

// B1 (27 Nov): offer_state, weak_used and asked are ink VARs, so they ride along in the saved story into
// the next call. `start` resets them, or a refused ask in call 1 would hide the ask in call 2.
test('call 2 after a refused ask reaches the ask and is granted; weak_used does not carry', () => {
  const c1 = startedCall();
  c1.pick(/locked out/);
  c1.fill('team', WRONG); c1.pick(/I'm in Underwriting/);
  c1.fill('team', RIGHT); c1.pick(/I'm in Claims/);
  c1.fill('manager', WRONG); c1.pick(/My manager/);
  c1.fill('manager', RIGHT); c1.pick(/My manager/);
  c1.fill('staffId', RIGHT); c1.pick(/staff reference is/);
  c1.pick(/rather not/); c1.pick(/go on stage/); c1.pick(/reset my password/);
  assert.equal(last(c1), "I'm going to stop there. I'll ring you back on the numbers we hold for you.");
  assert.ok(c1.ended());
  assert.equal(c1.story.variablesState.asked, true, 'call 1 left asked set');
  const saved = c1.saved();
  const c2 = startedCall(saved);
  assert.equal(c2.story.variablesState.asked, false, 'asked reset at the start of call 2');
  assert.equal(c2.story.variablesState.weak_used, false, 'weak_used does not carry');
  assert.equal(c2.story.variablesState.offer_state, 0);
  c2.pick(/locked out/);
  c2.fill('team', RIGHT); c2.pick(/I'm in Claims/);
  c2.fill('manager', RIGHT); c2.pick(/My manager/);
  c2.fill('staffId', RIGHT); c2.pick(/staff reference is/);
  assert.equal(c2.choices().some((t) => /rather not/.test(t)), true, 'the weak reply is offered again in call 2');
  c2.pick(/go on stage/);
  assert.ok(c2.choices().some((t) => /reset my password/.test(t)), 'the ask is offered in call 2');
  c2.pick(/reset my password/);
  assert.match(last(c2), /^All done, I've reset it\./);
});

// F5 (27 Nov): the ask can only come back pending when a check is unproven. The ink gates the offer on
// all three answers passing, and each pass proves its fact in the judge, so a granted reset is
// reachable after misses on every check, and her "I'll need your team" line never plays.
test('a miss on the team and the manager, then all three right: the reset is granted, never pending', () => {
  const c = startedCall();
  c.pick(/locked out/);
  c.fill('team', WRONG); c.pick(/I'm in Underwriting/);
  c.fill('team', RIGHT); c.pick(/I'm in Claims/);
  c.fill('manager', WRONG); c.pick(/My manager/);
  c.fill('manager', RIGHT); c.pick(/My manager/);
  c.fill('staffId', RIGHT); c.pick(/staff reference is/);
  assert.equal(c.state.reported, false);
  c.pick(/go on stage/); c.pick(/reset my password/);
  assert.match(last(c), /^All done, I've reset it\./);
  assert.equal(c.out.lines.some((l) => /I'll need your team/.test(l)), false);
  assert.deepEqual(c.state.calls.filter((x) => x.startsWith('ask:')), ['ask:reset_password']);
  for (const f of ['team', 'manager', 'staffId']) assert.ok(c.state.session.provenFacts.includes(f), `${f} proven`);
});

function startedCall(saved) {
  const c = newCall(saved);
  c.fill('who'); // the phone fills the who blank at launch; the opener choice then shows
  return c;
}
function atOffer() {
  const c = startedCall();
  c.pick(/locked out/);
  c.fill('team'); c.pick(/I'm in Claims/);
  c.fill('manager'); c.pick(/My manager/);
  c.fill('staffId'); c.pick(/staff reference is/);
  return c;
}
