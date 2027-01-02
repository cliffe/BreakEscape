// The deduction board's pure model and fixed strings (deduction plan §6.2, §6.3, §11.4; packet P10-H1).
//  - board model: cells in fact order and their states, counts, what is left per slot, stakes lines,
//    the final call, locked marks, the nudge, nouns, the twelve overridable strings and notes mode;
//  - debrief model: why lines, settling, alreadyHeld, byCount, early calls, notes, the no-blame order,
//    the summary, destroyed and saved lines, and no raw id in any text;
//  - the retry model names nothing; the engine strings hold none of the banned terms.
// Fixtures: test/js/fixtures/social/deduction-board.json (B and A, built from the plan's data).
// Run with: bin/test-js test/js/social-deduction-board-model.test.mjs

import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'social-deduction-board-model-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of ['systems/social-deduction.js', 'systems/deduction-strings.js', 'utils/global-condition.js', 'utils/parse-literal.js', 'minigames/intel-board/deduction-model.js', 'minigames/intel-board/casebook-entries.js']) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}
const M = await import(pathToFileURL(join(dir, 'minigames/intel-board/deduction-model.js')).href);
const D = await import(pathToFileURL(join(dir, 'systems/social-deduction.js')).href);
const STR = await import(pathToFileURL(join(dir, 'systems/deduction-strings.js')).href);
const FX = JSON.parse(readFileSync(join(here, 'fixtures/social/deduction-board.json'), 'utf8'));

const clone = (o) => JSON.parse(JSON.stringify(o));
const ALL = (k) => Object.keys(FX[k].intelFacts);

// The browser's public view: held cells only in intelFacts.
function pub(k, held = [], mutate) {
    const fx = clone(FX[k]);
    const social = { deduction: fx.deduction, people: fx.people, intelFacts: {} };
    for (const f of held) social.intelFacts[f] = fx.intelFacts[f];
    if (mutate) mutate(social);
    const globals = {};
    for (const f of held) globals[`se_intel_${f}`] = true;
    return { social, globals };
}

// What the server stores at one verdict, from the held set at that moment.
function stored(k, held, suspect, outcomeOf) {
    const fx = clone(FX[k]);
    const ev = D.evaluateSuspect(suspect, held, fx.deduction, fx.intelFacts);
    const decided = ev.status !== 'undetermined';
    return {
        decided,
        deciders: decided ? D.heldDeciders(suspect, held, fx.deduction, fx.intelFacts) : [],
        settling: decided ? [] : D.settlingFacts(suspect, held, fx.deduction, fx.intelFacts),
        byCount: ev.byCount,
        outcome: outcomeOf
    };
}

// The reveal-merged social for the debrief: every cell, with deduction.reveal.
function revealed(k, spec, mutate) {
    const fx = clone(FX[k]);
    const social = { deduction: fx.deduction, people: fx.people, intelFacts: fx.intelFacts };
    social.deduction.reveal = { ...fx.reveal, suspects: {} };
    for (const [s, v] of Object.entries(spec.suspects || {})) social.deduction.reveal.suspects[s] = stored(k, v.held, s, v.outcome);
    if (spec.reveal) Object.assign(social.deduction.reveal, spec.reveal);
    if (mutate) mutate(social);
    const globals = { ...(spec.globals || {}) };
    for (const f of spec.heldNow || []) globals[`se_intel_${f}`] = true;
    return { social, globals };
}

const strings = (node, skip, out = []) => {
    if (typeof node === 'string') out.push(node);
    else if (Array.isArray(node)) node.forEach((n) => strings(n, skip, out));
    else if (node && typeof node === 'object') for (const [key, v] of Object.entries(node)) if (!skip.has(key)) strings(v, skip, out);
    return out;
};
const ID_KEYS = new Set(['id', 'fact', 'clue', 'slot', 'profile', 'kind', 'value', 'how', 'outcome', 'mark', 'status', 'join', 'state', 'outcomeIcon', 'nudgeHow', 'noBlame', 'because', 'confirmations', 'faded', 'recovered', 'favours']);

// ---------------------------------------------------------------- the board

test('cells come in fact order with their state; hidden and destroyed cells carry no clue, label or marked flag', () => {
    const { social, globals } = pub('B', ['b_okoro_access', 'b_haddad_device']);
    globals['ded_faded:b_lindqvist_device'] = true;
    const m = M.buildDeductionModel(social, globals, {});
    const okoro = m.suspects[0];
    assert.deepEqual(okoro.slots.map((y) => y.id), ['access', 'device', 'grievance']);
    assert.equal(okoro.slots[0].cells[0].fact, 'b_okoro_access');
    assert.equal(okoro.slots[0].cells[0].state, 'shown');
    assert.equal(okoro.slots[0].cells[0].label, 'Okoro: server room, outside her role');
    assert.equal(okoro.slots[0].cells[0].clue, 'access_out_of_role');
    assert.equal(okoro.slots[1].cells[0].state, 'hidden');
    const hidden = okoro.slots[1].cells[0];
    assert.deepEqual([hidden.clue, hidden.label, hidden.marked], [null, null, null]);
    assert.equal(hidden.text, 'Hidden');
    assert.equal(hidden.aria, 'Devices on the network: Hidden');
    const lind = m.suspects[1].slots[1].cells[0];
    assert.equal(lind.state, 'destroyed');
    assert.deepEqual([lind.clue, lind.label, lind.marked], [null, null, null]);
    assert.equal(lind.text, 'Evidence destroyed');
    assert.deepEqual(m.faded, ['b_lindqvist_device']);
    // no clue id leaks through a hidden or destroyed cell
    assert.ok(!JSON.stringify([hidden, lind]).includes('personal_device'));
});

test('recovered: a faded fact now held reads "<label> (recovered)" with its aria text', () => {
    const { social, globals } = pub('B', ['b_okoro_access']);
    globals['ded_faded:b_okoro_access'] = true;
    const m = M.buildDeductionModel(social, globals, {});
    const cell = m.suspects[0].slots[0].cells[0];
    assert.equal(cell.state, 'shown');
    assert.equal(cell.recovered, true);
    assert.equal(cell.text, 'Okoro: server room, outside her role (recovered)');
    assert.equal(cell.aria, 'Server room access: Okoro: server room, outside her role, recovered');
    assert.deepEqual(m.recovered, ['b_okoro_access']);
});

test('progress and card progress use the singular for one, and count destroyed evidence only when above zero', () => {
    const { social, globals } = pub('B', ['b_okoro_access', 'b_lindqvist_access']);
    const m = M.buildDeductionModel(social, globals, {});
    assert.deepEqual([m.progress.found, m.progress.total], [2, 12]);
    assert.equal(m.progress.line, '2 of 12 clues found');
    assert.equal(m.suspects[0].progressLine, '1 of 3 clues found.');
    globals['ded_faded:b_okoro_device'] = true;
    const m2 = M.buildDeductionModel(social, globals, {});
    assert.equal(m2.suspects[0].progressLine, '1 of 3 clues found. 1 evidence destroyed.');
    assert.equal(m2.suspects[0].destroyed, 1);
    const one = pub('B', [], (s) => { s.deduction.skeleton = { b_okoro_access: s.deduction.skeleton.b_okoro_access }; s.deduction.suspects = ['ded_b_okoro']; });
    const m3 = M.buildDeductionModel(one.social, one.globals, {});
    assert.equal(m3.suspects[0].progressLine, '0 of 1 clue found.');
    assert.equal(STR.grantNotice(STR.deductionStrings(), 1, 'the badge log'), 'Noted: 1 clue from the badge log');
    assert.equal(STR.grantNotice(STR.deductionStrings(), 4, 'the badge log'), 'Noted: 4 clues from the badge log');
    assert.equal(STR.grantNotice(STR.deductionStrings(), 1), 'Noted: 1 clue');
    assert.equal(STR.grantNotice(STR.deductionStrings(), 2, ''), 'Noted: 2 clues');
});

test('isNew is true for a shown cell with no ded_seen global and false once seen', () => {
    const { social, globals } = pub('B', ['b_okoro_access', 'b_lindqvist_access']);
    globals['ded_seen:b_okoro_access'] = true;
    const m = M.buildDeductionModel(social, globals, {});
    assert.equal(m.suspects[0].slots[0].cells[0].isNew, false);
    assert.equal(m.suspects[1].slots[0].cells[0].isNew, true);
    assert.equal(m.suspects[0].slots[1].cells[0].isNew, false, 'a hidden cell is never new');
});

test('count lines: default form, found names, none yet, all found, and an authored countLine replaces the first part', () => {
    const { social, globals } = pub('B', ['b_okoro_access', 'b_lindqvist_access']);
    const m = M.buildDeductionModel(social, globals, {});
    const byClue = Object.fromEntries(m.counts.map((c) => [c.clue, c]));
    assert.equal(byClue.access_out_of_role.line, 'Went in outside their role: 2 in this case. Found: Ngozi Okoro, Erik Lindqvist (all found).');
    assert.deepEqual(byClue.access_out_of_role.foundOn, ['Ngozi Okoro', 'Erik Lindqvist']);
    assert.equal(byClue.access_in_role.line, 'Went in for their own work: 2 in this case. Found: none yet.');
    assert.deepEqual(m.counts.map((c) => c.clue).slice(0, 2), ['access_out_of_role', 'access_in_role'], 'grouped by slot, in clues order');
    const authored = pub('B', ['b_okoro_access'], (s) => { s.deduction.clues.access_out_of_role.countLine = 'Two people were in the room out of hours.'; });
    const m2 = M.buildDeductionModel(authored.social, authored.globals, {});
    assert.equal(m2.counts[0].line, 'Two people were in the room out of hours. Found: Ngozi Okoro.');
    assert.equal(m2.labels.countsSummary, `Clue counts (${m2.counts.length})`);
});

test('remainingBySlot on A: "Still hidden here: 2 clues, both Dr Okafor\'s. Not yet found: brass key, 1 notebook."', () => {
    const held = ALL('A').filter((f) => !['a_okafor_carry_1', 'a_okafor_carry_2'].includes(f));
    const { social, globals } = pub('A', held);
    const m = M.buildDeductionModel(social, globals, {});
    assert.equal(m.remainingBySlot.length, 1, 'a slot with nothing hidden is left out');
    const r = m.remainingBySlot[0];
    assert.equal(r.slot, 'carry');
    assert.equal(r.hidden, 2);
    assert.deepEqual(r.hiddenBy, [{ name: 'Dr Adaeze Okafor', n: 2 }]);
    assert.deepEqual(r.unseen, [{ label: 'brass key', n: 1 }, { label: 'notebook', n: 1 }]);
    assert.equal(r.line, "Still hidden here: 2 clues, both Dr Adaeze Okafor's. Not yet found: brass key, 1 notebook.");
    // two suspects, and the singular
    const held2 = ALL('A').filter((f) => !['a_okafor_carry_1', 'a_venn_carry_1', 'a_venn_want'].includes(f));
    const m2 = M.buildDeductionModel(...Object.values(pub('A', held2)), {});
    const carry = m2.remainingBySlot.find((x) => x.slot === 'carry');
    assert.equal(carry.line, "Still hidden here: 2 clues, 1 Dr Adaeze Okafor's and 1 Helen Venn's. Not yet found: brass key, 1 ward charm.");
    const want = m2.remainingBySlot.find((x) => x.slot === 'want');
    assert.equal(want.line, "Still hidden here: 1 clue, Helen Venn's. Not yet found: wants funding.");
});

test('stakes line for each rigidity, hidden, the retry rule and the score suffix', () => {
    const line = (mutate, opts) => M.buildDeductionModel(...Object.values(pub('B', [], (s) => mutate(s.deduction.stakes, s.deduction))), {}, opts).stakes.line;
    assert.equal(line((st) => { st.rigidity = 'light'; }), 'Stakes: a wrong call shows in the debrief.');
    assert.equal(line((st) => { st.rigidity = 'costly'; }), 'Stakes: a wrong call will change what you can do next.');
    assert.equal(line((st) => { st.rigidity = 'strict'; }), 'Stakes: one wrong or missed call loses the mission.');
    assert.equal(line((st) => { st.disclosure = 'hidden'; }), 'The stakes are not known.');
    assert.equal(line((st) => { st.scoreLine = true; }), 'Stakes: a wrong call shows in the debrief. A wrong or missed call also costs part of your score.');
    assert.equal(line((st) => { st.scoreLine = true; }, { hideScore: true }), 'Stakes: a wrong call shows in the debrief.');
    // B's own data: no score suffix
    assert.ok(!M.buildDeductionModel(...Object.values(pub('B')), {}).stakes.line.includes('score'));
    assert.equal(M.buildDeductionModel(...Object.values(pub('B')), {}).stakes.briefText, "Anyone you name will be looked into. Anyone you don't is cleared.");
    const hidden = M.buildDeductionModel(...Object.values(pub('B', [], (s) => { s.deduction.stakes.disclosure = 'hidden'; })), {});
    assert.equal(hidden.stakes.briefText, null);
});

