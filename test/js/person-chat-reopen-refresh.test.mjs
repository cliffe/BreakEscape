// Person-chat reopen refresh: a reopen that rests on saved choices re-evaluates them without
// replaying the knot top (no repeated writes, no repeated tags), and writes only what a changed
// global genuinely changed. Run with: node --test test/js/person-chat-reopen-refresh.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync, writeFileSync, mkdtempSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const dir = mkdtempSync(join(tmpdir(), 'person-chat-reopen-refresh-'));
writeFileSync(join(dir, 'reopen.mjs'), readFileSync(join(root, 'public/break_escape/js/minigames/person-chat/person-chat-reopen.js'), 'utf8'));
writeFileSync(join(dir, 'ink-engine.mjs'), readFileSync(join(root, 'public/break_escape/js/systems/ink/ink-engine.js'), 'utf8'));
globalThis.inkjs = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const R = await import(pathToFileURL(join(dir, 'reopen.mjs')).href);
const { default: InkEngine } = await import(pathToFileURL(join(dir, 'ink-engine.mjs')).href);
const { refreshReopenedChoices, reopenHubDisplay, closedByExit, rememberShownText, forgetShownText, markClosedByExit, snapVars } = R;

let n = 0;
function compile(src) {
    const d = mkdtempSync(join(dir, 'fx-'));
    writeFileSync(join(d, 's.ink'), src);
    const r = spawnSync(join(root, 'bin/inklecate'), ['-o', join(d, 's.json'), join(d, 's.ink')], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    return JSON.parse(readFileSync(join(d, 's.json'), 'utf8').replace(/^﻿/, ''));
}

/** A story with a fake gameState and a global observer that mimics NCS (counts writes and requestSoon calls). */
async function env(json, { locals = [], id = `npc${n++}` } = {}) {
    const engine = new InkEngine(id);
    await engine.loadStory(json);
    const story = engine.story;
    const globals = new Set(Object.keys(snapVars(story)).filter(k => !locals.includes(k)));
    const gs = {};
    for (const k of globals) gs[k] = snapVars(story)[k];
    const spy = { calls: [], soon: 0 };
    story.variablesState.variableChangedEvent = (name, val) => {
        if (!globals.has(name)) return;
        const v = val?.valueObject ?? val;
        if (gs[name] === v) return;
        gs[name] = v; spy.calls.push(name); spy.soon++;
    };
    forgetShownText(id);
    return { engine, story, globals, gs, spy, id };
}
const sync = e => { for (const k of e.globals) e.story.variablesState[k] = e.gs[k]; };
function toChoices(e, from) {
    if (from) e.story.ChoosePathString(from);
    let r;
    do {
        r = e.engine.continue();
        if (r.text && r.text.trim()) rememberShownText(e.id, r.text, r.tags);
    } while (!r.choices.length && r.canContinue);
    return r;
}
function pick(e, re) {
    const i = e.story.currentChoices.findIndex(c => re.test(c.text));
    assert.ok(i >= 0, `choice ${re} present`);
    e.story.ChooseChoiceIndex(i);
    return toChoices(e);
}
/** Close and reopen: save, sync the globals, call the helper (as person-chat-minigame does). */
function reopen(e) {
    const savedJson = e.story.state.ToJson();
    sync(e);
    return refreshReopenedChoices({ npcId: e.id, story: e.story, engine: e.engine, savedJson, isGlobal: k => e.globals.has(k) });
}
const texts = e => e.story.currentChoices.map(c => c.text);
/** The old path: re-navigate to the choice owner knot and run it for real, observer attached. */
function oldReopen(e) {
    const knot = R.choiceOwnerKnot(e.story);
    sync(e);
    e.story.ChoosePathString(knot);
    do { e.engine.continue(); } while (e.story.canContinue);
}

const BASE = `VAR counter = 0
VAR flag = false
VAR alarm = false
VAR trust = 50
VAR visits_here = 0
VAR cold = false
VAR seen = false
VAR gate = false
-> top
=== top ===
~ counter += 10
Boss: Hello. #influence_increased
+ {flag} [Secret ask] -> done
+ [Ask] -> done
=== done ===
Boss: Fine.
-> top
=== shop ===
= menu
~ visits_here += 1
Clerk: Welcome.
+ [Buy] -> shop.menu
+ {flag} [Special] -> shop.menu
=== g ===
~ cold = false
Intro.
- (lbl)
+ {not cold} [Chat] Nice. -> lbl
+ [Insult]
  ~ cold = true
  Ouch. -> lbl
+ [Leave] -> DONE
=== h ===
~ cold = true
+ [Ask] Reply.
-
+ {cold} [Cold choice] -> DONE
+ [Warm] -> DONE
=== sil ===
{alarm:
  ~ trust -= 10
}
Guard: Hi.
+ [Ok] -> sil
=== nl ===
Boss: Greeting.
{flag:
  Boss: New line. #set_global:seen:true
}
Boss: Tail. #give_item:x
+ [Ok] -> nl
=== bool ===
~ seen = true
Clerk: Hmm.
+ {gate} [Gated] -> bool
+ [Plain] -> bool
=== boolN ===
{flag:
  ~ seen = true
}
Clerk: Hmm.
+ [Plain] -> boolN
=== tun ===
-> t ->
Back.
-> DONE
=== t ===
Tunnel text.
+ [Go] ->->
=== shuf ===
{~Alpha|Beta|Gamma|Delta}
+ [Again] -> shuf
=== bye ===
{&Bye one.|Bye two.|Bye three.}
+ [Again] -> bye
=== hubline ===
~ counter += 1
Hub: Pick. #speaker:npc #complete_task:one
+ [A] -> hubline
`;
const base = compile(BASE);

test('1. knot-top write and tag run once over three reopens (unchanged)', async () => {
    const e = await env(base);
    toChoices(e, 'top');
    assert.equal(e.gs.counter, 10);
    const calls0 = e.spy.calls.length;
    for (let i = 0; i < 3; i++) {
        const r = reopen(e);
        assert.equal(r.mode, 'unchanged'); assert.equal(r.result, null);
    }
    assert.equal(e.gs.counter, 10);
    assert.equal(e.story.variablesState.counter, 10);
    assert.equal(e.spy.calls.length, calls0);
    assert.equal(e.spy.soon, 1, 'only the first visit synced');
});

test('2. a gated choice appears when its flag flips; nothing is written (refreshed)', async () => {
    const e = await env(base);
    toChoices(e, 'top');
    const soon = e.spy.soon;
    e.gs.flag = true;
    const r = reopen(e);
    assert.equal(r.mode, 'refreshed');
    assert.deepEqual(texts(e), ['Secret ask', 'Ask']);
    assert.equal(e.gs.counter, 10);
    assert.equal(e.story.variablesState.counter, 10);
    assert.equal(e.spy.soon, soon);
    assert.equal(reopen(e).mode, 'unchanged');
});

test('2b. a choice with the same words but another target replaces the saved one (refreshed)', async () => {
    const e = await env(compile(`VAR ready = false
VAR early = true
-> hub
=== hub ===
Ravi: Well?
+ {ready} [I have your stick.] -> thanks
+ {early} [I have your stick.] -> still_open
+ [Leave it.] -> DONE
=== thanks ===
Ravi: Thank you.
-> DONE
=== still_open ===
Ravi: A step is still open.
-> DONE
`));
    toChoices(e);
    const before = texts(e);
    e.gs.ready = true;
    e.gs.early = false;
    assert.equal(reopen(e).mode, 'refreshed');
    assert.deepEqual(texts(e), before, 'the player sees the same words');
    e.story.ChooseChoiceIndex(0);
    let said = '';
    while (e.story.canContinue) said += e.story.Continue();
    assert.match(said, /Thank you/);
});
test('2c. a later choice whose target changed while the list was open is replaced too (refreshed)', async () => {
    const e = await env(compile(`VAR ready = false
-> hub
=== hub ===
Ravi: Well?
+ [Leave it.] -> DONE
+ {ready} [I have your stick.] -> thanks
+ {not ready} [I have your stick.] -> still_open
=== thanks ===
Ravi: Thank you.
-> DONE
=== still_open ===
Ravi: A step is still open.
-> DONE
`));
    toChoices(e);
    // the quest finished while the list was on screen, so the saved state already says ready
    e.story.variablesState.ready = true;
    assert.equal(reopen(e).mode, 'refreshed');
    e.story.ChooseChoiceIndex(1);
    let said = '';
    while (e.story.canContinue) said += e.story.Continue();
    assert.match(said, /Thank you/);
});
test('3. a stitch hub prelude is not repeated', async () => {
    const e = await env(base);
    toChoices(e, 'shop');
    assert.equal(e.story.variablesState.visits_here, 1);
    for (let i = 0; i < 2; i++) assert.equal(reopen(e).mode, 'unchanged');
    assert.equal(e.story.variablesState.visits_here, 1);
    assert.deepEqual(texts(e), ['Buy']);
});

test('4. a rest under a gather the knot top does not reproduce is kept (no entry)', async () => {
    const e = await env(base);
    toChoices(e, 'g');
    pick(e, /Insult/);
    assert.equal(e.story.variablesState.cold, true);
    assert.deepEqual(texts(e), ['Insult', 'Leave']);
    // inkjs cannot ChoosePathString into a named gather ("g.lbl" is approximated to "g"), but it
    // resolves the indexed container path exactly (R1 S2), so the rest is entered there: the
    // knot top's `~ cold = false` does not run, and the conditions are re-checked
    const gBefore = e.story.state.ToJson();
    const r = reopen(e);
    assert.equal(r.mode, 'unchanged'); assert.equal(r.result, null);
    assert.equal(e.story.state.ToJson(), gBefore);
    assert.equal(e.story.variablesState.cold, true, 'the knot top did not reset cold');
    assert.deepEqual(texts(e), ['Insult', 'Leave']);
    const h = await env(base);
    toChoices(h, 'h');
    pick(h, /Ask/);
    assert.deepEqual(texts(h), ['Cold choice', 'Warm']);
    const before = h.story.state.ToJson();
    const k = reopen(h);
    assert.equal(k.mode, 'unchanged');
    assert.equal(h.story.state.ToJson(), before, 'story untouched');
});

test('R1 S2. a labelled-gather rest re-checks its conditions: a flipped global refreshes the list', async () => {
    const e = await env(compile(`VAR open = false
VAR n = 0
-> hub
=== hub ===
~ n += 1
Boss: Welcome.
- (topics)
+ [Ask] -> topics
+ {open} [Secret] -> topics
+ [Bye] -> DONE
`));
    toChoices(e, 'hub');
    pick(e, /Ask/);
    assert.deepEqual(texts(e), ['Ask', 'Bye']);
    e.gs.open = true; // flipped elsewhere; the reopen syncs it into the story after the save
    const r = reopen(e);
    assert.equal(r.mode, 'refreshed', `${r.mode} ${r.reason}`);
    assert.deepEqual(texts(e), ['Ask', 'Secret', 'Bye']);
    assert.equal(e.story.variablesState.n, 1, 'the knot top did not run again');
});

test('R1 S1. an invisible default (* ->) is not shown as a blank button after a save/restore', async () => {
    const e = await env(compile(`=== hub ===
Boss: Hi.
+ [Ask] -> hub
* ->
  -> hub
`));
    toChoices(e, 'hub');
    const r = reopen(e);
    assert.equal(r.mode, 'unchanged');
    assert.deepEqual(texts(e), ['Ask']);
    assert.deepEqual(r.result ? r.result.choices.map(c => c.text) : ['Ask'], ['Ask']);
    // the restored story, loaded fresh as the chat does after a reload, also hides it
    const f = await env(compile(`=== hub ===
Boss: Hi.
+ [Ask] -> hub
* ->
  -> hub
`));
    toChoices(f, 'hub');
    const saved = f.story.state.ToJson();
    f.story.state.LoadJson(saved);
    assert.equal(f.story.currentChoices.length, 2, 'inkjs itself loses the flag (the bug)');
    const r2 = refreshReopenedChoices({ npcId: f.id, story: f.story, engine: f.engine, savedJson: saved, isGlobal: () => false });
    assert.equal(f.story.currentChoices.length, 1);
    assert.equal(f.story.currentChoices[0].index, 0);
    f.story.ChooseChoiceIndex(0);
    assert.ok(r2.mode);
});

test('5. a silent conditional write a changed global now makes is written once (changed)', async () => {
    const e = await env(base);
    toChoices(e, 'sil');
    const soon = e.spy.soon;
    e.gs.alarm = true;
    const r = reopen(e);
    assert.equal(r.mode, 'changed');
    assert.deepEqual(r.genuineGlobals, ['trust']);
    assert.equal(e.gs.trust, 40);
    assert.deepEqual(e.spy.calls, ['trust']);
    assert.equal(e.spy.soon, soon + 1);
    assert.equal(reopen(e).mode, 'unchanged');
    assert.equal(e.gs.trust, 40);
});

test('6. a new line a changed global prints comes with its tags once; the tail tags do not re-fire', async () => {
    const e = await env(base);
    toChoices(e, 'nl');
    e.gs.flag = true;
    const r = reopen(e);
    assert.equal(r.mode, 'changed');
    assert.match(r.result.text, /New line\./);
    assert.doesNotMatch(r.result.text, /Greeting|Tail/);
    assert.deepEqual(r.result.tags, ['set_global:seen:true']);
    assert.equal(r.result.tags.some(t => /give_item/.test(t)), false);
    assert.deepEqual(r.result.choices.map(c => c.text), ['Ok']);
    rememberShownText(e.id, r.result.text, r.result.tags);
    const again = reopen(e);
    assert.equal(again.mode, 'unchanged');
    assert.equal(again.result, null);
});

test('R1 S3. an identical tagged line between a changed opener and a changed closer does not re-fire its action tag', async () => {
    const e = await env(compile(`VAR flag = false
=== s ===
{flag:
  Boss: Opener. #speaker:npc
}
Boss: Middle. #give_item:key #speaker:npc
{flag:
  Boss: Closer. #set_global:seen:true
}
+ [Ok] -> s
`));
    toChoices(e, 's');
    e.gs.flag = true;
    const r = reopen(e);
    assert.equal(r.mode, 'changed');
    assert.match(r.result.text, /Opener/); assert.match(r.result.text, /Closer/);
    assert.equal(r.result.tags.some(t => /give_item/.test(t)), false, 'give_item ran when Middle was first shown');
    assert.ok(r.result.tags.includes('set_global:seen:true'), 'the new closer keeps its own tag');
});

test('B1. an unrelated boolean flipped elsewhere is refreshed; one the knot writes only now is changed', async () => {
    const e = await env(base);
    toChoices(e, 'bool');
    e.story.variablesState.seen = true;
    e.gs.gate = true;
    const r = reopen(e);
    assert.equal(r.mode, 'refreshed');
    assert.deepEqual(texts(e), ['Gated', 'Plain']);
    const f = await env(base);
    toChoices(f, 'boolN');
    assert.equal(f.gs.seen, false);
    f.gs.flag = true;
    const c = reopen(f);
    assert.equal(c.mode, 'changed');
    assert.deepEqual(c.genuineGlobals, ['seen']);
    assert.equal(f.gs.seen, true);
});

test('8. a choice resting inside a tunnel is kept untouched, and the pick returns to the caller', async () => {
    const e = await env(base);
    toChoices(e, 'tun');
    const before = e.story.state.ToJson();
    const r = reopen(e);
    assert.equal(r.mode, 'kept'); assert.equal(r.reason, 'tunnel');
    assert.equal(e.story.state.ToJson(), before);
    e.story.ChooseChoiceIndex(0);
    const out = e.engine.continue();
    assert.match(out.text, /Back\./);
});

test('10. a chat closed by exit is never refreshed (fresh visit)', () => {
    forgetShownText('quitter');
    rememberShownText('quitter', 'Boss: Bye.', ['exit_conversation']);
    assert.equal(closedByExit('quitter'), true);
    forgetShownText('walker');
    rememberShownText('walker', 'Boss: Bye.', []);
    assert.equal(closedByExit('walker'), false);
    markClosedByExit('walker');
    assert.equal(closedByExit('walker'), true);
});

test('11. display-only hub: presentation and complete_task tags only, story position unchanged', async () => {
    const e = await env(base);
    toChoices(e, 'hubline');
    const before = e.story.state.ToJson();
    const d = reopenHubDisplay({ story: e.story, engine: e.engine });
    assert.match(d.text, /Hub: Pick\./);
    assert.deepEqual(d.tags, ['speaker:npc']);
    assert.deepEqual(d.actionTags, ['complete_task:one']);
    assert.equal(e.story.state.ToJson(), before);
    assert.equal(e.story.variablesState.counter, 1);
});

test('12. a shuffle pick is the same after a refreshed reopen (random state kept)', async () => {
    const e = await env(base);
    toChoices(e, 'shuf');
    e.gs.flag = true;
    sync(e);
    const ref = e.story.state.ToJson();
    const r = reopen(e);
    assert.ok(['unchanged', 'refreshed'].includes(r.mode));
    pick(e, /Again/);
    const afterReopen = e.engine.currentText;
    // the next draw continues the saved sequence: the same one a never-reopened story gives
    e.story.state.LoadJson(ref);
    pick(e, /Again/);
    assert.equal(afterReopen, e.engine.currentText);
});

test('F1. a knot that prints a new line on every entry (ca12_bye) shows it display-only, no tags', async () => {
    const e = await env(base);
    toChoices(e, 'bye');
    const r = reopen(e);
    assert.equal(r.mode, 'unchanged');
    assert.ok(r.result && r.result.displayOnly === true);
    assert.match(r.result.text, /Bye two\./);
    assert.deepEqual(r.result.tags, []);
    assert.deepEqual(r.result.choices.map(c => c.text), ['Again']);
});

test('error: an ink error in the look-ahead leaves the story as it was (kept)', async () => {
    const j = compile('VAR n = 0\n-> a\n=== a ===\n~ n += 1\nHi.\n+ [Go] -> a\n');
    const e = await env(j);
    toChoices(e, 'a');
    const r = refreshReopenedChoices({ npcId: e.id, story: e.story, engine: e.engine, savedJson: null });
    assert.equal(r.mode, 'kept');
});

// ---- eh_lodge, pinned with the shipped ded_l_hargreaves.json -----------------------------------
const lodgeDir = join(root, 'scenarios/eh_lodge/ink');
const loadLodge = name => JSON.parse(readFileSync(join(lodgeDir, `${name}.json`), 'utf8').replace(/^﻿/, ''));
async function hargreavesAtTopics() {
    const e = await env(loadLodge('ded_l_hargreaves'), { locals: ['hargreaves_went_cold', 'hargreaves_push_owed'] });
    e.spy.se = [];
    e.engine.bindExternalFunction('se_influence', (...a) => { e.spy.se.push(a); return 0; });
    let r = toChoices(e, 'start');
    for (let i = 0; i < 6 && !e.story.currentChoices.some(c => /studying/.test(c.text)); i++) {
        if (!r.choices.length) break;
        e.story.ChooseChoiceIndex(0);
        r = toChoices(e);
    }
    pick(e, /studying/);
    return e;
}

test('7. ded_l_hargreaves: a flipped global at hub.topics shows the narrator line once and spends nothing', async () => {
    const e = await hargreavesAtTopics();
    const infl = e.gs.ded_l_hargreaves_influence;
    const seCalls = e.spy.se.length;
    const soon = e.spy.soon;
    e.gs.ded_hs_struck = true;
    const r = reopen(e);
    assert.equal(r.mode, 'changed');
    assert.equal((r.result.text.match(/What you'd been told/g) || []).length, 1);
    assert.equal(e.spy.se.length, seCalls, 'no se_influence call in the reopen');
    assert.equal(e.gs.ded_l_hargreaves_influence, infl);
    assert.deepEqual(e.spy.calls.filter(c => /influence/.test(c)), []);
    assert.ok(e.spy.soon - soon <= 1, 'one genuine global at most');
    rememberShownText(e.id, r.result.text, r.result.tags);
    assert.equal(reopen(e).mode, 'unchanged');
});

test('R2 deferred knot-top charge: a reopen never charges; the next fresh visit charges once', async () => {
    // A silent charge at the top of the knot, behind a global that flips while the chat is closed. The rest is
    // not behind a sticky choice, so a stray real call during a reopen would show up in the spy.
    const e = await env(compile(`EXTERNAL charge(d)
VAR owed = false
VAR alarm = false
=== function charge(d) ===
~ return 0
=== hub ===
{ owed:
    ~ temp b = charge(-10)
}
Boss: Hello.
+ {alarm} [Alarm ask] -> hub
+ [Ask] -> hub
`));
    const charges = [];
    e.engine.bindExternalFunction('charge', d => { charges.push(d); return 0; });
    toChoices(e, 'hub');
    assert.deepEqual(charges, [], 'nothing owed on the first visit');
    e.gs.owed = true; e.gs.alarm = true; // while the chat was closed
    for (let i = 0; i < 3; i++) {
        const r = reopen(e);
        assert.ok(['refreshed', 'changed', 'unchanged'].includes(r.mode), r.mode);
    }
    assert.ok(texts(e).includes('Alarm ask'), 'the reopen showed the changed topics');
    assert.deepEqual(charges, [], 'reopening never charges (the dry run stubs the external)');
    pick(e, /^Ask$/); // a fresh visit: the knot top runs for real
    assert.deepEqual(charges, [-10], 'the deferred charge lands on the next fresh visit, once');
});

test('R1 press: a reopen never charges se_influence (the dry-run stub returns 0); the next press charges again', async () => {
    // A topic that charges through the return value: `~ temp band = se_influence(-20, "pressed")`. Inside a dry run every
    // effectful external is stubbed to 0, so a change seen only through that return value is not picked up and no charge
    // is made. The charge is not lost: it is made by the real call when the player takes the topic again (a fresh visit).
    const e = await env(compile(`EXTERNAL se_influence(delta, reason)
VAR presses = 0
VAR alarm = false
=== function se_influence(delta, reason) ===
~ return 0
=== hub ===
Barman: Back again.
-> topics
= topics
+ {alarm} [Alarm ask] -> hub.topics
+ [Come on] -> press
=== press ===
~ presses += 1
~ temp band = se_influence(-20, "pressed")
Barman: {band == 0: No.|No, and watch yourself.}
-> hub.topics
`));
    e.spy.se = [];
    e.engine.bindExternalFunction('se_influence', (...a) => { e.spy.se.push(a); return 0; });
    toChoices(e, 'hub');
    pick(e, /Come on/);
    assert.deepEqual(e.spy.se, [[-20, 'pressed']], 'the first press charged once, for real');
    assert.ok(texts(e).some(t => /Come on/.test(t)), 'back at the topics');
    const pressesBefore = e.story.variablesState.presses;
    for (let i = 0; i < 3; i++) {
        e.gs.alarm = i >= 1; // a global that changes the topics, so the helper has real work to do
        const r = reopen(e);
        assert.ok(['unchanged', 'refreshed', 'changed', 'kept'].includes(r.mode), r.mode);
        if (r.result) rememberShownText(e.id, r.result.text, r.result.tags);
    }
    assert.ok(texts(e).includes('Alarm ask'), 'the reopen showed the changed topics');
    assert.equal(e.spy.se.length, 1, 'reopening never calls se_influence, in the dry runs or after');
    assert.equal(e.story.variablesState.presses, pressesBefore, 'the press counter was not run again');
    // the next fresh visit: the player takes the topic again, and the real call charges once more
    pick(e, /Come on/);
    assert.deepEqual(e.spy.se, [[-20, 'pressed'], [-20, 'pressed']], 'the deferred charge lands on the next fresh visit, once');
});

// quayle_went_cold is reset at the top of her hub; quayle_bag_asked is saved with her own variables.
async function quayleAtTopics() {
    const e = await env(loadLodge('ded_l_quayle'), { locals: ['quayle_went_cold', 'quayle_bag_asked', 'quayle_push_owed'] });
    e.spy.se = [];
    e.engine.bindExternalFunction('se_influence', (...a) => { e.spy.se.push(a); return 0; });
    let r = toChoices(e, 'start');
    for (let i = 0; i < 6 && !e.story.currentChoices.some(c => /lecture/.test(c.text)); i++) {
        if (!r.choices.length) break;
        e.story.ChooseChoiceIndex(0);
        r = toChoices(e);
    }
    return e;
}

test('reopen keeps quayle_went_cold: the cold-gated topics stay shut over two reopens', async () => {
    const coldGated = [/lecture/, /Ask about/, /cuff pocket/];
    // control: the old path (re-run the knot top) clears went_cold and reopens the topics
    const control = await quayleAtTopics();
    assert.ok(coldGated.every(re => texts(control).some(t => re.test(t))), 'open before going cold');
    control.story.variablesState.quayle_went_cold = true;
    control.story.ChoosePathString('hub.topics'); toChoices(control);
    assert.equal(coldGated.some(re => texts(control).some(t => re.test(t))), false, 'shut before the reopen');
    oldReopen(control);
    assert.equal(control.story.variablesState.quayle_went_cold, false, 'the old path reset it');

    const e = await quayleAtTopics();
    const se0 = e.spy.se.length;
    e.story.variablesState.quayle_went_cold = true;
    e.story.variablesState.quayle_bag_asked = true;
    e.story.ChoosePathString('hub.topics'); toChoices(e);
    assert.equal(coldGated.some(re => texts(e).some(t => re.test(t))), false);
    for (let i = 0; i < 2; i++) {
        const r = reopen(e);
        assert.equal(r.mode, 'unchanged', `reopen ${i + 1}`);
        assert.equal(e.story.variablesState.quayle_went_cold, true, `still cold after reopen ${i + 1}`);
        assert.equal(e.story.variablesState.quayle_bag_asked, true, `her saved variable is kept after reopen ${i + 1}`);
        for (const re of coldGated) assert.equal(texts(e).some(t => re.test(t)), false, `${re} stays hidden after reopen ${i + 1}`);
    }
    assert.equal(e.spy.se.length, se0, 'no se_influence call in either reopen');
});

// ---- every eh_lodge resting point: a tunnel rest is kept, writes nothing ------------------------
test('eh_lodge: resting points inside a tunnel are kept and write nothing (count pinned)', async () => {
    let tunnelRests = 0;
    let restPoints = 0;
    for (const f of readdirSync(lodgeDir).filter(f => /^ded_l_.*\.json$/.test(f))) {
        const json = loadLodge(f.replace(/\.json$/, ''));
        const e = await env(json);
        const seen = new Set();
        const queue = [];
        const start = (() => { try { e.story.ChoosePathString('start'); } catch (err) { return null; } return true; })();
        if (!start) continue;
        queue.push(e.story.state.ToJson());
        let guard = 0;
        while (queue.length && guard++ < 120) {
            e.story.state.LoadJson(queue.shift());
            let steps = 0;
            try { while (e.story.canContinue && steps++ < 200) e.story.Continue(); } catch (err) { continue; }
            const cs = e.story.currentChoices;
            if (!cs.length) continue;
            const sig = cs.map(c => c.sourcePath + c.text).join('|');
            if (seen.has(sig)) continue;
            seen.add(sig);
            restPoints++;
            const depth = e.story.state.callStack.depth;
            const inTunnel = depth > 1 || cs.some(c => (c.threadAtGeneration?.callstack?.length ?? 1) > 1);
            const here = e.story.state.ToJson();
            if (inTunnel) {
                tunnelRests++;
                const r = refreshReopenedChoices({ npcId: e.id, story: e.story, engine: e.engine, savedJson: here, isGlobal: k => e.globals.has(k) });
                assert.equal(r.mode, 'kept', `${f} tunnel rest`);
                assert.equal(e.story.state.ToJson(), here);
            }
            for (let i = 0; i < cs.length; i++) {
                e.story.state.LoadJson(here);
                e.story.ChooseChoiceIndex(i);
                queue.push(e.story.state.ToJson());
            }
        }
    }
    assert.ok(restPoints > 20, `walked ${restPoints} resting points`);
    // One known rest: Gwen's hatch-card mail yes / not-now pair (ded_l_steward gwen_mail_ask), a tunnel shared by her first
    // ask and the come-back. The loop above proves a reopen there is 'kept' and writes nothing, so no line replays.
    assert.equal(tunnelRests, 1, 'a new ded_l_* tunnel rest shows up here');
});

// BE0's m01 report: a re-tap about 1 s after a goodbye (`line / #exit_conversation / -> DONE`) opened on
// "(End of conversation - press Space or ESC to exit)". The deterministic half: at every point in the exit the saved
// story must restart and greet, and the closed-by-exit mark must keep the refresh helper out of it.
test('quick re-tap after #exit_conversation / DONE: restarts and greets at each save point', async () => {
    const json = compile(`VAR settled = false
-> start
=== start ===
Is it safe to talk?
+ [Chat] -> hub
=== hub ===
Back again.
+ [Bye] -> bye
=== bye ===
Good luck.
# exit_conversation
-> DONE
`);
    const { restoredStoryShouldRestart, resumedStoryHadOnlyTheEnd, resumedStoryEndedEmpty, closedByExit: closed } = R;
    const walk = async () => {
        const e = await env(json, { id: `maya${n++}` });
        e.story.ChoosePathString('start');
        toChoices(e); pick(e, /Chat/);
        e.story.ChooseChoiceIndex(e.story.currentChoices.findIndex(c => /Bye/.test(c.text)));
        const line = e.engine.continue(); // "Good luck."; the tag line and DONE are still ahead
        assert.ok(/Good luck/.test(line.text) && line.canContinue, JSON.stringify(line));
        return { e, saved: e.story.state.ToJson() };
    };
    // Save point A: right after the tagged line (the saved story still has the divert to DONE).
    {
        const { e, saved } = await walk();
        markClosedByExit(e.id);
        assert.equal(closed(e.id), true, 'a goodbye is a closed visit, never a refreshed reopen');
        const again = await env(json, { id: e.id });
        again.story.state.LoadJson(saved);
        assert.equal(restoredStoryShouldRestart({ stateRestored: true, seededFromSave: false, restartOnRetalk: undefined, story: again.story }), false);
        const r0 = again.engine.continue(); // the tag line and DONE: no text, no choices
        // the conversation wrapper's hasEnded: nothing left to continue and no choices
        const first = { ...r0, hasEnded: !again.story.canContinue && !(again.story.currentChoices.length > 0) };
        assert.equal(first.hasEnded, true);
        assert.equal((r0.text || '').trim(), '');
        assert.equal(resumedStoryEndedEmpty({ isReopen: true, result: first }), true);
        assert.equal(resumedStoryHadOnlyTheEnd({ isReopen: true, result: first, restartOnRetalk: undefined }), true, 'restart and greet');
        assert.equal(resumedStoryHadOnlyTheEnd({ isReopen: true, result: first, restartOnRetalk: false }), false, 'one-shot scenes still opt out');
    }
    // Save point B: after the story ran into DONE (hasEnded; NCS keeps variables only).
    {
        const { e } = await walk();
        while (e.story.canContinue) e.story.Continue();
        assert.equal(e.story.currentChoices.length, 0);
        const again = await env(json, { id: e.id });
        assert.equal(restoredStoryShouldRestart({ stateRestored: 'variables-only', seededFromSave: false, restartOnRetalk: undefined, story: again.story }), true);
    }
    // Save point C: the save has not landed yet, so the restore is the hub from before the goodbye.
    // That is a closed-by-exit reopen: the helper must not run (no capture), the hub is simply resumed.
    {
        const e = await env(json, { id: `maya${n++}` });
        e.story.ChoosePathString('start');
        toChoices(e); pick(e, /Chat/);
        markClosedByExit(e.id);
        assert.equal(closed(e.id), true);
    }
});

// Case 9: the once-guards (m04 Vance reveal, m03 Terry ask_shift). The inline copies keep the pre-guard
// shape as a positive control: the old path farms +30 / +5 per reopen, the helper never writes.
const REVEAL = guarded => `VAR vance_trust_level = 0
VAR vance_reveal_counted = false
-> vance_early_reveal
=== vance_early_reveal ===
${guarded ? `{ not vance_reveal_counted:
    ~ vance_reveal_counted = true
    ~ vance_trust_level += 30
    # influence_increased
}` : `~ vance_trust_level += 30
# influence_increased`}
Vance: You drop the cover.
+ [Deadly serious.] -> next
+ [Optigrid.] -> next
=== next ===
Vance: Right.
-> DONE
`;
test('9. pre-guard reveal: the old path farms +30 per reopen, the helper writes nothing; the guard stops the old path too', async () => {
    const pre = await env(compile(REVEAL(false)), { locals: ['vance_reveal_counted'] });
    toChoices(pre);
    const control = await env(compile(REVEAL(false)), { locals: ['vance_reveal_counted'] });
    toChoices(control);
    for (let i = 0; i < 3; i++) { assert.equal(reopen(pre).mode, 'unchanged'); oldReopen(control); }
    assert.equal(pre.story.variablesState.vance_trust_level, 30, 'helper: counted once');
    assert.equal(control.story.variablesState.vance_trust_level, 120, 'old path: +30 per reopen');
    const g = await env(compile(REVEAL(true)), { locals: ['vance_reveal_counted'] });
    toChoices(g);
    for (let i = 0; i < 3; i++) oldReopen(g);
    assert.equal(g.story.variablesState.vance_trust_level, 30, 'guarded ink: old path also counts once');
});
test('9. shipped m04 Vance reveal and m03 Terry ask_shift / ask_building count once, however often they are reopened', async () => {
    const load = p => JSON.parse(readFileSync(join(root, p), 'utf8').replace(/^﻿/, ''));
    const vance = await env(load('scenarios/m04_critical_failure/ink/m04_npc_robert_vance.json'), { locals: ['vance_reveal_counted'] });
    vance.story.ChoosePathString('vance_early_reveal');
    toChoices(vance);
    assert.ok(vance.story.currentChoices.length > 0, 'the reveal rests on choices');
    const t0 = vance.story.variablesState.vance_trust_level;
    for (let i = 0; i < 3; i++) oldReopen(vance);
    assert.equal(vance.story.variablesState.vance_trust_level, t0, 'old path no longer farms trust');
    const terry = await env(load('scenarios/m03_ghost_in_the_machine/ink/m03_npc_terry_mott.json'));
    for (const knot of ['ask_shift', 'ask_building']) {
        terry.story.ChoosePathString(knot);
        toChoices(terry);
        const g0 = terry.story.variablesState.guard_influence;
        for (let i = 0; i < 3; i++) oldReopen(terry);
        assert.equal(terry.story.variablesState.guard_influence, g0, `${knot}: old path no longer farms influence`);
    }
});
