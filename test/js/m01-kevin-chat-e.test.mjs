// m01 lift 2 slice E, Kevin's person chat on the compiled ink with the game's own reopen path
// (person-chat-reopen.js, refreshReopenedChoices). E6: the wipe greeting is said exactly once,
// including after a close with X, which does not replay the hub. E19: a quiz closed halfway is
// neither skipped nor counted, and carries no old score. E20b: no empty choice list once Derek
// is dealt with. Run with: node test/js/m01-kevin-chat-e.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const dir = mkdtempSync(join(tmpdir(), 'm01-kevin-chat-e-'));
writeFileSync(join(dir, 'reopen.mjs'), readFileSync(join(root, 'public/break_escape/js/minigames/person-chat/person-chat-reopen.js'), 'utf8'));
writeFileSync(join(dir, 'ink-engine.mjs'), readFileSync(join(root, 'public/break_escape/js/systems/ink/ink-engine.js'), 'utf8'));
globalThis.inkjs = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const R = await import(pathToFileURL(join(dir, 'reopen.mjs')).href);
const { default: InkEngine } = await import(pathToFileURL(join(dir, 'ink-engine.mjs')).href);

const load = (name) => JSON.parse(readFileSync(join(root, `scenarios/m01_first_contact/ink/${name}.json`), 'utf8').replace(/^﻿/, ''));
const KEVIN = load('m01_npc_kevin');
const GREETING = /Months of logs, gone\./;
const POINTER = /My paper log on the desk is the only copy left\./;
const HELLO = /Found anything interesting yet/;
const QUIZ = /preliminary security audit update/;
const ALL = ['framing_evidence_seen', 'contingency_file_read', 'derek_confronted', 'kevin_choice', 'kevin_advice',
    'kevin_evidence_shown', 'kevin_protected', 'kevin_accused', 'kevin_gear_all', 'm01_kevin_warned_after_derek',
    'm01_door_log_wiped', 'doc_it_incident_log', 'm01_kevin_wipe_said', 'm01_kevin_wipe_greeted',
    'm01_kevin_chat_closed', 'm01_audit_offered', 'security_audit_completed', 'audit_correct_answers', 'audit_wrong_answers'];

let n = 0;
// gs stands for gameState.globalVariables; it outlives a story, as it does a reload.
async function chat(gs = {}) {
    const id = `kevin${n++}`;
    const engine = new InkEngine(id);
    await engine.loadStory(KEVIN);
    const story = engine.story;
    const declared = ALL.filter((k) => story.variablesState.GlobalVariableExistsWithName(k));
    for (const k of declared) if (!(k in gs)) gs[k] = story.variablesState[k];
    story.variablesState.variableChangedEvent = (name, val) => { if (declared.includes(name)) gs[name] = val?.valueObject ?? val; };
    R.forgetShownText(id);
    const c = { id, engine, story, gs, said: [] };
    c.sync = () => { for (const k of declared) story.variablesState[k] = gs[k]; };
    c.tags = (tags) => {
        for (const t of tags || []) {
            const m = /^set_variable:(\w+)=(.*)$/.exec(t);
            if (m) gs[m[1]] = m[2] === 'true' ? true : m[2] === 'false' ? false : m[2];
        }
    };
    c.run = () => {
        let r;
        do {
            r = engine.continue();
            c.tags(r.tags);
            if (r.text && r.text.trim()) { c.said.push(r.text.trim()); R.rememberShownText(id, r.text, r.tags); }
        } while (!r.choices.length && r.canContinue);
    };
    c.from = (knot) => { c.sync(); story.ChoosePathString(knot); c.run(); return c; };
    c.choices = () => story.currentChoices.map((x) => x.text);
    c.pick = (re) => {
        const i = c.choices().findIndex((t) => re.test(t));
        assert.ok(i >= 0, `choice ${re} offered, got ${JSON.stringify(c.choices())}`);
        story.ChooseChoiceIndex(i);
        R.rememberPlayerChoice(id);
        c.run();
        return c;
    };
    // Close with X at the choices and open again, as person-chat-minigame does.
    c.reopen = () => {
        const savedJson = story.state.ToJson();
        c.sync();
        const out = R.refreshReopenedChoices({ npcId: id, story, engine, savedJson, isGlobal: (k) => declared.includes(k) });
        c.tags(out.result?.tags);
        if (out.result?.text) c.said.push(out.result.text);
        return out;
    };
    c.heard = () => { const t = c.said.join('\n'); c.said = []; return t; };
    return c;
}
const count = (text, re) => (text.match(new RegExp(re.source, 'g')) || []).length;
const firstTalk = async (gs) => {
    const c = (await chat(gs)).from('start');
    c.pick(/Happy to help/).pick(/here to investigate/).pick(/take all of it/);
    return c;
};