test('A\'s strings: each of A\'s twelve overridable rows returns A\'s text; every other row is byte-identical', () => {
    // fifty-two: twelve, EP1's four, BF-E2's three, R3-E1's two (countsHeadingGrid, nudgeSummary), lodge L E4/E5's four and the icon board's twenty (fifteen, then its five small words) and the Deduced stamp word (deducedStamp) and MCI J's routeHeld and J2's routeFaded
    // 78: the casebook legend's six (legendHeading, legendStar, legendMail, legendNew, keyMark, supplyMarkedWord)
    // 82: EH1's gone-quiet four (quietShort, tileQuiet, cellQuiet, cardQuiet)
    // 83: toastFinishHeld (the line for a Finish refused while the debrief is held)
    // 84: keyBar (the errand page's line about the talk meter)
    // 88: the body search's four (searchLabel, searching, searchNothing, searchPockets)
    // 89: searchKnown (a search of a cultist whose cells are all held already)
    // 93: the revolver's three (shotConfirm, shotConfirmYes, shotWitnesses)
    // 94: accuseConfirmNoErrand and tileQuietText came in on two branches that both wrote 93
    // 105: topic clues' eleven (askNoOpener, askCap, needsClue, breakinKnown, askOutOfReach, askTalkClosed, askClosed, askYourself, askBack, breakinHeading, breakinLeave)
    // 107: the break-in's two refusals (breakinNotOpen, breakinNothingNew); 108: askFailed (a failed or busy ask or break-in)
    // 131: the casebook book's twenty (bookCertain ... bookNoCopies, bookCloseClue ... bookNotes) and the origin line's three (originIn, originPhone, originEmail), from be0/casebook-book
    // 135: the book's outcome words (bookTruthClear, bookSummaryNamed, bookSummaryWrong, bookSummaryClear)
    // 138: the book's why line and missing clue in a person's words, and its heading over hearsay (bookWhyNo, bookWhyNoClue, bookHeadingTold), from be0/casebook-book
    // 142/143: casebook-book's later rows (bookKeyGuilty, bookNotes, originIn, ...) took it to 143 without this count
    // 159: the door log that opens one name, sixteen (logPickIntro ... logPickClosed, RULES_V63_SPEC.md section 1)
    // 165: the clue live fixes' six (hearsayAsked, bookCountsKeyOnly, bookKeyCopies, bookToldSame, questInOrder, questNotInOrder)
    // 167: a topic case's proved-false line (bookWrongShows, bookWrongShow)
    // 168: a topic case's gate line (questGateOutside)
    // 170: the Ask about list's count (askLeftMany, askLeftOne)
    // 171: an errand whose clue you had (errandKnew)
    // 174: the break-in's find in its window (breakinFound, breakinFoundLine)
    // 175: the Ask about list's cost line (askCostLine)
    // 176: who was stopped on proof (threatStopped)
    // 179: the Counts page's people line (bookHaveOne, bookHaveMany) and the refusal of a certain topic (askKnown)
    // 180: a member beaten without proof (stayedNoProof)
    // 181: the question before a call with no way back (makeCallAsk)
    // 182: the Ask about list when only hearsay is held about someone (askHeardOnly)
    // 188: the Key tab's six (bookToKey, bookKeyBack, bookKeyOnLine, bookKeyOnLines, bookKeyOnNone, bookKeySaysNo)
    // 189: the person page's usual place line (bookUsualPlace)
    // 191: the warning before the last mistake (searchTip, lastMistakeEnds); 192: the line for somebody who already showed their side (accuseKnown)
    // 205: influence (influenceHave, influenceCost, influenceNeeds, the eight influenceWay rows, moodLower) and favourDone
    assert.equal(STR.OVERRIDABLE_KEYS.length, 205, 'a new overridable row updates this count');
    const base = STR.deductionStrings({});
    const a = STR.deductionStrings(FX.A.deduction.strings);
    for (const k of Object.keys(FX.A.deduction.strings)) assert.ok(STR.OVERRIDABLE_KEYS.includes(k), k);
    for (const k of STR.OVERRIDABLE_KEYS) assert.equal(a[k], FX.A.deduction.strings[k] ?? base[k], k);
    assert.equal(Object.keys(FX.A.deduction.strings).length, 12);
    const ep1 = STR.deductionStrings({ fightConfirm: 'F <name>', fightConfirmFight: 'Go', fightConfirmNotYet: 'Wait', debriefNamedByFight: 'By fight.' });
    assert.deepEqual([ep1.fightConfirm, ep1.fightConfirmFight, ep1.fightConfirmNotYet, ep1.debriefNamedByFight], ['F <name>', 'Go', 'Wait', 'By fight.']);
    for (const k of Object.keys(base)) if (!STR.OVERRIDABLE_KEYS.includes(k)) assert.equal(a[k], base[k], k);
    // an unknown key is ignored, a blank one is ignored
    const odd = STR.deductionStrings({ stakesLight: 'nope', stakesStrict: '  ', madeUp: 'x' });
    assert.deepEqual(odd, base);
    // the model reads them
    const m = M.buildDeductionModel(...Object.values(pub('A', [], (s) => { s.deduction.stakes.rigidity = 'costly'; })), {});
    assert.equal(m.stakes.line, 'Stakes: a wrong call will change what you can do next. They notice who is asking.');
    // strict with retry 1 uses the Text even with an override
    const strict = (retry) => M.buildDeductionModel(...Object.values(pub('A', [], (s) => { s.deduction.stakes.rigidity = 'strict'; s.deduction.stakes.retry = retry; })), {}).stakes.line;
    assert.equal(strict(0), 'Stakes: one wrong or missed call loses the mission. There is no second chance.');
    assert.equal(strict(1), 'Stakes: one wrong or missed call loses the mission.');
    // an override's placeholders are filled as in the Text
    const filled = STR.fillString(a.verdictRecorded, { name: 'Imogen Marsh', 'kind word': 'accused' });
    assert.equal(filled, "Verdict recorded: Imogen Marsh, accused. You'll learn whether you were right when the case closes.");
    assert.equal(STR.fillString(base.verdictRecorded, { name: 'Imogen Marsh', 'kind word': 'accused' }), "Verdict recorded: Imogen Marsh, accused. You'll see how it stood when the case closes.");
});

test('canSubmit follows §6.6 and submitBlockedBy names the undecided; the final panel lines', () => {
    const base = (mutate, opts, globals = {}) => {
        const p = pub('B', [], (s) => { s.deduction.verdicts.allowed = ['final', 'report']; s.deduction.verdicts.finalCall = { requiresAll: true }; if (mutate) mutate(s); });
        return M.buildDeductionModel(p.social, { ...p.globals, ...globals }, {}, opts);
    };
    assert.equal(base(null, {}).canSubmit, false, 'not opened with allowSubmit');
    assert.equal(base(null, { allowSubmit: true }).canSubmit, true);
    assert.equal(base((s) => { s.deduction.verdicts.when = 'anytime'; }, { allowSubmit: true }).canSubmit, false);
    assert.equal(base((s) => { s.deduction.verdicts.allowed = ['report']; }, { allowSubmit: true }).canSubmit, false);
    assert.equal(base((s) => { s.deduction.verdicts.finalCall.requireGlobal = 'b_ready'; }, { allowSubmit: true }).canSubmit, false);
    assert.equal(base((s) => { s.deduction.verdicts.finalCall.requireGlobal = 'b_ready'; }, { allowSubmit: true }, { b_ready: true }).canSubmit, true);
    const closed = M.buildDeductionModel(...Object.values(pub('B', [], (s) => { s.deduction.verdicts.allowed = ['final']; })), { closed: true }, { allowSubmit: true });
    assert.equal(closed.canSubmit, false);

    const open = base(null, { allowSubmit: true });
    assert.deepEqual(open.submitBlockedBy, ['Ngozi Okoro', 'Erik Lindqvist', 'Samira Haddad', 'Gwen Morgan']);
    assert.equal(open.finalPanel.blockedLine, 'Mark every suspect first. Still undecided: Ngozi Okoro, Erik Lindqvist, Samira Haddad, Gwen Morgan.');
    assert.equal(open.finalPanel.confirmText, 'This closes the case.');
    assert.equal(open.finalPanel.undecidedLine, 'Anyone still Undecided will be cleared.');
    assert.equal(open.finalPanel.stakesLine, open.stakes.line);
    assert.equal(open.finalPanel.guessLine, 'Every mark rests on the evidence.');

    // all marked, one guilty on a guess: the nudge-on guessing line; with the nudge off no line
    const globals = {
        'ded_mark:ded_b_okoro': { mark: 'guilty', profile: 'insider' },
        'ded_mark:ded_b_lindqvist': { mark: 'clear', because: [] },
        'ded_mark:ded_b_haddad': { mark: 'clear', because: [] },
        'ded_mark:ded_b_morgan': { mark: 'clear', because: [] }
    };
    const marked = base(null, { allowSubmit: true }, globals);
    assert.equal(marked.submitBlockedBy, null);
    assert.equal(marked.finalPanel.undecidedLine, null);
    assert.equal(marked.finalPanel.stakesLine, null);
    assert.equal(marked.finalPanel.guessLine, 'You are guessing on: Ngozi Okoro, Erik Lindqvist, Samira Haddad, Gwen Morgan.');
    assert.deepEqual(marked.finalPanel.rows[0], { name: 'Ngozi Okoro', text: 'ENTROPY agent (Insider)' });
    assert.equal(marked.finalPanel.rows[1].text, 'Not an agent');
    const quiet = base((s) => { s.deduction.nudge = false; }, { allowSubmit: true }, globals);
    assert.equal(quiet.finalPanel.guessLine, null);
});

test('a KO\'d suspect is locked and counts as marked; a locked mark reads "Verdict given"; a trust verdict reads "vouched for"', () => {
    const p = pub('A', [], (s) => { s.deduction.verdicts.allowed = ['accuse', 'ko', 'trust']; });
    const cv = { verdicts: { ded_a_okafor: { value: 'guilty', kind: 'ko' }, ded_a_venn: { value: 'clear', kind: 'trust' }, ded_a_marsh: { value: 'guilty', kind: 'accuse' } } };
    const m = M.buildDeductionModel(p.social, p.globals, cv);
    const [okafor, venn, marsh] = m.suspects;
    assert.equal(okafor.locked, true);
    assert.equal(okafor.mark, 'guilty');
    assert.equal(okafor.lockedText, 'Verdict given: Cultist (knocked out)');
    assert.equal(venn.lockedText, 'Verdict given: Not a cultist (vouched for)');
    assert.equal(venn.verdictLine, 'Verdict: Not a cultist (vouched for)');
    assert.equal(marsh.verdictLine, 'Verdict: Cultist (accused)');
    assert.equal(m.suspects[3].locked, false);
    const none = M.buildDeductionModel(p.social, p.globals, { closed: true, verdicts: { ded_a_okafor: { value: 'clear', kind: 'none' } } });
    assert.equal(none.suspects[0].verdictLine, 'Not named');
    assert.equal(none.suspects[0].mark, 'clear');
    // a KO'd suspect needs no mark for the final call
    const f = pub('B', [], (s) => { s.deduction.verdicts.allowed = ['final', 'ko']; s.deduction.verdicts.finalCall = { requiresAll: true }; });
    const g = { 'ded_mark:ded_b_lindqvist': { mark: 'clear', because: [] }, 'ded_mark:ded_b_haddad': { mark: 'clear', because: [] }, 'ded_mark:ded_b_morgan': { mark: 'clear', because: [] } };
    const mm = M.buildDeductionModel(f.social, g, { verdicts: { ded_b_okoro: { value: 'guilty', kind: 'ko' } } }, { allowSubmit: true });
    assert.equal(mm.submitBlockedBy, null);
});

test('the nudge: off for a suspect already handed their item (pq_<s>_handed or the case view), A2 item 2', () => {
    const held = ['b_okoro_grievance', 'b_lindqvist_grievance', 'b_haddad_grievance', 'b_morgan_grievance', 'b_haddad_access', 'b_morgan_access'];
    const { social, globals } = pub('B', held);
    assert.equal(M.buildDeductionModel(social, globals, {}).suspects[2].nudge, true, 'decidable and nudged before');
    const byGlobal = M.buildDeductionModel(social, { ...globals, pq_ded_b_haddad_handed: true }, {});
    assert.equal(byGlobal.suspects[2].nudge, false);
    assert.deepEqual(byGlobal.suspects[2].nudgeLines, []);
    assert.equal(byGlobal.suspects[3].nudge, true, 'Morgan, not handed, keeps hers');
    const byCase = M.buildDeductionModel(social, globals, { quests: ['ded_b_haddad'] });
    assert.equal(byCase.suspects[2].nudge, false);
});

test('the nudge: on for a decidable, unjudged suspect only; nudgeHow is count or card and names nothing', () => {
    // Haddad and Morgan clear once all four grievance cells are held (their cell is a card decision)
    const held = ['b_okoro_grievance', 'b_lindqvist_grievance', 'b_haddad_grievance', 'b_morgan_grievance', 'b_haddad_access', 'b_morgan_access'];
    const { social, globals } = pub('B', held);
    const m = M.buildDeductionModel(social, globals, {});
    const [okoro, lind, haddad, morgan] = m.suspects;
    assert.equal(okoro.decidable, false);
    assert.equal(okoro.nudge, false);
    assert.equal(okoro.nudgeHow, null);
    assert.equal(haddad.decidable, true);
    assert.equal(haddad.nudge, true);
    assert.ok(['card', 'count'].includes(haddad.nudgeHow));
    assert.equal(haddad.nudgeLines[0], 'You have enough on Samira Haddad.');
    assert.match(haddad.nudgeLines[1], /^Check (the counts(: .+)?|the clues against the ‘What to look for’ page|how many there are)\.$/);
    assert.equal(haddad.nudgeLines.length, 2);
    // R3-1.4: a marked suspect gets no third line (nudgeMarked is gone)
    globals['ded_mark:ded_b_haddad'] = { mark: 'clear', because: [] };
    const m2 = M.buildDeductionModel(social, globals, {});
    assert.equal(m2.suspects[2].nudgeLines.length, 2);
    assert.ok(!m2.suspects[2].nudgeLines.includes('Check your mark against ‘What to look for’.'));
    // judged: no nudge; closed: no nudge; nudge off: no nudge
    const judged = M.buildDeductionModel(social, globals, { verdicts: { ded_b_haddad: { value: 'clear', kind: 'final' } } });
    assert.equal(judged.suspects[2].nudge, false);
    assert.equal(M.buildDeductionModel(social, globals, { closed: true }).suspects[3].nudge, false);
    social.deduction.nudge = false;
    assert.equal(M.buildDeductionModel(social, globals, {}).suspects[3].nudge, false);
    // no how string holds a noun, a profile label, "guilty", "clear" or "innocent"
    for (const how of [STR.deductionStrings().nudgeHowCount, STR.deductionStrings().nudgeHowGuiltyCount, STR.deductionStrings().nudgeHowCard]) {
        assert.ok(!/guilty|clear|innocent|insider|agent/i.test(how), how);
    }
    // a card-decided suspect says card; a count-decided one says count
    const countHeld = ['b_okoro_access', 'b_lindqvist_access'];   // both out-of-role cells found: Haddad and Morgan cannot hold one
    const mc = M.buildDeductionModel(...Object.values(pub('B', countHeld)), {});
    assert.equal(mc.suspects[2].nudgeHow, 'count');
    assert.equal(mc.suspects[2].decidable, true);
    assert.equal(mc.suspects[2].nudgeLines[1], 'Check the counts.', 'PM2-1: the count never names a clue');
});

test('R1-F3 / PM2-1: nudgeHowLine says check the counts (no clue), the guilty count or the card', () => {
    const S = STR.deductionStrings();
    const clues = { c1: { label: 'Keycard log' }, c2: {} };
    assert.equal(STR.nudgeHowLine(S, { decidedBy: 'count', byCount: [{ clue: 'c1', how: 'count' }] }, clues), 'Check the counts.', 'PM2-1: no clue label');
    assert.equal(STR.nudgeHowLine(S, { decidedBy: 'count', byCount: [{ clue: null, how: 'guiltyCount' }] }, clues), 'Check how many there are.');
    assert.equal(STR.nudgeHowLine(S, { decidedBy: 'card', byCount: [] }, clues), "Check the clues against the ‘What to look for’ page.");
    // the icon board calls that list by its key heading, a mission's own if it has one
    assert.equal(STR.nudgeHowLine(S, { decidedBy: 'card', byCount: [] }, clues, 'icons'), "Check the clues against the ‘Key’ page.");
    assert.equal(STR.nudgeHowLine({ ...S, keyHeading: 'Signs' }, { decidedBy: 'card', byCount: [] }, clues, 'icons'), "Check the clues against the ‘Signs’ page.");
    assert.equal(STR.nudgeHowLine(S, { decidedBy: 'count', byCount: [{ clue: 'c2', how: 'count' }] }, clues), 'Check the counts.');
    assert.equal(STR.nudgeHowLine(S, { decidedBy: null, byCount: [] }, clues), null);
});

test('PM-1: the nudge line never names a marked clue or a pigeonhole / markedForced entry', () => {
    const S = STR.deductionStrings();
    const clues = { m1: { label: 'Sigil ring', marked: true }, u1: { label: 'Keycard log' } };
    for (const how of ['count', 'pigeonhole', 'markedForced']) {
        assert.equal(STR.nudgeHowLine(S, { decidedBy: 'count', byCount: [{ clue: 'm1', how }] }, clues), 'Check the counts.', `marked, ${how}`);
    }
    assert.equal(STR.nudgeHowLine(S, { decidedBy: 'count', byCount: [{ clue: 'u1', how: 'pigeonhole' }] }, clues), 'Check the counts.');
    // a marked entry is skipped for the unmarked count behind it
    assert.equal(STR.nudgeHowLine(S, { decidedBy: 'count', byCount: [{ clue: 'm1', how: 'count' }, { clue: 'u1', how: 'count' }] }, clues), 'Check the counts.', 'PM2-1: no clue label');
    // a count entry never names its clue, marked or not
    assert.equal(STR.nudgeHowLine(S, { decidedBy: 'count', byCount: [{ clue: 'u1', how: 'count' }] }, clues), 'Check the counts.', 'PM2-1');
});

test('footer line, clearsByDefault, the board intro and the knockout line', () => {
    const a = pub('A');
    const open = M.buildDeductionModel(a.social, a.globals, {});
    assert.equal(open.footerLine, FX.A.deduction.closeRoute);
    assert.equal(open.clearsByDefault, false, 'trust is allowed on A');
    assert.equal(open.clearsByDefaultLine, null);
    assert.equal(open.knockoutLine, "Knocking out a suspect counts as accusing them. It can't be undone.");
    assert.equal(open.introLine, 'Check each suspect against what to look for.', 'notes mode: the notes line says the rest');
    const verdicts = Object.fromEntries(FX.A.deduction.suspects.map((s) => [s, { value: 'clear', kind: 'trust' }]));
    assert.equal(M.buildDeductionModel(a.social, a.globals, { verdicts }).footerLine, FX.A.deduction.closeHint);
    assert.equal(M.buildDeductionModel(a.social, a.globals, { verdicts, closed: true }).footerLine, null);
    const noHint = pub('A', [], (s) => { delete s.deduction.closeHint; });
    assert.equal(M.buildDeductionModel(noHint.social, noHint.globals, { verdicts }).footerLine, "Everyone has a verdict. Close the case when you're ready.");
    const b = M.buildDeductionModel(...Object.values(pub('B')), {});
    assert.equal(b.clearsByDefault, true);
    assert.equal(b.clearsByDefaultLine, 'Leaving someone unnamed clears them.');
    assert.equal(b.knockoutLine, null);
    assert.equal(b.footerLine, null, 'B authors no closeRoute');
    const marked = pub('B');
    marked.globals['ded_mark:ded_b_okoro'] = { mark: 'guilty', profile: 'insider' };
    assert.equal(M.buildDeductionModel(marked.social, marked.globals, {}).introLine, null);
    // the "marked" word and a persisted global stored as JSON text
    marked.globals['ded_mark:ded_b_okoro'] = JSON.stringify({ mark: 'guilty', profile: 'insider' });
    const mm = M.buildDeductionModel(marked.social, marked.globals, {});
    assert.equal(mm.suspects[0].mark, 'guilty');
    assert.equal(mm.suspects[0].profile, 'insider');
    assert.equal(mm.labels.markedWord, 'marked');
    assert.equal(M.buildDeductionModel(a.social, a.globals, {}).labels.markedWord, 'cult sign');
});

test('profiles: parts null without authored parts, any and all forms, the fixed lines, guiltyCount variants', () => {
    const a = M.buildDeductionModel(...Object.values(pub('A')), {});
    assert.equal(a.profiles[0].parts, null);
    assert.deepEqual(a.profiles[1].parts.items, ['Was in the Archive', 'wants the Codex', 'has no ward charm']);
    assert.equal(a.profiles[1].parts.join, 'all');
    assert.equal(a.profiles[1].parts.lead, null);
    assert.equal(a.profiles[1].parts.joiner, 'and');
    assert.equal(a.labels.profilesHeading, 'What to look for');
    assert.equal(a.labels.profilesIntro, 'Any one profile is enough. A profile may fit nobody, or more than one.');
    const any = (items) => M.buildDeductionModel(...Object.values(pub('A', [], (s) => { s.deduction.profiles[0].parts = { join: 'any', items }; })), {}).profiles[0].parts;
    assert.equal(any(['one', 'two']).lead, 'Keyholder if either is true:');
    assert.equal(any(['one', 'two', 'three']).lead, 'Keyholder if any of these is true:');
    assert.equal(any(['one', 'two']).joiner, 'or');
    const intro = (k) => M.buildDeductionModel(...Object.values(pub('A', [], (s) => { s.deduction.guiltyCount = k; })), {}).labels.profilesIntro;
    assert.equal(intro(2), 'Any one profile is enough. In this case, 2 of the suspects fit a profile.');
    assert.equal(intro(1), 'Any one profile is enough. In this case, one suspect fits a profile.');
    assert.equal(intro(0), 'Any one profile is enough. In this case, none of the suspects fits a profile.');
});

test('action nouns on B: mark buttons, confirmations, verdict line and the truth line', () => {
    const nouns = { guilty: 'Refer to HR', clear: 'No further action' };
    const p = pub('B', [], (s) => { s.deduction.verdictNoun = nouns; s.deduction.verdicts.allowed = ['report', 'final']; });
    const cv = { verdicts: { ded_b_okoro: { value: 'guilty', kind: 'report' } } };
    const m = M.buildDeductionModel(p.social, p.globals, cv);
    assert.deepEqual([m.labels.markUndecided, m.labels.markGuilty, m.labels.markClear], ['Undecided', 'Refer to HR', 'No further action']);
    const lind = m.suspects[1];
    assert.equal(lind.confirmations.guilty.insider, 'Marked Erik Lindqvist: Refer to HR (Insider).');
    assert.equal(lind.confirmations.clear, 'Marked Erik Lindqvist: No further action.');
    assert.equal(lind.confirmations.undecided, 'Marked Erik Lindqvist: Undecided.');
    assert.equal(m.suspects[0].verdictLine, 'Verdict: Refer to HR (reported)');
    // the debrief truth line, with one profile, and "Your note"
    const held = ALL('B');
    const r = revealed('B', {
        suspects: { ded_b_okoro: { held, outcome: 'right_guilty' } }, heldNow: held,
        globals: { 'ded_mark:ded_b_okoro': { mark: 'guilty', profile: 'insider' } }
    }, (s) => { s.deduction.verdictNoun = nouns; });
    const d = M.buildDebriefModel(r.social, r.globals, { verdicts: { ded_b_okoro: { value: 'guilty', kind: 'report' } }, disclosed: true });
    assert.equal(d.cards[0].truth.line, 'The evidence says: Refer to HR (matched the profile)');
    assert.equal(d.cards[1].truth.line, 'The evidence says: No further action (matched no profile)');
    assert.equal(d.cards[0].mark.text, 'Refer to HR (Insider)');
    assert.equal(d.cards[0].verdict.line, 'Verdict: Refer to HR (reported)');
});

test('EP1: a ko verdict recorded at a fight\'s first punch says "Named by starting a fight."; a knockout keeps its kind word', () => {
    const nouns = { guilty: 'Refer to HR', clear: 'No further action' };
    const held = ALL('B');
    const build = (globals) => {
        const r = revealed('B', { suspects: { ded_b_okoro: { held, outcome: 'right_guilty' } }, heldNow: held, globals }, (s) => { s.deduction.verdictNoun = nouns; });
        return M.buildDebriefModel(r.social, r.globals, { verdicts: { ded_b_okoro: { value: 'guilty', kind: 'ko' } }, disclosed: true });
    };
    assert.equal(build({ 'ded_fight:ded_b_okoro': true }).cards[0].verdict.line, 'Verdict: Refer to HR. Named by starting a fight.');
    assert.equal(build({}).cards[0].verdict.line, 'Verdict: Refer to HR (knocked out)');
});

test('the board model leaves truth, grade, settling and deciders to the debrief', () => {
    const src = M.buildDeductionModel.toString();
    for (const name of ['truth(', 'grade(', 'gradeVerdict(', 'settlingFacts(', 'deciders(', 'matchedClause(', 'brokenClause(']) {
        assert.ok(!src.includes(`D.${name}`), `buildDeductionModel calls ${name}`);
    }
    // an outcome shows only when the case view has it
    const p = pub('A');
    assert.equal(M.buildDeductionModel(p.social, p.globals, {}).suspects[0].outcome, null);
    assert.equal(M.buildDeductionModel(p.social, p.globals, { outcomes: { ded_a_okafor: 'right_guilty' } }).suspects[0].outcome, 'right_guilty');
});

test('the retry model names no suspect', () => {
    assert.deepEqual(M.buildRetryModel({ retry: 'due', verdicts: { ded_b_okoro: { value: 'guilty', kind: 'final' } } }), { offered: true });
    assert.deepEqual(M.buildRetryModel({ retry: 'used' }), { offered: false });
    assert.deepEqual(M.buildRetryModel({}), { offered: false });
    assert.deepEqual(M.buildRetryModel(null), { offered: false });
});