for (const [name, globals, pointer] of [
    ['nothing heard', {}, 1],
    ['paper log read', { doc_it_incident_log: true }, 0],
    ['bark heard', { m01_kevin_wipe_said: true }, 0],
]) {
    test(`E6: X-close, wipe, reopen (${name}): the greeting once, and not again`, async () => {
        const c = await firstTalk();
        c.heard();
        Object.assign(c.gs, globals, { m01_door_log_wiped: true, m01_kevin_chat_closed: true });
        c.reopen();
        const first = c.heard();
        assert.equal(count(first, GREETING), 1, first);
        assert.equal(count(first, POINTER), pointer, first);
        assert.equal(c.gs.m01_kevin_wipe_greeted, true);
        c.reopen();
        c.pick(/password security/);
        c.reopen();
        assert.doesNotMatch(c.heard(), GREETING);
    });
}

test('E6: goodbye, wipe, talk again: no "what\'s up", the greeting once; after a reload, the old greeting', async () => {
    const c = await firstTalk();
    c.pick(/keep investigating/);
    c.heard();
    c.gs.m01_door_log_wiped = true;
    c.from('start');
    const text = c.heard();
    assert.equal(count(text, GREETING), 1, text);
    assert.doesNotMatch(text, HELLO);
    const later = (await chat(c.gs)).from('hub');
    assert.doesNotMatch(later.heard(), GREETING);
});

test('E6: wiped before the first meeting: introduction first, then the greeting once', async () => {
    const c = (await chat({ m01_door_log_wiped: true })).from('start');
    assert.doesNotMatch(c.heard(), GREETING, 'the first choices come before it');
    c.pick(/Happy to help/).pick(/here to investigate/);
    assert.doesNotMatch(c.heard(), GREETING);
    c.pick(/take all of it/);
    const text = c.heard();
    assert.equal(count(text, GREETING), 1, text);
    assert.equal(count(text, POINTER), 1, text);
    assert.ok(text.indexOf('Here you go') < text.search(GREETING), 'the gear comes first');
    c.reopen();
    assert.doesNotMatch(c.heard(), GREETING);
});

const RIGHT = [/old mechanical locks/, /credentials being used/, /predictable patterns/, /manager investigating/, /encrypted comms/];
const WRONG = [/controls are adequate/, /office-hours access/, /complexity rules/, /seem trustworthy/, /handling looks standard/];

test('E15 + E19: no quiz in the first chat; closed halfway it is neither skipped nor counted, and finishes with its own score', async () => {
    const c = await firstTalk();
    assert.ok(!c.choices().some((t) => QUIZ.test(t)), 'not in the first chat');
    c.gs.m01_kevin_chat_closed = true;   // the scenario's conversation_closed row
    c.reopen();
    c.pick(QUIZ).pick(RIGHT[0]).pick(WRONG[1]);
    const before = c.choices();
    c.reopen();
    assert.deepEqual(c.choices(), before, 'reopens on question three');
    assert.equal(c.gs.security_audit_completed, false);
    assert.deepEqual([c.gs.audit_correct_answers, c.gs.audit_wrong_answers], [1, 1]);
    c.pick(RIGHT[2]).pick(RIGHT[3]).pick(RIGHT[4]);
    assert.equal(c.gs.security_audit_completed, true);
    assert.deepEqual([c.gs.audit_correct_answers, c.gs.audit_wrong_answers], [4, 1]);
    assert.ok(!c.choices().some((t) => QUIZ.test(t)), 'offered once');
});

test('E19: reload halfway: the quiz is offered again and the old score does not carry over', async () => {
    const c = await firstTalk();
    c.gs.m01_kevin_chat_closed = true;
    c.reopen();
    c.pick(QUIZ).pick(WRONG[0]).pick(WRONG[1]);
    assert.equal(c.gs.audit_wrong_answers, 2);
    const again = await chat(c.gs);   // a new story: synced globals survive, ink locals come back from the save
    for (const k of ['met_kevin', 'given_lockpick', 'given_keycard']) again.story.variablesState[k] = true;
    again.from('hub');
    assert.equal(again.gs.security_audit_completed, false);
    again.gs.audit_correct_answers = 3;              // any stale score
    again.pick(QUIZ);
    assert.deepEqual([again.gs.audit_correct_answers, again.gs.audit_wrong_answers], [0, 0]);
    for (const a of RIGHT) again.pick(a);
    assert.deepEqual([again.gs.audit_correct_answers, again.gs.audit_wrong_answers], [5, 0]);
    assert.equal(again.gs.security_audit_completed, true);
});