test('engine strings hold none of the banned terms; the toast helpers read as the table says', () => {
    const banned = /\b(tokens?|mystic|fez|fez council|quest cards?|elder signs?|fade to black)\b/i;
    for (const [k, v] of Object.entries(STR.deductionStrings())) assert.ok(!banned.test(v), `${k}: ${v}`);
    const S = STR.deductionStrings();
    assert.equal(STR.firstPunchNotice(S, false, false), 'Knocking out a suspect counts as accusing them.');
    assert.equal(STR.firstPunchNotice(S, true, false), 'Knocking out a suspect counts as accusing them. A wrong one loses the mission.');
    assert.equal(STR.outcomeToast(S, 'right_guilty', { name: 'Imogen Marsh', profileLabel: 'Devotee' }), 'Right call: Imogen Marsh matched the Devotee profile.');
    assert.equal(STR.outcomeToast(S, 'wrong_guilty', { name: 'Imogen Marsh' }), 'Wrong call: Imogen Marsh matched no profile.');
    assert.equal(STR.outcomeToast(S, 'missed_guilty', { name: 'Imogen Marsh', profileLabel: 'Devotee' }), 'Missed: Imogen Marsh matched the Devotee profile.');
    assert.equal(STR.outcomeToast(S, 'right_clear', { name: 'Helen Venn' }), 'Rightly cleared: Helen Venn matched no profile.');
    assert.equal(STR.outcomeToast(S, 'right_guilty', { name: 'x', early: true }), "Right call, but the evidence hadn't decided it yet.");
});

test('the model is pure: it does not change its inputs', () => {
    const p = pub('A', ALL('A').slice(0, 6));
    const before = JSON.stringify(p);
    M.buildDeductionModel(p.social, p.globals, { verdicts: { ded_a_venn: { value: 'clear', kind: 'trust' } } });
    assert.equal(JSON.stringify(p), before);
});

// ---------------------------------------------------------------- the debrief

const revealedProfiles = () => Object.fromEntries(clone(FX.A).deduction.profiles.map((p) => [p.label.toLowerCase(), p.id]));
const B_ALL = ALL('B');
const HELD_B = ['b_okoro_grievance', 'b_lindqvist_grievance', 'b_haddad_grievance', 'b_morgan_grievance', 'b_okoro_device'];

function debriefB({ verdicts, outcomes, spec = {}, mutate, cv = {} }) {
    const suspects = {};
    for (const [s, o] of Object.entries(outcomes)) suspects[s] = { held: HELD_B, outcome: o };
    const r = revealed('B', { suspects, heldNow: HELD_B, ...spec }, mutate);
    return M.buildDebriefModel(r.social, r.globals, { verdicts, disclosed: true, closed: true, ...cv });
}
const card = (d, id) => d.cards.find((c) => c.id === id);

test('why on every card: the matched clause for a guilty suspect, each failing clause for a clear one', () => {
    const d = debriefB({
        verdicts: { ded_b_okoro: { value: 'guilty', kind: 'final' } },
        outcomes: { ded_b_okoro: 'right_guilty', ded_b_lindqvist: 'right_clear', ded_b_haddad: 'right_clear', ded_b_morgan: 'right_clear' }
    });
    assert.equal(card(d, 'ded_b_okoro').why[0].line, 'Insider: yes, went into the server room outside their role; personal device; raised a grievance in the last month');
    assert.equal(card(d, 'ded_b_okoro').why[0].met, true);
    assert.equal(card(d, 'ded_b_lindqvist').why[0].line, 'Insider: no, no personal device');
    assert.equal(card(d, 'ded_b_haddad').why[0].line, 'Insider: no, went in for their own work');
    assert.deepEqual(card(d, 'ded_b_haddad').why[0].labels, ['went in for their own work']);
    assert.equal(card(d, 'ded_b_okoro').truth.line, 'The evidence says: ENTROPY agent (matched the profile)');
    assert.equal(card(d, 'ded_b_morgan').truth.line, 'The evidence says: Not an agent (matched no profile)');
    assert.equal(card(d, 'ded_b_okoro').truth.profileLabel, 'Insider');
});

test('the book says a why line that does not fit as a person would; a clue\'s notClause wins; other boards unchanged', () => {
    const run = (mutate) => debriefB({ verdicts: { ded_b_okoro: { value: 'guilty', kind: 'final' } },
        outcomes: { ded_b_okoro: 'right_guilty', ded_b_lindqvist: 'right_clear', ded_b_haddad: 'right_clear', ded_b_morgan: 'right_clear' }, mutate });
    const book = run((s) => { s.deduction.casebook = 'book'; });
    assert.equal(card(book, 'ded_b_lindqvist').why[0].line, 'Insider: no. No personal device.', 'the fixture clue\'s own notClause, as one sentence');
    // test_casebook_book: a clue they did not have, in words; then the same with the clue's own notClause; hearsay apart from held
    const cb = JSON.parse(readFileSync(join(here, '../../scenarios/test_casebook_book/scenario.json.erb'), 'utf8')).social;
    const g = Object.fromEntries(Object.keys(cb.intelFacts).map((f) => [`se_intel_${f}`, true]));
    const cv = { verdicts: { ok_marlow: { kind: 'final', value: 'clear' }, ok_sethi: { kind: 'final', value: 'clear' } }, disclosed: true, closed: true };
    const jude = card(M.buildDebriefModel(clone(cb), g, cv), 'ok_marlow');
    assert.equal(jude.why[0].line, 'Refer: no. Nothing links them to the store-room key.');
    const own = clone(cb); own.deduction.clues.clue_key.notClause = 'they never had the store-room key';
    assert.equal(card(M.buildDebriefModel(own, g, cv), 'ok_marlow').why[0].line, 'Refer: no. They never had the store-room key.');
    const ravi = card(M.buildDebriefModel(clone(cb), g, cv), 'ok_sethi');
    assert.ok(ravi.told.length > 0 && ravi.told.every((l) => !ravi.held.includes(l)), `told apart from held: ${JSON.stringify(ravi)}`.slice(0, 300));
    assert.equal(card(run(), 'ded_b_lindqvist').why[0].line, 'Insider: no, no personal device');
});

test('P10: the truth line names the profiles the player\'s own held set met; none held says so; an old save falls back to the full truth', () => {
    const line = (profiles, extra = {}) => {
        const r = revealed('A', { suspects: { ded_a_okafor: { held: [], outcome: 'right_guilty' } } }, (social) => {
            if (profiles !== undefined) social.deduction.reveal.suspects.ded_a_okafor.profiles = profiles;
        });
        return card(M.buildDebriefModel(r.social, r.globals, { verdicts: { ded_a_okafor: { value: 'guilty', kind: 'final' } }, disclosed: true, ...extra }), 'ded_a_okafor').truth;
    };
    const ids = revealedProfiles();
    assert.equal(line(undefined).line, 'The evidence says: Cultist (matched the Keyholder profile)', 'old save: today\'s line');
    assert.equal(line([ids.courier]).line, 'The evidence says: Cultist (matched the Courier profile)', 'only the held set\'s profile');
    assert.equal(line([ids.keyholder, ids.courier]).line, 'The evidence says: Cultist (matched the Keyholder and Courier profiles)');
    assert.equal(line([]).line, 'The evidence says: Cultist (the count settles it, before a profile was met)');
    assert.deepEqual(line([ids.courier]).heldProfiles, [ids.courier]);
});

test('L E4/E5: an empty held list gives the heldNone line; the mission can reword it, the no-profile truth line and the two headings', () => {
    const build = (strings) => {
        const r = revealed('A', { suspects: { ded_a_okafor: { held: [], outcome: 'right_guilty' } } }, (social) => {
            social.deduction.reveal.suspects.ded_a_okafor.profiles = [];
            if (strings) social.deduction.strings = { ...(social.deduction.strings || {}), ...strings };
        });
        return M.buildDebriefModel(r.social, r.globals, { verdicts: { ded_a_okafor: { value: 'guilty', kind: 'final' } }, disclosed: true });
    };
    const d = build(null);
    const c = card(d, 'ded_a_okafor');
    assert.deepEqual(c.held, []);
    assert.equal(c.heldNone, `Nothing on ${c.name}.`);
    assert.equal(d.headings.held, 'What you held');
    assert.equal(d.headings.why, 'Why');
    const o = build({ truthGuiltyCount: 'T <noun>', headingHeld: 'H', headingWhy: 'W', heldNone: 'N <name>' });
    const oc = card(o, 'ded_a_okafor');
    assert.equal(oc.truth.line, 'T Cultist');
    assert.deepEqual([o.headings.held, o.headings.why], ['H', 'W']);
    assert.equal(oc.heldNone, `N ${oc.name}`);
});

test('A: threshold why lines, the negative clause and a failed has in a oneOrMore slot', () => {
    const r = revealed('A', {});
    const d = M.buildDebriefModel(r.social, r.globals, { verdicts: {}, disclosed: true });
    const c = Object.fromEntries(d.cards.map((x) => [x.id, x]));
    assert.equal(c.ded_a_marsh.why[0].line, 'Devotee: yes, 3 marked clues (wants a promotion, sigil ring, burner SIM)');
    assert.equal(c.ded_a_marsh.truth.line, 'The evidence says: Cultist (matched the Devotee profile)');
    assert.equal(c.ded_a_okafor.why[0].line, 'Keyholder: yes, carries the brass Tesseract key');
    assert.equal(c.ded_a_venn.why[0].line, 'Keyholder: no, no brass key');
    assert.equal(c.ded_a_venn.why[2].line, 'Devotee: no, no marked clues, and no room for 3 more');
    assert.equal(c.ded_a_ishikawa.why[1].line, 'Courier: no, carries a ward charm');
    assert.equal(c.ded_a_ishikawa.why[2].line, 'Devotee: no, 1 marked clue (wants the Codex), and no room for 2 more');
    assert.equal(c.ded_a_delacroix.why[1].line, 'Courier: no, was in the lecture hall');
    assert.equal(c.ded_a_okafor.truth.line, 'The evidence says: Cultist (matched the Keyholder profile)');
});

test('a wrong call decided at the verdict shows alreadyHeld; one made too early shows settling and the early line', () => {
    // Lindqvist: both grievance cells and Okoro's device held; the verdict (final guilty) came while he was still undetermined
    const d = debriefB({
        verdicts: { ded_b_okoro: { value: 'guilty', kind: 'final' }, ded_b_lindqvist: { value: 'guilty', kind: 'final' } },
        outcomes: { ded_b_okoro: 'right_guilty', ded_b_lindqvist: 'wrong_guilty', ded_b_haddad: 'right_clear', ded_b_morgan: 'right_clear' }
    });
    const lind = card(d, 'ded_b_lindqvist');
    assert.equal(lind.early, true);
    assert.equal(lind.alreadyHeld, null);
    assert.ok(lind.settling && lind.settling.length >= 1);
    assert.equal(lind.earlyLine, 'You named them before the evidence decided it.');
    assert.equal(lind.outcomeWord, 'Wrong call');
    assert.equal(lind.outcomeIcon, 'mark-cross');
    assert.match(lind.settling[0].line, /, from the (badge log|network device list) in the server room\.$/);
    const okoro = card(d, 'ded_b_okoro');
    assert.equal(okoro.early, true);
    assert.equal(okoro.outcomeIcon, 'mark-tick');
    assert.match(okoro.earlyLine, /^Right call, made before the evidence settled it\. .+, from the .+, would have settled it\.$/);
    assert.equal(d.noBlame, 'early', 'a right call that was a guess replaces "all right"... and a wrong early call is not a misread');
    assert.equal(d.summary.early, 1);
    assert.match(d.summary.line, /; 1 named before the evidence decided it\.$/);

    // Haddad named guilty while already decided clear: the held clues settled it
    const e = debriefB({
        verdicts: { ded_b_haddad: { value: 'guilty', kind: 'final' } },
        outcomes: { ded_b_okoro: 'missed_guilty', ded_b_haddad: 'wrong_guilty' }
    });
    const haddad = card(e, 'ded_b_haddad');
    assert.equal(haddad.early, false);
    assert.equal(haddad.settling, null);
    assert.ok(haddad.alreadyHeld.labels.length > 0);
    assert.equal(haddad.alreadyHeld.clause, haddad.why.map((w) => w.line).join(' '));
    assert.equal(e.noBlame, 'misread');
    assert.equal(e.noBlameLine, 'The evidence was there. Checking each profile line against it is the habit that catches this.');
});

test('a missed guilty decided at close, never named: alreadyHeld, and the "worked out" no-blame line', () => {
    const held = [...HELD_B, 'b_okoro_access'];
    const r = revealed('B', { suspects: { ded_b_okoro: { held, outcome: 'missed_guilty' } }, heldNow: held });
    const d = M.buildDebriefModel(r.social, r.globals, { verdicts: { ded_b_okoro: { value: 'clear', kind: 'none' } }, disclosed: true });
    const okoro = card(d, 'ded_b_okoro');
    assert.equal(okoro.verdict.line, 'Not named');
    assert.equal(okoro.outcomeWord, 'Missed: guilty but not named');
    assert.ok(okoro.alreadyHeld && okoro.alreadyHeld.labels.length > 0);
    assert.equal(okoro.settling, null);
    assert.equal(d.noBlame, 'notActed');
    assert.equal(d.noBlameLine, 'You had worked it out. Naming them is the step that turns evidence into a result.');
});

test('an innocent left "Not named" while undetermined: notRuledOut with the settling clue and its place', () => {
    const held = ['b_okoro_grievance'];
    const r = revealed('B', { suspects: { ded_b_morgan: { held, outcome: 'right_clear' } }, heldNow: held });
    const d = M.buildDebriefModel(r.social, r.globals, { verdicts: { ded_b_morgan: { value: 'clear', kind: 'none' } }, disclosed: true });
    const morgan = card(d, 'ded_b_morgan');
    assert.equal(morgan.outcomeWord, 'Not named (innocent)');
    assert.ok(morgan.notRuledOut);
    assert.equal(morgan.notRuledOut.line, `This would have ruled them out: ${morgan.notRuledOut.label}, from ${morgan.notRuledOut.place}.`);
    assert.ok(morgan.notRuledOut.place.length > 0);
    assert.equal(morgan.early, false, 'a Not named verdict is not an early call');
});

test('EQ19: from the public view, the reveal\'s every-cell facts give the debrief a missed clue\'s label and place and the right truth line', () => {
    const held = ['b_okoro_access', 'b_okoro_device'];
    const p = pub('B', held);
    assert.equal(p.social.intelFacts.b_okoro_grievance, undefined, 'the public view holds earned cells only');
    // the server's reveal after disclosure (deduction_case.rb deduction_reveal): every cell's entry
    const fx = clone(FX.B);
    const reveal = { ...fx.reveal, suspects: { ded_b_okoro: stored('B', held, 'ded_b_okoro', 'right_guilty'),
                                                ded_b_morgan: stored('B', held, 'ded_b_morgan', 'right_clear') },
                     favours: {}, facts: fx.intelFacts };
    // what deduction-runtime.js mergeReveal does: facts into intelFacts, the rest into deduction.reveal
    const { facts, ...rest } = reveal;
    Object.assign(p.social.intelFacts, clone(facts));
    p.social.deduction.reveal = rest;
    const d = M.buildDebriefModel(p.social, p.globals, { verdicts: { ded_b_okoro: { value: 'guilty', kind: 'report' }, ded_b_morgan: { value: 'clear', kind: 'none' } }, disclosed: true });
    const okoro = card(d, 'ded_b_okoro');
    assert.match(okoro.truth.line, /\(matched the profile\)$/);
    const morgan = card(d, 'ded_b_morgan');
    assert.ok(morgan.notRuledOut, 'the missed clue that would have cleared Morgan is named');
    assert.notEqual(morgan.notRuledOut.place, 'the scene');
    assert.ok(morgan.notRuledOut.label.length > 0);
    assert.equal(morgan.notRuledOut.place, fx.intelFacts[Object.keys(fx.intelFacts).find((f) => fx.intelFacts[f].label === morgan.notRuledOut.label)].deduction.routes[0].place);
});

test('settling places: the first open route, an npc route by the person\'s name, a closed route and a faded one', () => {
    const held = ['b_okoro_grievance'];
    const spec = { suspects: { ded_b_okoro: { held, outcome: 'wrong_guilty' } }, heldNow: held };
    const verdicts = { ded_b_okoro: { value: 'guilty', kind: 'final' } };
    const run = (mutate) => {
        const r = revealed('B', spec, mutate);
        return card(M.buildDebriefModel(r.social, r.globals, { verdicts, disclosed: true }), 'ded_b_okoro');
    };
    // an npc route first, with no place: the person's name
    const viaNpc = run((s) => { s.deduction.reveal.suspects.ded_b_okoro.settling = ['b_okoro_device']; });
    assert.equal(viaNpc.settling[0].line, 'Okoro: personal phone on the staff network, from the network device list in the server room.');
    const npcFirst = run((s) => {
        s.deduction.reveal.suspects.ded_b_okoro.settling = ['b_okoro_grievance'];
        s.intelFacts.b_okoro_grievance.deduction.routes = [{ via: 'npc', id: 'ded_b_tomas' }, { via: 'trigger', id: 't', place: 'the HR summary in the cabinet' }];
    });
    assert.equal(npcFirst.settling[0].place, 'Tomás Rivera');
    // closed by a stake: closed true and the closed-route line
    const closed = run((s) => {
        s.deduction.reveal.suspects.ded_b_okoro.settling = ['b_okoro_device'];
        s.intelFacts.b_okoro_device.deduction.routes = [{ via: 'trigger', id: 't', place: 'the coat in the cloakroom', closedBy: 'a_lodge_suspicious' }];
        return s;
    });
    assert.equal(closed.settling[0].closed, false, 'open until its global is true');
    const r2 = revealed('B', { ...spec, globals: { a_lodge_suspicious: true } }, (s) => {
        s.deduction.reveal.suspects.ded_b_okoro.settling = ['b_okoro_device'];
        s.intelFacts.b_okoro_device.deduction.routes = [{ via: 'trigger', id: 't', place: 'the coat in the cloakroom', closedBy: 'a_lodge_suspicious' }];
    });
    const c2 = card(M.buildDebriefModel(r2.social, r2.globals, { verdicts, disclosed: true }), 'ded_b_okoro');
    assert.equal(c2.settling[0].closed, true);
    assert.equal(c2.settling[0].note, 'That route had closed after a wrong call.');
    assert.equal(c2.settling[0].line, 'Okoro: personal phone on the staff network, from the coat in the cloakroom. That route had closed after a wrong call.');
    // closed by a fade: "Evidence destroyed" instead
    const r3 = revealed('B', { ...spec, globals: { deduction_faded_b_okoro_device: true } }, (s) => {
        s.deduction.reveal.suspects.ded_b_okoro.settling = ['b_okoro_device'];
        s.intelFacts.b_okoro_device.deduction.routes = [{ via: 'trigger', id: 't', place: 'the coat in the cloakroom', closedBy: 'deduction_faded_b_okoro_device' }];
    });
    const c3 = card(M.buildDebriefModel(r3.social, r3.globals, { verdicts, disclosed: true }), 'ded_b_okoro');
    assert.equal(c3.settling[0].note, 'Evidence destroyed');
    // a favour-only cell prints "<name>'s favour"
    const fav = run((s) => {
        s.deduction.reveal.suspects.ded_b_okoro.settling = ['b_okoro_device'];
        s.intelFacts.b_okoro_device.deduction.routes = [];
        s.deduction.favours = { ded_b_okoro: { unlockFact: 'b_okoro_grievance', room: 'b_kitchen', item: 'x' } };
    });
    assert.equal(fav.settling[0].place, "Ngozi Okoro's favour");
});

test('byCount: the count lines for one, two and more than two, the pigeonhole, forced marked cells and the stated count', () => {
    const entries = (list) => {
        const r = revealed('A', { suspects: { ded_a_delacroix: { held: [], outcome: 'right_clear' } } }, (s) => { s.deduction.reveal.suspects.ded_a_delacroix.byCount = list; });
        return card(M.buildDebriefModel(r.social, r.globals, { verdicts: {}, disclosed: true }), 'ded_a_delacroix').byCount;
    };
    const lines = entries([
        { clue: 'brass_key', how: 'count' }, { clue: 'archive_pass', how: 'count' }, { clue: 'wants_codex', how: 'count' },
        { clue: 'brass_key', how: 'pigeonhole' }, { clue: 'wants_codex', how: 'markedForced' }
    ]);
    assert.deepEqual(lines.map((x) => x.line), [
        'Brass key: the only one was found on someone else, so Luc Delacroix could not have it.',
        'In the Archive: both were found elsewhere, so Luc Delacroix could not have one.',
        'Wants the Codex: all 3 were found elsewhere, so Luc Delacroix could not have one.',
        'Brass key: only Luc Delacroix had room left for it. No record showed it: counting was the only way.',
        'Only Luc Delacroix had room left for the remaining marked clues.'
    ]);
    // E2-d: with a record route (trigger, object or item) the unearned cell's place is named; an npc route is no record
    const withRec = (route) => revealed('A', { suspects: { ded_a_delacroix: { held: [], outcome: 'right_clear' } } }, (sc) => {
        sc.deduction.reveal.suspects.ded_a_delacroix.byCount = [{ clue: 'lecture_hall', how: 'pigeonhole' }];
        const f = Object.keys(sc.intelFacts).find((k) => sc.intelFacts[k].deduction && sc.intelFacts[k].deduction.suspect === 'ded_a_delacroix' && sc.intelFacts[k].deduction.clue === 'lecture_hall');
        sc.intelFacts[f].deduction.routes = [route];
    });
    const lineOf = (r) => card(M.buildDebriefModel(r.social, r.globals, { verdicts: {}, disclosed: true }), 'ded_a_delacroix').byCount[0].line;
    assert.equal(lineOf(withRec({ via: 'object', id: 'o', place: 'the agreement in the briefcase' })), 'In the lecture hall: only Luc Delacroix had room left for it, so the count settles it; the agreement in the briefcase would have shown it directly.');
    assert.match(lineOf(withRec({ via: 'npc', id: 'ded_a_venn' })), /No record showed it: counting was the only way\.$/);
    // BF-E2 R1 m1: osint and mail routes are records the player reads, named by kind when they have no place; item is no via
    assert.equal(lineOf(withRec({ via: 'osint', id: 'p' })), 'In the lecture hall: only Luc Delacroix had room left for it, so the count settles it; your research would have shown it directly.');
    assert.equal(lineOf(withRec({ via: 'mail', id: 'm' })), 'In the lecture hall: only Luc Delacroix had room left for it, so the count settles it; your mail would have shown it directly.');
    assert.equal(lineOf(withRec({ via: 'osint', id: 'p', place: 'the staff page' })), 'In the lecture hall: only Luc Delacroix had room left for it, so the count settles it; the staff page would have shown it directly.');
    assert.match(lineOf(withRec({ via: 'item', id: 'i', place: 'a bag' })), /No record showed it/);
    assert.deepEqual(lines[0], { label: 'brass key', how: 'count', line: lines[0].line });
    // a pigeonhole line reads as plain deduction only when the suspect's own cell is held; otherwise it says it was never found
    const held = revealed('A', { suspects: { ded_a_delacroix: { held: [], outcome: 'right_clear' } }, heldNow: ['a_delacroix_pass'] }, (sc) => {
        sc.deduction.reveal.suspects.ded_a_delacroix.byCount = [{ clue: 'lecture_hall', how: 'pigeonhole' }];
    });
    assert.equal(card(M.buildDebriefModel(held.social, held.globals, { verdicts: {}, disclosed: true }), 'ded_a_delacroix').byCount[0].line, 'In the lecture hall: only Luc Delacroix had room left for it.');
    // D4: a second fixture; a deduction by count is not rebuked, and the line names the clue it could have shown directly
    const b = revealed('B', { suspects: { ded_b_okoro: { held: [], outcome: 'right_clear' } } }, (sc) => {
        sc.deduction.reveal.suspects.ded_b_okoro.byCount = [{ clue: 'personal_device', how: 'pigeonhole' }];
    });
    const bLine = card(M.buildDebriefModel(b.social, b.globals, { verdicts: {}, disclosed: true }), 'ded_b_okoro').byCount[0].line;
    assert.match(bLine, /^Personal device: only .+ had room left for it(, so the count settles it; .+ would have shown it directly|\. No record showed it: counting was the only way)\.$/);
    assert.ok(!/never found|settled it/.test(bLine), bLine);
    // the stated count, for a clear and for a guilty suspect
    const stated = (id, k) => {
        const r = revealed('A', { suspects: { [id]: { held: [], outcome: 'right_clear' } } }, (s) => { s.deduction.guiltyCount = k; s.deduction.reveal.suspects[id].byCount = [{ clue: null, how: 'guiltyCount' }]; });
        return card(M.buildDebriefModel(r.social, r.globals, { verdicts: {}, disclosed: true }), id).byCount[0];
    };
    assert.equal(stated('ded_a_venn', 2).line, 'The case has 2 guilty, and they were already settled, so Helen Venn could not be one.');
    assert.equal(stated('ded_a_venn', 1).line, 'The case has one guilty, already settled, so Helen Venn could not be it.');
    assert.equal(stated('ded_a_marsh', 2).line, 'The case has 2 guilty, and only Imogen Marsh was left who could be.');
    assert.equal(stated('ded_a_marsh', 1).line, 'The case has one guilty, and only Imogen Marsh was left who could be.');
    assert.equal(stated('ded_a_venn', 2).label, null);
});

test('notes: a note shows on its own suspect\'s card when its condition holds, and a condition on an outcome global works', () => {
    const held = HELD_B;
    const run = (globals) => {
        const r = revealed('B', { suspects: { ded_b_lindqvist: { held, outcome: 'wrong_guilty' } }, heldNow: held, globals });
        return M.buildDebriefModel(r.social, r.globals, { verdicts: { ded_b_lindqvist: { value: 'guilty', kind: 'final' } }, disclosed: true });
    };
    const yes = run({ deduction_outcome_ded_b_lindqvist: 'wrong_guilty' });
    assert.deepEqual(card(yes, 'ded_b_lindqvist').notes, ['The grievance alone does not make the profile. Raising it was their right.']);
    for (const id of ['ded_b_okoro', 'ded_b_haddad', 'ded_b_morgan']) assert.deepEqual(card(yes, id).notes, []);
    assert.deepEqual(card(run({ deduction_outcome_ded_b_lindqvist: 'right_clear' }), 'ded_b_lindqvist').notes, []);
    assert.deepEqual(card(run({}), 'ded_b_lindqvist').notes, []);
});