test('E20b: with Derek dealt with, every warning list has choices, and each warning marks it late', async () => {
    const globals = () => ({ derek_confronted: true, contingency_file_read: true });
    const direct = (await chat(globals())).from('hub').pick(/You weren't/).pick(/need to tell you something/);
    assert.deepEqual(direct.choices().length, 2);
    assert.match(direct.choices()[0], /Derek set you up/);
    direct.pick(/set you up/);
    assert.equal(direct.choices().length, 2, JSON.stringify(direct.choices()));
    for (const re of [/Stay put/, /Document everything/]) {
        const c = (await chat(globals())).from('hub').pick(/You weren't/).pick(/need to tell you something/).pick(/set you up/).pick(re);
        assert.equal(c.gs.m01_kevin_warned_after_derek, true);
        assert.ok(c.choices().length > 0);
    }
    for (const file of [true, false]) {
        const c = (await chat({ derek_confronted: true, contingency_file_read: file, framing_evidence_seen: true }))
            .from('hub').pick(/You weren't/).pick(/implicates you/);
        assert.ok(c.choices().length >= 3, JSON.stringify(c.choices()));
        if (file) {
            c.pick(/We have his contingency files/);
            assert.equal(c.choices().length, 2);
            c.pick(/Stay put/);
            assert.equal(c.gs.m01_kevin_warned_after_derek, true);
        }
    }
});

const DEBRIEF = load('m01_closing_debrief');
function debrief(vars, pickRe) {
    const s = new globalThis.inkjs.Story(DEBRIEF);
    for (const [k, v] of Object.entries(vars)) s.variablesState[k] = v;
    s.ChoosePathString('kevin_warned');
    let text = s.ContinueMaximally();
    const i = s.currentChoices.findIndex((c) => pickRe.test(c.text));
    assert.ok(i >= 0, JSON.stringify(s.currentChoices.map((c) => c.text)));
    s.ChooseChoiceIndex(i);
    return text + s.ContinueMaximally();
}

test('E20b: the debrief reads right for every kevin_advice, warned before or after Derek', () => {
    const reply = {
        'calm false': /He did\. He kept his head down/,
        'calm true': /He did\. He stayed put/,
    };
    for (const advice of ['', 'calm', 'document']) {
        for (const late of [false, true]) {
            const text = debrief({ kevin_choice: 'warn', kevin_advice: advice, m01_kevin_warned_after_derek: late }, /deserved to know/);
            assert.match(text, late ? /before our team got to the logs/ : /That was risky/);
            assert.doesNotMatch(text, late ? /That was risky/ : /before our team got to the logs/);
            const want = reply[`${advice} ${late}`];
            if (want) assert.match(text, want);
            if (late) assert.doesNotMatch(text, /kept his head down/, `${advice}: ${text}`);
        }
    }
});

// The debrief's "you didn't give Kevin an assessment" remark needs the quiz to have been offered.
const MISSED = /you didn't provide Kevin with a security assessment/;
function auditReview(vars) {
    const s = new globalThis.inkjs.Story(DEBRIEF);
    for (const [k, v] of Object.entries(vars)) s.variablesState[k] = v;
    s.ChoosePathString('security_audit_review');
    return s.ContinueMaximally();
}
const review = (gs, extra = {}) => auditReview({ m01_audit_offered: gs.m01_audit_offered,
    security_audit_completed: gs.security_audit_completed, ...extra });

test('audit remark: never offered (the first chat only), no remark', async () => {
    const c = await firstTalk();
    assert.equal(c.gs.m01_audit_offered, false);
    assert.doesNotMatch(review(c.gs), MISSED);
    assert.match(review(c.gs), /about Derek Lawson/);
});

test('audit remark: offered and not taken, or started and abandoned, plays; Kevin knocked out drops it', async () => {
    const c = await firstTalk();
    c.gs.m01_kevin_chat_closed = true;
    c.reopen();
    assert.ok(c.choices().some((t) => QUIZ.test(t)));
    assert.equal(c.gs.m01_audit_offered, true);
    assert.match(review(c.gs), MISSED);
    c.pick(QUIZ).pick(WRONG[0]);
    assert.equal(c.gs.security_audit_completed, false);
    assert.match(review(c.gs), MISSED);
    const ko = review(c.gs, { kevin_ko: true });
    assert.doesNotMatch(ko, MISSED);
    assert.match(ko, /about Derek Lawson/);
});

test('audit remark: completed gets the feedback, not the remark', async () => {
    const c = await firstTalk();
    c.gs.m01_kevin_chat_closed = true;
    c.reopen();
    c.pick(QUIZ);
    for (const a of RIGHT) c.pick(a);
    const text = review(c.gs, { audit_correct_answers: 5 });
    assert.match(text, /you gave Kevin a security assessment/);
    assert.doesNotMatch(text, MISSED);
});