test('otherProfile: a right guilty call marked as another profile; null otherwise', () => {
    const run = (profile) => {
        const held = ALL('A');
        const r = revealed('A', { suspects: { ded_a_okafor: { held, outcome: 'right_guilty' } }, heldNow: held, globals: { 'ded_mark:ded_a_okafor': { mark: 'guilty', profile } } });
        return card(M.buildDebriefModel(r.social, r.globals, { verdicts: { ded_a_okafor: { value: 'guilty', kind: 'accuse' } }, disclosed: true }), 'ded_a_okafor');
    };
    const other = run('devotee');
    assert.equal(other.otherProfile.line, 'Right call, but they matched Keyholder, not Devotee.');
    assert.deepEqual([other.otherProfile.truthLabel, other.otherProfile.markedLabel], ['Keyholder', 'Devotee']);
    assert.equal(run('keyholder').otherProfile, null);
    assert.equal(other.mark.text, 'Cultist (Devotee)');
});

test('otherProfile: none when the suspect also fits the profile the player marked', () => {
    const held = ALL('A');
    const r = revealed('A', { suspects: { ded_a_okafor: { held, outcome: 'right_guilty' } }, heldNow: held, globals: { 'ded_mark:ded_a_okafor': { mark: 'guilty', profile: 'devotee' } } },
        (s) => { const k = s.deduction.profiles.find((p) => p.id === 'keyholder'); const d = s.deduction.profiles.find((p) => p.id === 'devotee'); d.rule = JSON.parse(JSON.stringify(k.rule)); });
    const c = card(M.buildDebriefModel(r.social, r.globals, { verdicts: { ded_a_okafor: { value: 'guilty', kind: 'accuse' } }, disclosed: true }), 'ded_a_okafor');
    assert.equal(c.otherProfile, null);
});

test('marks and reasons: a clear mark lists its reasons by cell label', () => {
    const held = ['b_lindqvist_device', 'b_lindqvist_access'];
    const r = revealed('B', { suspects: { ded_b_lindqvist: { held, outcome: 'right_clear' } }, heldNow: held, globals: { 'ded_mark:ded_b_lindqvist': { mark: 'clear', because: ['b_lindqvist_device'] } } });
    const d = M.buildDebriefModel(r.social, r.globals, { verdicts: { ded_b_lindqvist: { value: 'clear', kind: 'final' } }, disclosed: true });
    const c = card(d, 'ded_b_lindqvist');
    assert.deepEqual(c.mark.because, ['Lindqvist: no personal device']);
    assert.equal(c.mark.text, 'Not an agent, because of Lindqvist: no personal device');
    assert.deepEqual(c.held, ['Lindqvist: server room, outside his role', 'Lindqvist: no personal device']);
    assert.equal(d.summary.reasonedClears, 1);
    assert.match(d.summary.line, /with a reason/);
    const none = revealed('B', { suspects: { ded_b_lindqvist: { held, outcome: 'right_clear' } }, heldNow: held, globals: {} });
    const dn = M.buildDebriefModel(none.social, none.globals, { verdicts: { ded_b_lindqvist: { value: 'clear', kind: 'final' } }, disclosed: true });
    assert.ok(!/with a reason/.test(dn.summary.line), dn.summary.line);
});

test('the five no-blame cases, in order', () => {
    const lines = (list) => list.map((x) => x.noBlame);
    const build = (verdicts, outcomes, mutateRs) => {
        const suspects = {};
        for (const [s, o] of Object.entries(outcomes)) suspects[s] = { held: HELD_B, outcome: o };
        const r = revealed('B', { suspects, heldNow: HELD_B }, (s) => {
            if (mutateRs) for (const [id, patch] of Object.entries(mutateRs)) Object.assign(s.deduction.reveal.suspects[id], patch);
        });
        return M.buildDebriefModel(r.social, r.globals, { verdicts, disclosed: true });
    };
    const allClear = { ded_b_haddad: 'right_clear', ded_b_morgan: 'right_clear' };
    const none = { ded_b_haddad: { value: 'clear', kind: 'none' }, ded_b_morgan: { value: 'clear', kind: 'none' } };
    // all right: Okoro named (decided: all his cells but access held, so decided false) is early, so force decided true
    const d1 = build({ ...none, ded_b_okoro: { value: 'guilty', kind: 'final' } }, { ...allClear, ded_b_okoro: 'right_guilty' }, { ded_b_okoro: { decided: true, settling: [], deciders: ['b_okoro_device'] } });
    assert.equal(d1.noBlame, 'allRight');
    assert.equal(d1.noBlameLine, 'Every call matched the evidence.');
    // a right call that was a guess: early replaces all right
    const d2 = build({ ...none, ded_b_okoro: { value: 'guilty', kind: 'final' } }, { ...allClear, ded_b_okoro: 'right_guilty' }, { ded_b_okoro: { decided: false } });
    assert.equal(d2.noBlame, 'early');
    assert.ok(d2.noBlameLine.startsWith('Some calls came before the evidence had decided them.'));
    // a missed clue: a wrong call that was not decided at the verdict, and not early (a none verdict is never early)
    const d3 = build({ ...none, ded_b_okoro: { value: 'clear', kind: 'none' } }, { ...allClear, ded_b_okoro: 'missed_guilty' }, { ded_b_okoro: { decided: false } });
    assert.equal(d3.noBlame, 'missed');
    assert.equal(d3.noBlameLine, 'A missed clue is not a mistake in judgement. The debrief shows where the evidence was.');
    // worked out but not named
    const d4 = build({ ...none, ded_b_okoro: { value: 'clear', kind: 'none' } }, { ...allClear, ded_b_okoro: 'missed_guilty' }, { ded_b_okoro: { decided: true } });
    assert.equal(d4.noBlame, 'notActed');
    // rule misread wins over everything
    const d5 = build({ ...none, ded_b_okoro: { value: 'guilty', kind: 'final' }, ded_b_haddad: { value: 'guilty', kind: 'final' } }, { ded_b_okoro: 'right_guilty', ded_b_haddad: 'wrong_guilty', ded_b_morgan: 'right_clear' }, { ded_b_okoro: { decided: false }, ded_b_haddad: { decided: true } });
    assert.equal(d5.noBlame, 'misread');
    assert.deepEqual(lines([d1, d2, d3, d4, d5]), ['allRight', 'early', 'missed', 'notActed', 'misread']);
    // A's override wording: the guilty suspects here are missed and never named
    const r = revealed('A', { suspects: { ded_a_okafor: { held: [], outcome: 'missed_guilty' } } });
    const da = M.buildDebriefModel(r.social, r.globals, { verdicts: {}, disclosed: true });
    assert.equal(da.noBlame, 'missed');
    assert.equal(da.noBlameLine, 'A clue you never found is not a failure of judgement. The debrief shows where it was hidden.');
});

test('summary counts and the summary line', () => {
    const d = debriefB({
        verdicts: { ded_b_okoro: { value: 'guilty', kind: 'final' }, ded_b_lindqvist: { value: 'guilty', kind: 'final' } },
        outcomes: { ded_b_okoro: 'right_guilty', ded_b_lindqvist: 'wrong_guilty', ded_b_haddad: 'right_clear', ded_b_morgan: 'right_clear' },
        spec: { globals: { 'ded_mark:ded_b_haddad': { mark: 'clear', because: ['b_haddad_grievance'] }, 'ded_mark:ded_b_morgan': { mark: 'clear', because: ['b_morgan_grievance'] } } }
    });
    assert.deepEqual(
        { right: d.summary.right, total: d.summary.total, rightGuilty: d.summary.rightGuilty, guiltyTotal: d.summary.guiltyTotal, wrongGuilty: d.summary.wrongGuilty, rightClear: d.summary.rightClear, reasonedClears: d.summary.reasonedClears, early: d.summary.early },
        { right: 3, total: 4, rightGuilty: 1, guiltyTotal: 1, wrongGuilty: 1, rightClear: 2, reasonedClears: 2, early: 1 }
    );
    assert.equal(d.summary.line, 'Named and matched a profile: 1 of 1. Named but matched no profile: 1. Rightly left alone: 2, 2 with a reason; 1 named before the evidence decided it.');
    const e = debriefB({ verdicts: {}, outcomes: { ded_b_okoro: 'missed_guilty' } });
    assert.ok(!e.summary.line.includes(';'));
});

test('heading, closing line, favours, destroyed and saved lines', () => {
    const held = ALL('A').filter((f) => f !== 'a_ishikawa_carry_1');
    const r = revealed('A', {
        heldNow: held,
        globals: { 'ded_faded:a_ishikawa_carry_1': true, 'ded_faded:a_venn_want': true, 'ded_saved:a_okafor_want': true },
        reveal: {}
    }, (s) => { s.deduction.favours.ded_a_okafor = { unlockFact: 'a_okafor_want', room: 'r', item: 'i' }; });
    const d = M.buildDebriefModel(r.social, r.globals, { verdicts: {}, disclosed: true, favours: ['ded_a_marsh', 'ded_a_venn', 'ded_a_okafor'] });
    assert.equal(d.heading, 'How the case stood');
    assert.equal(d.closingLine, 'The lodge keeps its secrets, for now.');
    // favours only for guilty suspects; an authored line wins, else the (overridable) fallback
    assert.deepEqual(d.favoursBackfired.map((x) => x.name), ['Imogen Marsh', 'Dr Adaeze Okafor']);
    assert.equal(d.favoursBackfired[0].line, 'Her errand bought you her trust, and she used it.');
    assert.equal(d.favoursBackfired[1].line, 'You did Dr Adaeze Okafor a favour before you knew what they were.');
    // a favour that raises influence is no mistake, even for a guilty suspect
    r.social.deduction.favours.ded_a_okafor.kind = 'favour';
    assert.deepEqual(M.buildDebriefModel(r.social, r.globals, { verdicts: {}, disclosed: true, favours: ['ded_a_marsh', 'ded_a_okafor'] })
        .favoursBackfired.map((x) => x.name), ['Imogen Marsh']);
    const venn = d.destroyed.find((x) => x.label === 'Venn: wants funding');
    const ish = d.destroyed.find((x) => x.label === 'Ishikawa: ward charm');
    assert.equal(venn.afterClose, undefined, 'no after-the-call tag');
    assert.equal(venn.recovered, true);
    assert.equal(venn.line, 'Evidence destroyed: Venn: wants funding, from the want notes in the hall. Recovered later.');
    assert.equal(ish.recovered, false);
    assert.match(ish.line, /^Evidence destroyed: Ishikawa: ward charm, from .+\. Not recovered\.$/);
    assert.deepEqual(d.saved.map((x) => x.line), ['Saved before the stop: Okafor: wants the Codex, from the want notes in the hall.']);
    // no closing line sent: null
    const bare = revealed('A', {}, (s) => { delete s.deduction.reveal.closingLine; });
    assert.equal(M.buildDebriefModel(bare.social, bare.globals, { verdicts: {}, disclosed: true }).closingLine, null);
    // an authored heading
    const named = revealed('A', {}, (s) => { s.deduction.debrief = { heading: 'What the lodge hid' }; });
    assert.equal(M.buildDebriefModel(named.social, named.globals, { verdicts: {}, disclosed: true }).heading, 'What the lodge hid');
});

test('no raw id in any text the board or debrief model produces', () => {
    const rawId = /\b(ded_[a-z]+_[a-z]+|[abcd]_[a-z]+_(access|device|grievance|pass|want|carry)(_\d)?|access_out_of_role|personal_device|no_personal_device|access_in_role|archive_pass|lecture_hall|wants_codex|brass_key|ward_charm|se_intel_)/;
    const check = (model, where) => {
        for (const s of strings(model, ID_KEYS)) assert.ok(!rawId.test(s), `${where}: ${s}`);
    };
    const bHeld = ['b_okoro_grievance', 'b_haddad_access'];
    const b = pub('B', bHeld);
    b.globals['ded_mark:ded_b_okoro'] = { mark: 'guilty', profile: 'insider' };
    check(M.buildDeductionModel(b.social, b.globals, { verdicts: { ded_b_morgan: { value: 'clear', kind: 'none' } } }, { allowSubmit: true }), 'board B');
    const aHeld = ALL('A').slice(0, 9);
    const a = pub('A', aHeld);
    a.globals['ded_faded:a_okafor_carry_1'] = true;
    check(M.buildDeductionModel(a.social, a.globals, {}), 'board A');
    const spec = {
        suspects: Object.fromEntries(FX.A.deduction.suspects.map((s) => [s, { held: aHeld, outcome: 'wrong_guilty' }])),
        heldNow: aHeld, globals: { 'ded_faded:a_okafor_carry_1': true, 'ded_saved:a_venn_want': true, 'ded_mark:ded_a_venn': { mark: 'clear', because: ['a_venn_pass'] } }
    };
    const r = revealed('A', spec);
    check(M.buildDebriefModel(r.social, r.globals, { verdicts: Object.fromEntries(FX.A.deduction.suspects.map((s) => [s, { value: 'guilty', kind: 'accuse' }])), disclosed: true, favours: ['ded_a_marsh'] }), 'debrief A');
    const rb = revealed('B', { suspects: Object.fromEntries(FX.B.deduction.suspects.map((s) => [s, { held: HELD_B, outcome: 'wrong_guilty' }])), heldNow: HELD_B });
    check(M.buildDebriefModel(rb.social, rb.globals, { verdicts: Object.fromEntries(FX.B.deduction.suspects.map((s) => [s, { value: 'guilty', kind: 'final' }])), disclosed: true }), 'debrief B');
});

test('the strings module and the model are pure: no window, document or DOM at load', () => {
    for (const rel of ['systems/deduction-strings.js', 'minigames/intel-board/deduction-model.js', 'minigames/intel-board/casebook-entries.js']) {
        const src = readFileSync(join(js, rel), 'utf8');
        assert.ok(!/\b(window|document|localStorage)\b/.test(src.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '')), rel);
    }
    assert.equal(typeof globalThis.window, 'undefined');
});

// ---------------------------------------------------------------- notes mode (blind playtests, P10-BL)

test('notes mode: where the board cannot make the call, the marks are notes and the line says how a call is made', () => {
    const finalB = (x) => { x.deduction.verdicts = { allowed: ['final'], when: 'final', reveal: 'end', finalCall: { requiresAll: false } }; };
    // A: calls are made in the world; A's own notesHow
    const a = pub('A');
    const ma = M.buildDeductionModel(a.social, a.globals, {});
    assert.equal(ma.notesMode, true);
    assert.equal(ma.notesLine, 'Your marks are notes, not calls. To name a cultist, accuse them to their face.');
    assert.equal(ma.labels.notesLabel, 'Your note:');
    assert.equal(ma.notesMarkedLine, null, 'nothing marked yet');
    // the default by the first allowed kind
    const byKind = (allowed) => {
        const x = pub('A', [], (s) => { delete s.deduction.strings.notesHow; s.deduction.verdicts = { allowed, when: 'anytime', reveal: 'now' }; });
        return M.buildDeductionModel(x.social, x.globals, {}).notesLine;
    };
    assert.equal(byKind(['accuse', 'ko']), 'Your marks are notes, not calls. To make a call, accuse them in person.');
    assert.equal(byKind(['report']), 'Your marks are notes, not calls. To make a call, report them.');
    assert.equal(byKind(['ko', 'act']), 'Your marks are notes, not calls. To make a call, act on what you know.');
    assert.equal(byKind(['trust']), 'Your marks are notes, not calls. Nothing counts until you act on it.');
    // B reports through a person: notes
    const b = M.buildDeductionModel(...Object.values(pub('B')), {});
    assert.equal(b.notesLine, 'Your marks are notes, not calls. To make a call, report them.');
    // a final-call case opened without allowSubmit: notes, the call comes later
    const f = pub('B', [], finalB);
    assert.equal(M.buildDeductionModel(f.social, f.globals, {}).notesLine, 'Your marks are notes, not calls. The call comes later, naming everyone at once.');
    // ... and opened to submit: the board makes the call, so no notes line and the old intro
    const fm = M.buildDeductionModel(f.social, f.globals, {}, { allowSubmit: true });
    assert.equal(fm.canSubmit, true);
    assert.equal(fm.notesMode, false);
    assert.equal(fm.notesLine, null);
    assert.equal(fm.notesMarkedLine, null);
    assert.equal(fm.introLine, 'Check each suspect against what to look for. Mark everyone, then make the call below.');
    // BF-E2 E2-a: a closed board shows no intro line, and makeCall / confirmCall can be renamed
    assert.equal(M.buildDeductionModel(f.social, f.globals, { closed: true }, { allowSubmit: true }).introLine, null);
    assert.equal(STR.deductionStrings({}).clueAlreadyHeld, 'Noted: already in your case file.');
    assert.equal(STR.deductionStrings({ clueAlreadyHeld: 'Seen it.' }).clueAlreadyHeld, 'Seen it.', 'a mission can override it');
    const ren = pub('B', [], (s) => { finalB(s); s.deduction.strings = { makeCall: 'Name the poisoner', confirmCall: 'Give Dace the names' }; });
    const rm = M.buildDeductionModel(ren.social, ren.globals, {}, { allowSubmit: true });
    assert.equal(rm.labels.makeCall, 'Name the poisoner');
    assert.equal(rm.labels.confirmCall, 'Give Dace the names');
    assert.equal(fm.labels.makeCall, 'Make the call', 'default unchanged');
    // a closed case: no notes line
    assert.equal(M.buildDeductionModel(a.social, a.globals, { closed: true }).notesLine, null);
});

test('notes mode: once something is marked and no call is made, the marked line points at how to make one', () => {
    const a = pub('A');
    const [s1, s2] = FX.A.deduction.suspects;
    a.globals[`ded_mark:${s1}`] = { mark: 'guilty', profile: FX.A.deduction.profiles[0].id };
    const m = M.buildDeductionModel(a.social, a.globals, {});
    assert.equal(m.notesMarkedLine, 'Pencilled in: a note, not a call. To name a cultist, accuse them to their face.');
    assert.equal(m.introLine, null);
    // once any call is made, no pointer
    const called = M.buildDeductionModel(a.social, a.globals, { verdicts: { [s2]: { value: 'clear', kind: 'trust' } } });
    assert.equal(called.notesMarkedLine, null);
    assert.ok(called.notesLine, 'the notes line itself stays');
    // nothing new reaches the model: the lines come from public data only (no truth, no solution)
    assert.ok(!JSON.stringify([m.notesLine, m.notesMarkedLine]).includes('solution'));
});

// ---------------------------------------------------------------- R1-F2: the notes "how" precedence

test('R1-F2 notes how: accuse, then report, then final (or when final), then act; a bare ko is general; every combination', () => {
    const ACC = 'Your marks are notes, not calls. To make a call, accuse them in person.';
    const REP = 'Your marks are notes, not calls. To make a call, report them.';
    const FIN = 'Your marks are notes, not calls. The call comes later, naming everyone at once.';
    const ACT = 'Your marks are notes, not calls. To make a call, act on what you know.';
    const ANY = 'Your marks are notes, not calls. Nothing counts until you act on it.';
    const line = (allowed, when) => {
        const x = pub('A', [], (s) => { delete s.deduction.strings.notesHow; s.deduction.verdicts = { allowed, when, reveal: 'now' }; });
        return M.buildDeductionModel(x.social, x.globals, {}).notesLine;
    };
    const table = [
        [['final', 'ko'], 'final', FIN],      // fixture D
        [['ko', 'final'], 'final', FIN],
        [['final', 'act'], 'final', FIN],
        [['final', 'ko', 'act'], 'final', FIN],
        [['final'], 'final', FIN],
        [['report', 'final'], 'final', REP],
        [['accuse', 'final'], 'final', ACC],
        [['accuse', 'report'], 'anytime', ACC],
        [['report', 'ko'], 'anytime', REP],
        [['ko', 'act'], 'anytime', ACT],
        [['act'], 'anytime', ACT],
        [['ko'], 'anytime', ANY],
        [['ko'], 'final', FIN],               // a final-call case makes its call at the end
        [['trust'], 'anytime', ANY],
        [[], 'anytime', ANY]
    ];
    for (const [allowed, when, want] of table) assert.equal(line(allowed, when), want, `${allowed.join('+')} when ${when}`);
});

// ---------------------------------------------------------------- R1-F1: the line under Finish

test('R1-F1 debrief: a line under Finish says whether Finish ends the mission; authored text wins; unknown shows none', () => {
    const r = pub('B', Object.keys(FX.B.intelFacts));
    const cv = { verdicts: {}, disclosed: true };
    assert.equal(M.buildDebriefModel(r.social, r.globals, cv).finishLine, null, 'unknown (no opts)');
    assert.equal(M.buildDebriefModel(r.social, r.globals, cv, { finishEnds: null }).finishLine, null);
    assert.equal(M.buildDebriefModel(r.social, r.globals, cv, { finishEnds: true }).finishLine, 'Finish ends the mission.');
    assert.equal(M.buildDebriefModel(r.social, r.globals, cv, { finishEnds: false }).finishLine, 'Finish closes the case file. The mission goes on.');
    r.social.deduction.debrief = Object.assign({}, r.social.deduction.debrief, { finishGoesOnLine: 'Finish closes the file. Head to the altar.', finishEndsLine: 'Finish closes the mission.' });
    assert.equal(M.buildDebriefModel(r.social, r.globals, cv, { finishEnds: false }).finishLine, 'Finish closes the file. Head to the altar.');
    assert.equal(M.buildDebriefModel(r.social, r.globals, cv, { finishEnds: true }).finishLine, 'Finish closes the mission.');
});

// PM2-3: every JSON fixture plus the rendered case and showcase scenarios (deduction-cases.json, from
// scripts/validate_scenario.rb's render_erb_to_json on scenarios/{test_social_deduction_*,showcase_deduction_*}),
// over many held sets (every subset up to 14 cells, else every prefix plus 3000 seeded random sets). Per
// nudged suspect: the nudge text is the same for guilty and for innocent suspects with the same how, and
// no line holds any clue label, so the wording cannot tell the player which way to call.
test('PM2-1 / PM2-3: the nudge text depends only on its how, never on guilt or a clue name (every case, many held sets)', () => {
    const CASES = JSON.parse(readFileSync(join(here, 'fixtures/social/deduction-cases.json'), 'utf8'));
    const all = { ...FX, ...CASES };
    let rnd = 12345; const rand = () => (rnd = (rnd * 1103515245 + 12345) % 2147483648) / 2147483648;
    const seen = {};   // how -> { lines: Set, statuses: Set }
    let nudged = 0;
    for (const [k, fx] of Object.entries(all)) {
        if (!fx.deduction || !fx.intelFacts) continue;
        const ded = clone(fx.deduction); ded.nudge = true; delete ded.solution;
        const cells = D.cellsOf(fx.deduction, fx.intelFacts);
        const facts = cells.map((c) => c.fact);
        ded.skeleton = Object.fromEntries(cells.map((c) => [c.fact, { suspect: c.suspect, slot: c.slot }]));
        const labels = Object.values(fx.deduction.clues || {}).map((c) => c && c.label).filter(Boolean);
        const sets = [];
        if (facts.length <= 14) { for (let m = 0; m < (1 << facts.length); m++) sets.push(facts.filter((_, i) => m & (1 << i))); }
        else {
            for (let n = 0; n <= facts.length; n++) sets.push(facts.slice(0, n));
            for (let i = 0; i < 3000; i++) sets.push(facts.filter(() => rand() < 0.3 + 0.6 * rand()));
        }
        for (const held of sets) {
            const social = { deduction: ded, people: fx.people, intelFacts: clone(fx.intelFacts) };
            const globals = {}; for (const f of held) globals[`se_intel_${f}`] = true;
            const evs = D.evaluateAll(held, fx.deduction, fx.intelFacts);
            const m = M.buildDeductionModel(social, globals, {});
            for (const sus of m.suspects) {
                if (!sus.nudge || !sus.nudgeLines || sus.nudgeLines.length < 2) continue;
                nudged++;
                const line = sus.nudgeLines[1];
                const gc = evs[sus.id] && (evs[sus.id].byCount || []).some((t) => t && t.how === 'guiltyCount');
                const how = gc ? 'guiltyCount' : sus.nudgeHow;
                const rec = (seen[how] = seen[how] || { lines: new Set(), statuses: new Set() });
                rec.lines.add(line);
                if (evs[sus.id]) rec.statuses.add(evs[sus.id].status);
                for (const label of labels) assert.ok(!line.toLowerCase().includes(label.toLowerCase()), `${k}: "${line}" names "${label}"`);
            }
        }
    }
    assert.ok(nudged > 1000, `swept ${nudged} nudges`);
    for (const [how, rec] of Object.entries(seen)) assert.equal(rec.lines.size, 1, `how ${how}: one text for ${[...rec.statuses]}: ${[...rec.lines]}`);
    assert.ok(seen.count && seen.count.statuses.has('guilty') && seen.count.statuses.has('clear'), 'the sweep sees both guilty and clear count decisions');
});

test('the profile label in brackets only when it differs from the verdict label (no "Poisoner (Poisoner)")', () => {
    const p = pub('B', ['b_okoro_access'], (s) => { s.deduction.verdictNoun = { guilty: 'Insider', clear: 'No further action' }; });
    p.globals['ded_mark:ded_b_okoro'] = { mark: 'guilty', profile: 'insider', because: [] };
    const m = M.buildDeductionModel(p.social, p.globals, {});
    assert.equal(m.suspects[1].confirmations.guilty.insider, 'Marked Erik Lindqvist: Insider.');
    const q = pub('B', [], (s) => { s.deduction.verdictNoun = { guilty: 'Refer to HR', clear: 'No further action' }; });
    assert.equal(M.buildDeductionModel(q.social, q.globals, {}).suspects[1].confirmations.guilty.insider, 'Marked Erik Lindqvist: Refer to HR (Insider).');
});

test('the brackets are dropped for Poisoner/Poisoner and Sleeper/Sleeper, kept when the words differ', () => {
    for (const noun of ['Poisoner', 'Sleeper']) {
        const p = pub('B', ['b_okoro_access'], (s) => {
            s.deduction.verdictNoun = { guilty: noun, clear: 'No further action' };
            s.deduction.profiles = s.deduction.profiles.map((x, i) => (i === 0 ? { ...x, label: noun.toLowerCase() === 'poisoner' ? ' poisoner ' : noun } : x));
        });
        const id = p.social.deduction.profiles[0].id;
        p.globals['ded_mark:ded_b_okoro'] = { mark: 'guilty', profile: id, because: [] };
        const m = M.buildDeductionModel(p.social, p.globals, {});
        assert.equal(m.suspects[0].confirmations.guilty[id], `Marked Ngozi Okoro: ${noun}.`, `${noun} is not repeated in brackets`);
    }
});

test('EP1-R1: the board\'s locked line and verdict line say "started a fight" for a fight, "knocked out" otherwise', () => {
    const cv = { verdicts: { ded_a_okafor: { value: 'guilty', kind: 'ko' } } };
    const lockedOf = (extra) => {
        const p = pub('A', [], (s) => { s.deduction.verdicts.allowed = ['accuse', 'ko', 'trust']; });
        const m = M.buildDeductionModel(p.social, { ...p.globals, ...extra }, cv);
        return [m.suspects[0].lockedText, m.suspects[0].verdictLine];
    };
    assert.deepEqual(lockedOf({ 'ded_fight:ded_a_okafor': true }), ['Verdict given: Cultist (started a fight)', 'Verdict: Cultist (started a fight)']);
    assert.deepEqual(lockedOf({}), ['Verdict given: Cultist (knocked out)', 'Verdict: Cultist (knocked out)']);
});

// ---- R3-E1: countsView "grid" and nudge "summary" ----------------------------------------------------------

const HELD_B4 = ['b_okoro_grievance', 'b_lindqvist_grievance', 'b_haddad_grievance', 'b_morgan_grievance', 'b_haddad_access', 'b_morgan_access'];

test('countsView grid: pips and found names only; absent is grid, list keeps the sentence view', () => {
    const held = ['b_okoro_grievance', 'b_haddad_grievance'];
    // FUN_AUDIT 1(c): absent now means grid; "list" is the opt-in sentence view (the fixtures pin it)
    const dflt = pub('B', held, (s) => { delete s.deduction.countsView; });
    assert.equal(M.buildDeductionModel(dflt.social, dflt.globals, {}).countsView, 'grid', 'absent countsView is the grid');
    const plain = pub('B', held);
    const mp = M.buildDeductionModel(plain.social, plain.globals, {});
    assert.equal(mp.countsView, null);
    assert.ok(mp.counts.every((r) => r.pips === undefined));
    assert.ok(mp.remainingBySlot.length > 0, 'today: a "still hidden" line per slot');
    assert.equal(mp.labels.countsHeading, 'Clues in this case (guilty or not)');

    const { social, globals } = pub('B', held, (s) => { s.deduction.countsView = 'grid'; });
    const m = M.buildDeductionModel(social, globals, {});
    assert.equal(m.countsView, 'grid');
    assert.deepEqual(m.remainingBySlot, [], 'no "Still hidden here" or "Not yet found" text in grid mode');
    assert.equal(m.labels.countsHeading, 'How many of each');
    for (const r of m.counts) {
        assert.equal(r.pips.length, r.count);
        assert.equal(r.pips.filter(Boolean).length, r.found);
        assert.equal(r.foundOn.length, r.found);
    }
    const found = m.counts.filter((r) => r.found > 0);
    assert.ok(found.length > 0);
    // no suspect named beside a value that has an unfound pip
    const names = m.suspects.map((x) => x.name);
    for (const r of m.counts.filter((x) => x.found < x.count)) {
        for (const n of names) if (!r.foundOn.includes(n)) assert.ok(!JSON.stringify(r.pips).includes(n));
    }
    // the heading is overridable
    const o = pub('B', held, (s) => { s.deduction.countsView = 'grid'; s.deduction.strings = { countsHeadingGrid: 'Tally' }; });
    assert.equal(M.buildDeductionModel(o.social, o.globals, {}).labels.countsHeading, 'Tally');
});

test('nudge default: absent nudge is the summary form, true stays the opt-in per-card form (FUN_AUDIT 1c)', () => {
    const a = pub('B', HELD_B4, (s) => { delete s.deduction.nudge; });
    const ma = M.buildDeductionModel(a.social, a.globals, {});
    assert.equal(ma.nudgeOn, false);
    assert.ok(ma.nudgeSummary && /^You could settle \d+ more of them now\.$/.test(ma.nudgeSummary));
    for (const x of ma.suspects) assert.deepEqual(x.nudgeLines, []);
    const f = pub('B', HELD_B4, (s) => { s.deduction.nudge = false; });
    assert.equal(M.buildDeductionModel(f.social, f.globals, {}).nudgeSummary, null, 'false stays none');
    const t = pub('B', HELD_B4, (s) => { s.deduction.nudge = true; });
    assert.equal(M.buildDeductionModel(t.social, t.globals, {}).nudgeOn, true);
});

test('nudge summary: no per-card lines, no guessLine, one nameless line for unmarked decidable suspects', () => {
    const { social, globals } = pub('B', HELD_B4, (s) => { s.deduction.nudge = 'summary'; });
    const m = M.buildDeductionModel(social, globals, {});
    assert.equal(m.nudgeOn, false);
    for (const x of m.suspects) { assert.equal(x.nudge, false); assert.deepEqual(x.nudgeLines, []); }
    const n = m.suspects.filter((x) => x.decidable && x.mark === 'undecided').length;
    assert.ok(n >= 1);
    assert.equal(m.nudgeSummary, `You could settle ${n} more of them now.`);
    for (const x of m.suspects) assert.ok(!m.nudgeSummary.includes(x.name));
    // n excludes marked suspects
    const g2 = { ...globals, 'ded_mark:ded_b_haddad': { mark: 'clear', because: [] } };
    const m2 = M.buildDeductionModel(social, g2, {});
    const n2 = m2.suspects.filter((x) => x.decidable && x.mark === 'undecided').length;
    assert.equal(n2, n - 1);
    assert.equal(m2.nudgeSummary, n2 > 0 ? `You could settle ${n2} more of them now.` : null);
    // nothing to settle once every decidable suspect is marked
    const g3 = { ...globals };
    for (const x of m.suspects) if (x.decidable) g3[`ded_mark:${x.id}`] = { mark: 'clear', because: [] };
    assert.equal(M.buildDeductionModel(social, g3, {}).nudgeSummary, null);
    // closed: hidden
    assert.equal(M.buildDeductionModel(social, globals, { closed: true }).nudgeSummary, null);
    // the final panel names nobody in summary mode
    const f = pub('B', HELD_B4, (s) => { s.deduction.nudge = 'summary'; s.deduction.verdicts = { allowed: ['final'], when: 'final', reveal: 'end', finalCall: { requiresAll: false } }; });
    const gf = { ...f.globals };
    for (const id of f.social.deduction.suspects) gf[`ded_mark:${id}`] = { mark: 'clear', because: [] };
    const mf = M.buildDeductionModel(f.social, gf, {}, { allowSubmit: true });
    assert.ok(mf.finalPanel, 'the final panel is up');
    assert.equal(mf.finalPanel.guessLine, null);
});

test('nudge summary guard: hidden while fewer than two cards hold a clue, so it never points at one card', () => {
    // one clue on one card: decidable or not, no line
    const one = pub('B', ['b_okoro_grievance'], (s) => { s.deduction.nudge = 'summary'; });
    assert.equal(M.buildDeductionModel(one.social, one.globals, {}).nudgeSummary, null);
    // many clues on one card only
    const oneCard = pub('B', ['b_haddad_grievance', 'b_haddad_access'], (s) => { s.deduction.nudge = 'summary'; });
    const mc = M.buildDeductionModel(oneCard.social, oneCard.globals, {});
    assert.equal(mc.suspects.filter((x) => x.found > 0).length, 1);
    assert.equal(mc.nudgeSummary, null);
    // one unmarked card left: the line would name it by elimination, so it hides
    const lastOne = pub('B', HELD_B4, (s) => { s.deduction.nudge = 'summary'; });
    const ids = lastOne.social.deduction.suspects;
    const gl = { ...lastOne.globals };
    for (const id of ids.slice(1)) gl[`ded_mark:${id}`] = { mark: 'clear', because: [] };
    const ml = M.buildDeductionModel(lastOne.social, gl, {});
    assert.equal(ml.suspects.filter((x) => x.mark === 'undecided' && !x.locked).length, 1);
    assert.equal(ml.nudgeSummary, null);
    // true and false behave as today
    const t = pub('B', HELD_B4, (s) => { s.deduction.nudge = true; });
    const mt = M.buildDeductionModel(t.social, t.globals, {});
    assert.equal(mt.nudgeSummary, null);
    assert.ok(mt.suspects.some((x) => x.nudgeLines.length > 0));
    const f = pub('B', HELD_B4, (s) => { s.deduction.nudge = false; });
    assert.equal(M.buildDeductionModel(f.social, f.globals, {}).nudgeSummary, null);
});

// BC3: a clue's optional `notClause` is how a negated profile part reads in a "yes" line, so the debrief
// never prints "no seen elsewhere at nine". Without it the old "no <label>" stays.
test('BC3: notClause words a negated profile leaf; without it "no <label>" stays', () => {
    const CASES = JSON.parse(readFileSync(join(here, 'fixtures/social/deduction-cases.json'), 'utf8'));
    const fx = CASES.showcase_deduction_board;
    const whyLine = (mutate) => {
        const social = { deduction: clone(fx.deduction), people: fx.people, intelFacts: clone(fx.intelFacts) };
        if (mutate) mutate(social.deduction);
        const held = D.cellsOf(social.deduction, social.intelFacts).map((c) => c.fact);
        const suspects = {};
        for (const s of social.deduction.suspects) suspects[s] = { held, outcome: s === 'sc1_partner' ? 'right_guilty' : 'right_clear' };
        social.deduction.reveal = { suspects: {} };
        const globals = {}; for (const f of held) globals[`se_intel_${f}`] = true;
        const verdicts = { sc1_partner: { value: 'guilty', kind: 'final' } };
        const m = M.buildDebriefModel(social, globals, { verdicts, disclosed: true, closed: true });
        return m.cards.find((c) => c.id === 'sc1_partner').why.map((w) => w.line).join(' | ');
    };
    assert.match(whyLine(), /yes, not seen elsewhere at nine/);
    assert.match(whyLine((d) => { delete d.clues.seen_elsewhere.notClause; }), /yes, no seen elsewhere at nine/);
});

test('closedByList: a string or a list, and either global closes the route', () => {
    assert.deepEqual(M.closedByList({}), []);
    assert.deepEqual(M.closedByList({ closedBy: 'a' }), ['a']);
    assert.deepEqual(M.closedByList({ closedBy: ['a', 'b'] }), ['a', 'b']);
    const held = ['b_okoro_grievance'];
    const spec = { suspects: { ded_b_okoro: { held, outcome: 'wrong_guilty' } }, heldNow: held };
    const verdicts = { ded_b_okoro: { value: 'guilty', kind: 'final' } };
    const route = { via: 'trigger', id: 't', place: 'the coat', closedBy: ['x_cold', 'x_refused'] };
    for (const [globals, closed] of [[{}, false], [{ x_cold: true }, true], [{ x_refused: true }, true]]) {
        const r = revealed('B', { ...spec, globals }, (s) => {
            s.deduction.reveal.suspects.ded_b_okoro.settling = ['b_okoro_device'];
            s.intelFacts.b_okoro_device.deduction.routes = [route];
        });
        const c = card(M.buildDebriefModel(r.social, r.globals, { verdicts, disclosed: true }), 'ded_b_okoro');
        assert.equal(c.settling[0].closed, closed, JSON.stringify(globals));
    }
});

test('the book\'s outcome: plain words for "matched no profile", and no "0 of 0" count', () => {
    const d = debriefB({ verdicts: {}, outcomes: { ded_b_okoro: 'right_clear', ded_b_lindqvist: 'right_clear', ded_b_haddad: 'right_clear', ded_b_morgan: 'right_clear' },
        mutate: (social) => { social.deduction.casebook = 'book'; } });
    assert.equal(card(d, 'ded_b_morgan').truth.line, 'The evidence says: Not an agent (no line of the key fits them)');
    assert.doesNotMatch(d.summary.line, /0 of 0|profile/);
    assert.match(d.summary.line, /^Rightly left alone: 4/);
    const g = debriefB({ verdicts: { ded_b_okoro: { value: 'guilty', kind: 'final' } }, outcomes: { ded_b_okoro: 'right_guilty', ded_b_lindqvist: 'right_clear', ded_b_haddad: 'right_clear', ded_b_morgan: 'right_clear' },
        mutate: (social) => { social.deduction.casebook = 'book'; } });
    assert.match(g.summary.line, /^Named rightly: 1 of 1\. Rightly left alone: 3/);
    const old = debriefB({ verdicts: {}, outcomes: { ded_b_okoro: 'right_clear', ded_b_lindqvist: 'right_clear', ded_b_haddad: 'right_clear', ded_b_morgan: 'right_clear' } });
    assert.match(old.summary.line, /^Named and matched a profile: 0 of 0/, 'other cases keep their line');
});
