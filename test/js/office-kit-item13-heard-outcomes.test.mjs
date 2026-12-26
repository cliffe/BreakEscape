// Item 13, hash 2: what the shipped shells do with a learner who heard a colleague's preamble but never saw the question.
// Drives the rendered shells' own mappings, timers and debrief cards (and the real ink for the idle-lapse routes) with
// the mapping sim, so every claim is about the generated output, not the generator.
// Covers: preamble X-close and closed_unseen (ca06, ca14, ca09); the capped-done race in both orders (ca10); closing
// barks for ca01, ca04, ca20; the done clone for every flagged piece; the ca05 `_t_away` guard; the lapse routes that
// replaced four timer-race ink routes (ca02, ca06, ca09, ca15); the banned phrases on silent/leave cards.
// Run with: node test/js/office-kit-item13-heard-outcomes.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import { renderScenario, npcsOf, holds, makeSim } from './helpers/mapping-sim.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const scenarios = join(root, 'scenarios');
const require = createRequire(import.meta.url);
let Story = null;
try { ({ Story } = require(join(root, 'public/break_escape/assets/vendor/ink.js'))); } catch (e) { /* skipped below */ }
const skipInk = Story ? false : 'ink runtime not found';
const inkJson = (f) => readFileSync(join(scenarios, '_office_kit/ink', f), 'utf8').replace(/^﻿/, '');

const rendered = {};
function shellOf(dir) {
    if (!rendered[dir]) rendered[dir] = renderScenario(dir);
    return rendered[dir];
}
const mappingsOf = (scenario) => npcsOf(scenario).flatMap((n) => (n.eventMappings || []).map((m, i) => ({ id: `${n.id}#${i}`, npc: n.id, m })));
const timersOf = (scenario) => {
    const out = [];
    const walk = (o) => { if (Array.isArray(o)) o.forEach(walk); else if (o && typeof o === 'object') { if (typeof o.id === 'string' && o.startOnGlobal) out.push(o); Object.values(o).forEach(walk); } };
    walk(scenario);
    return out;
};
// A timer that comes due: its condition is read against the globals at that moment, then it writes.
async function due(sim, timer) {
    if (!holds(timer.condition, { data: {}, globals: sim.globals })) return false;
    for (const [k, v] of Object.entries(timer.setGlobal || {})) await sim.set(k, v);
    return true;
}
// Count writes of one global that change its value.
function watch(sim, key) {
    const writes = [];
    const orig = sim.set.bind(sim);
    sim.set = async (k, v) => { if (k === key && sim.globals[k] !== v) writes.push(v); return orig(k, v); };
    return writes;
}
const base = (ep, extra = {}) => ({ [`kit_${ep}_out`]: true, [`kit_${ep}_there`]: true, [`kit_${ep}_asked`]: true, kit_key_caught: false, ...extra });

// ---- debrief cards: banned phrases, the ca10 split, no card for an empty choice -------------------------------------
const PINNED = [/^ca_pre_/, /^ca_post_/, /^ca_annual_/, /^room_aw_/, /^hr_form_[ab]$/];
const shellDirs = readdirSync(scenarios).filter((n) => /^ca\d/.test(n) && !PINNED.some((r) => r.test(n)) && existsSync(join(scenarios, n, 'scenario.json.erb')));
const parse = (n) => {
    const text = readFileSync(join(scenarios, n, 'scenario.json.erb'), 'utf8');
    try { return JSON.parse(text); } catch (e) { return JSON.parse(text.replace(/<%[\s\S]*?%>/g, '0')); }
};
const cardsOf = (scenario) => {
    const out = [];
    const walk = (o) => { if (Array.isArray(o)) o.forEach(walk); else if (o && typeof o === 'object') { if (typeof o.heading === 'string' && typeof o.text === 'string' && typeof o.condition === 'string') out.push(o); Object.values(o).forEach(walk); } };
    walk(scenario);
    return out;
};
const BANNED = [/you were asked/i, /you saw/i, /you chose/i, /you said nothing/i, /asked, got no answer/i];

test('no silent or leave debrief card claims a question was seen or a choice made (every shell, defend twins included)', () => {
    let seen = 0;
    for (const dir of shellDirs) {
        for (const c of cardsOf(parse(dir))) {
            if (!/_choice === '(silent|leave)'/.test(c.condition)) continue;
            seen += 1;
            for (const re of BANNED) assert.ok(!re.test(c.text), `${dir}: card "${c.heading}" matches ${re}`);
        }
    }
    assert.ok(seen >= 10, `only ${seen} silent/leave cards found`);
});

test('ca10: paste and silent are two cards; the silent one opens with "Darren got no answer"', () => {
    const cards = cardsOf(parse('ca10_downloads_and_fake_checks')).filter((c) => /kit_ca10_check_choice === '(paste|silent)'/.test(c.condition));
    assert.equal(cards.length, 2);
    const paste = cards.find((c) => /=== 'paste'/.test(c.condition));
    const silent = cards.find((c) => /=== 'silent'/.test(c.condition));
    assert.ok(paste && silent);
    assert.ok(!paste.condition.includes('silent') && !silent.condition.includes('paste'), 'each card has its own value');
    assert.ok(silent.text.startsWith('Darren got no answer and pasted the line'));
    assert.ok(paste.text.startsWith('You told Darren to go on. Darren pasted the line'));
    assert.equal(paste.text.replace(/^You told Darren to go on\. Darren pasted/, ''), silent.text.replace(/^Darren got no answer and pasted/, ''), 'the consequence text is the same');
});

test('ca16 silent cards (shell and defend twin) say Niamh heard nothing and give advice that is not a chosen silence', () => {
    for (const dir of ['ca16_insider_risk', 'ca16_insider_risk_defend']) {
        const cards = cardsOf(parse(dir)).filter((c) => /kit_ca16_signin_choice === 'silent'/.test(c.condition));
        assert.equal(cards.length, 2, dir);
        for (const c of cards) {
            assert.match(c.text, /Niamh .*heard nothing back from you/);
            assert.ok(!/Saying (it|no) out loud helps/.test(c.text), `${dir}: the old advice sentence is gone`);
        }
    }
});

test('an empty choice shows no colleague card: no card that tests a kit choice for a value is true when every choice is empty', () => {
    for (const dir of shellDirs) {
        const g = new Proxy({}, { get: (t, k) => (typeof k === 'string' && k.endsWith('_choice') ? '' : undefined) });
        for (const c of cardsOf(parse(dir))) {
            if (!/_choice === '[^']+'/.test(c.condition)) continue;
            if (/_choice === ''/.test(c.condition) || /!==/.test(c.condition)) continue;
            assert.equal(new Function('globalVars', `return (${c.condition})`)(g), false, `${dir}: "${c.heading}" shows for an empty choice`);
        }
    }
});

// ---- preamble X and closed_unseen: ca06, ca14, ca09 -------------------------------------------------------------------
const GATED = [
    // [shell, ep, colleague, choice, heard, seen, closed_unseen, unseen timer, tail timers]
    ['ca14_social_media', 'ca14', 'kit_lorna_easton', 'kit_ca14_photo_choice', 'kit_ca14_photo_heard', 'kit_ca14_seen', 'kit_ca14_closed_unseen', 'kit_ca14_t_unseen', ['kit_ca14_t_tail']],
    ['ca09_passwords', 'ca09', 'kit_chidi_okeke', 'kit_ca09_note_choice', 'kit_ca09_note_heard', 'kit_ca09_note_seen', 'kit_ca09_closed_unseen', 'kit_ca09_t_unseen', ['kit_ca09_t_tail', 'kit_ca09_t_tail_slip']],
];
for (const [shell, ep, npc, choice, heard, seen, unseen, unseenTimer, tails] of GATED) {
    const { scenario, error } = shellOf(shell);
    const skip = error ? 'render failed' : false;
    test(`${ep}: an X in the preamble sets no closed_unseen and creates no task; the lapse ends silent through the tail`, { skip }, async () => {
        const sim = await makeSim(scenario);
        Object.assign(sim.globals, base(ep), { [choice]: '', [heard]: true });
        const openBefore = sim.open().join();
        await sim.fire(`conversation_closed:${npc}`, {});
        assert.notEqual(sim.globals[unseen], true, 'closed_unseen stays unset');
        assert.notEqual(sim.globals[`${choice.replace(/_choice$/, '_talked')}`], true, 'talked is not set by a preamble X');
        assert.equal(sim.globals[choice], '');
        assert.equal(sim.open().join(), openBefore, 'no task appears');
        const timers = timersOf(scenario);
        assert.equal(holds(timers.find((t) => t.id === unseenTimer).condition, { data: {}, globals: sim.globals }), false, 'the unseen timer does not lapse a preamble X');
        let wrote = false;
        for (const id of tails) wrote = (await due(sim, timers.find((t) => t.id === id))) || wrote;
        assert.equal(wrote, true, 'one tail lapses');
        assert.equal(sim.globals[choice], 'silent');
    });
    test(`${ep}: an X on the open question before the thing was looked at still sets closed_unseen, and its timer lapses silent`, { skip }, async () => {
        const sim = await makeSim(scenario);
        Object.assign(sim.globals, base(ep), { [choice]: 'asked', [heard]: true, [seen]: false });
        await sim.fire(`conversation_closed:${npc}`, {});
        assert.equal(sim.globals[unseen], true);
        sim.globals[choice] = 'asked';   // the X-close mapping empties the choice; the engine reopens at the question
        assert.equal(await due(sim, timersOf(scenario).find((t) => t.id === unseenTimer)), true);
        assert.equal(sim.globals[choice], 'silent');
    });
    test(`${ep}: done after a preamble X writes silent once`, { skip }, async () => {
        const sim = await makeSim(scenario);
        Object.assign(sim.globals, base(ep), { [choice]: '', [heard]: true });
        await sim.fire(`conversation_closed:${npc}`, {});
        const writes = watch(sim, choice);
        await sim.set(`kit_${ep}_done`, true);
        assert.deepEqual(writes, ['silent']);
    });
}

{
    const { scenario, error } = shellOf('ca06_texts_and_qr');
    const skip = error ? 'render failed' : false;
    const choice = 'kit_ca06_notice_choice';
    const ctx = () => ({ kit_ca06_out: true, kit_ca06_there: true, kit_key_caught: false });
    test('ca06: a preamble X leaves the choice empty and the done mapping writes silent', { skip }, async () => {
        const sim = await makeSim(scenario);
        Object.assign(sim.globals, ctx(), { kit_ca06_asked: true, [choice]: '', kit_ca06_notice_heard: true });
        await sim.fire('conversation_closed:kit_zainab_hussain', {});
        assert.equal(sim.globals[choice], '');
        assert.notEqual(sim.globals.kit_ca06_notice_talked, true);
        await sim.set('kit_ca06_done', true);
        assert.equal(sim.globals[choice], 'silent');
    });
    test('ca06: a reload before the question (heard, empty, asked armed) then done gives silent', { skip }, async () => {
        const sim = await makeSim(scenario);
        Object.assign(sim.globals, ctx(), { kit_ca06_asked: true, [choice]: '', kit_ca06_notice_heard: true });
        await sim.fire('game_loaded', {});
        assert.equal(sim.globals[choice], '');
        await sim.set('kit_ca06_done', true);
        assert.equal(sim.globals[choice], 'silent');
    });
    test('ca06: the ask never armed gives an empty choice at done, and the tail does not start before asked', { skip }, async () => {
        const sim = await makeSim(scenario);
        Object.assign(sim.globals, ctx(), { [choice]: '' });
        await sim.set('kit_ca06_done', true);
        assert.equal(sim.globals[choice], '');
        const tail = timersOf(scenario).find((t) => t.id === 'kit_ca06_t_tail');
        assert.equal(tail.startOnGlobal, choice);
        assert.equal(holds(tail.condition, { data: {}, globals: sim.globals }), false, 'the tail needs asked');
    });
}

// ---- the done clone, every flagged piece ----------------------------------------------------------------------------
const CLONE_SHELLS = ['ca01_invoice_fraud', 'ca02_cv_lures', 'ca04_exec_whaling', 'ca05_signin_pages', 'ca09_passwords', 'ca10_downloads_and_fake_checks',
    'ca14_social_media', 'ca15_shadow_it', 'ca16_insider_risk', 'ca16_insider_risk_defend', 'ca18_credential_attacks_at_scale', 'ca20_remote_and_mobile_working'];
const HAND_WRITTEN = ['ca03_helpdesk_reset', 'ca13_ai_assistant'];
function cloneOf(scenario) {
    return mappingsOf(scenario).filter(({ m }) => /^global_variable_changed:kit_ca\d+_done$/.test(m.eventPattern || '') && m.setGlobal && /_choice === ''/.test(m.condition || '') && /_heard === true/.test(m.condition));
}
for (const shell of [...CLONE_SHELLS, ...HAND_WRITTEN]) {
    const { scenario, error } = shellOf(shell);
    const skip = error ? 'render failed' : false;
    test(`${shell}: exactly one done mapping covers an empty choice for a learner who heard the preamble, and it is the last of its list`, { skip }, async () => {
        const found = cloneOf(scenario);
        assert.equal(found.length, 1, found.map((f) => f.id).join());
        const { m, npc } = found[0];
        const list = npcsOf(scenario).find((n) => n.id === npc).eventMappings;
        // ca16 (clockAfterClose) appends its own mappings after the clone
        const later = shell.startsWith('ca16_') ? list.filter((x) => x.setGlobal && (x.eventPattern === 'game_loaded' && !x.bark && ('kit_ca16_signin_talked' in x.setGlobal || 'kit_ca16_done' in x.setGlobal)
            || /^conversation_closed:/.test(x.eventPattern) && Object.keys(x.setGlobal).join() === 'kit_ca16_signin_talked')
            || x.bark && /value === 'silent'/.test(x.condition || '')) : [];   // and Niamh's give-up bark (lastKeys) after those
        if (!HAND_WRITTEN.includes(shell)) assert.equal(list[list.length - 1 - later.length], m, 'appended last, so no landed index moves');
        const ep = m.eventPattern.match(/kit_(ca\d+)_done/)[1];
        const choice = Object.keys(m.setGlobal)[0];
        const heard = choice.replace(/_choice$/, '_heard');
        assert.ok(m.condition.includes(`${heard} === true`));
        assert.ok(!/_talked/.test(m.condition), 'the heard term replaced talked');
        const want = ep === 'ca15' ? 'leave' : 'silent';
        // heard true: no-answer value, written once, and nothing writes after
        const sim = await makeSim(scenario);
        Object.assign(sim.globals, base(ep), { [choice]: '', [heard]: true });
        const writes = watch(sim, choice);
        await sim.set(`kit_${ep}_done`, true);
        assert.deepEqual(writes, [want]);
        for (const t of timersOf(scenario)) await due(sim, t);   // drain every timer after done
        assert.deepEqual(writes, [want], 'no timer writes the choice after done');
        // heard false: the choice stays empty (unreached)
        const sim2 = await makeSim(scenario);
        Object.assign(sim2.globals, base(ep), { [choice]: '', [heard]: false });
        await sim2.set(`kit_${ep}_done`, true);
        assert.equal(sim2.globals[choice], '');
    });
}

// ---- ca10 capped-done race, both orders ---------------------------------------------------------------------------------
{
    const { scenario, error } = shellOf('ca10_downloads_and_fake_checks');
    const skip = error ? 'render failed' : false;
    const choice = 'kit_ca10_check_choice';
    const reloaded = () => ({ ...base('ca10'), [choice]: '', kit_ca10_check_heard: true, kit_ca10_check_talked: false });
    const cardsShown = (g) => cardsOf(scenario).filter((c) => /kit_ca10_check_choice/.test(c.condition) && new Function('globalVars', `return (${c.condition})`)(g));
    for (const order of ['done first', 'tail first']) {
        test(`ca10 after a reload, _t_done and _t_tail_slip fall due together (${order}): silent once, nothing changes after done`, { skip }, async () => {
            const sim = await makeSim(scenario);
            Object.assign(sim.globals, reloaded());
            const timers = timersOf(scenario);
            const tDone = timers.find((t) => t.id === 'kit_ca10_t_done');
            const tTail = timers.find((t) => t.id === 'kit_ca10_t_tail_slip');
            assert.deepEqual([tDone.delayMs, tDone.idleForMs, tDone.idleMaxWaitMs, tTail.delayMs, tTail.idleForMs], [85000, 75000, 75000, 75000, 75000]);
            const writes = watch(sim, choice);
            if (order === 'done first') { await due(sim, tDone); await due(sim, tTail); } else { await due(sim, tTail); await due(sim, tDone); }
            assert.deepEqual(writes, ['silent'], 'written once');
            assert.equal(sim.globals[choice], 'silent');
            assert.equal(sim.globals.kit_ca10_done, true);
            // after the debrief: the late timers and a second done change nothing
            for (const t of timers) await due(sim, t);
            await sim.set('kit_ca10_done', false); await sim.set('kit_ca10_done', true);
            assert.deepEqual(writes, ['silent']);
            assert.equal(sim.globals[choice], 'silent', 'the final value after the debrief');
            const shown = cardsShown(sim.globals);
            assert.equal(shown.length, 1);
            assert.ok(shown[0].text.startsWith('Darren got no answer'), 'the debrief reads the silent card');
        });
    }
    test('ca10: a paste choice shows the plain card, not the "got no answer" one', { skip }, () => {
        const shown = cardsShown({ [choice]: 'paste' });
        assert.equal(shown.length, 1);
        assert.ok(!shown[0].text.startsWith('Darren got no answer'));
    });
}

// ---- ca05 _t_away guard -----------------------------------------------------------------------------------------------------
{
    const { scenario, error } = shellOf('ca05_signin_pages');
    const skip = error ? 'render failed' : false;
    const choice = 'kit_ca05_prompt_choice';
    test('ca05: _t_away does not lapse a learner who heard the preamble, but still lapses one who never approached', { skip }, async () => {
        const away = timersOf(scenario).find((t) => t.id === 'kit_ca05_t_away');
        assert.equal(away.startOnGlobal, 'kit_ca05_away');
        const sim = await makeSim(scenario);
        Object.assign(sim.globals, base('ca05'), { [choice]: '', kit_ca05_prompt_heard: true, kit_ca05_away: true });
        assert.equal(await due(sim, away), false, 'heard: no silent');
        assert.equal(sim.globals[choice], '');
        const tail = timersOf(scenario).find((t) => t.id === 'kit_ca05_t_tail' || t.id === 'kit_ca05_t_tail_slip');
        assert.ok(tail, 'the slow tail remains');
        sim.globals.kit_ca05_prompt_heard = false;
        assert.equal(await due(sim, away), true, 'never approached: the fast lapse');
        assert.equal(sim.globals[choice], 'silent');
    });
}

// ---- the done clone's closing barks: ca01, ca04, ca20 -------------------------------------------------------------------------
const CLOSERS = [
    ['ca01_invoice_fraud', 'ca01', 'kit_ca01_form_choice', 'kit_ca01_form_heard', 'kit_ca01_form_talked'],
    ['ca04_exec_whaling', 'ca04', 'kit_ca04_wire_choice', 'kit_ca04_wire_heard', 'kit_ca04_wire_talked'],
    ['ca20_remote_and_mobile_working', 'ca20', 'kit_ca20_login_choice', 'kit_ca20_login_heard', 'kit_ca20_login_talked'],
];
for (const [shell, ep, choice, heard, talked] of CLOSERS) {
    const { scenario, error } = shellOf(shell);
    const skip = error ? 'render failed' : false;
    const closing = mappingsOf(scenario).find(({ m }) => m.eventPattern === `global_variable_changed:kit_${ep}_done` && m.bark && new RegExp(`${talked} === true`).test(m.condition || ''));
    test(`${ep}: the closing bark mapping reads talked (the X-close with the question open), not heard`, { skip }, () => {
        assert.ok(closing, 'the closing-line mapping exists');
        assert.ok(!closing.m.condition.includes(heard));
    });
    for (const [name, state, barks, final] of [
        ['a preamble-only learner', { [choice]: '', [heard]: true, [talked]: false }, false, 'silent'],
        ['an explicit [Say nothing]', { [choice]: 'silent', [heard]: true, [talked]: false }, false, 'silent'],
        ['a learner who X-closed with the question open', { [choice]: '', [heard]: true, [talked]: true }, true, 'silent'],
    ]) {
        test(`${ep}: ${name} ${barks ? 'hears' : 'hears no'} closing line at done`, { skip }, async () => {
            const sim = await makeSim(scenario);
            Object.assign(sim.globals, base(ep), state);
            await sim.set(`kit_${ep}_done`, true);
            assert.equal(sim.fired.includes(closing.id), barks);
            assert.equal(sim.globals[choice], final);
        });
    }
}

// ---- idle-lapse routes (these replace the four timer-race ink routes: ca02 r6, ca06 r18, ca09 r8, ca15 r17) ---------------------
const LAPSE = [
    ['ca02_cv_lures', 'ca02', 'chidi_okeke_ambient.json', 'kit_ca02_cv_choice', 'kit_ca02_cv_heard', 'silent', 'kit_ca02_t_tail_slip'],
    ['ca09_passwords', 'ca09', 'chidi_okeke_ambient.json', 'kit_ca09_note_choice', 'kit_ca09_note_heard', 'silent', 'kit_ca09_t_tail_slip'],
    ['ca15_shadow_it', 'ca15', 'fatima_begum_ambient.json', 'kit_ca15_stick_choice', 'kit_ca15_stick_heard', 'leave', 'kit_ca15_t_tail'],
    ['ca06_texts_and_qr', 'ca06', 'zainab_hussain_ambient.json', 'kit_ca06_notice_choice', 'kit_ca06_notice_heard', 'silent', null],
];
for (const [shell, ep, file, choice, heard, want, timerId] of LAPSE) {
    const { scenario, error } = shellOf(shell);
    const skip = error ? 'render failed' : skipInk;
    test(`${ep}: the learner hears the preamble, goes idle, and the lapse writes ${want} (ink + shell)`, { skip }, async () => {
        const s = new Story(inkJson(file));
        s.variablesState.kit_key_caught = false;
        for (const k of [`kit_${ep}_out`, `kit_${ep}_note_up`]) {
            try { s.variablesState[k] = true; } catch (e) { /* this ink file does not declare it */ }
        }
        try { s.variablesState.kit_ep = ep; } catch (e) { /* not every ink file declares it */ }
        s.ChoosePathString(`${ep}_visit`);
        s.Continue();   // the first preamble line is on screen, then the learner reloads or leaves
        const sim = await makeSim(scenario);
        Object.assign(sim.globals, base(ep), { [choice]: s.variablesState[choice], [heard]: s.variablesState[heard] });
        assert.equal(sim.globals[choice], '', 'the preamble has not written asked');
        assert.equal(sim.globals[heard], true);
        const writes = watch(sim, choice);
        if (timerId) {
            assert.equal(await due(sim, timersOf(scenario).find((t) => t.id === timerId)), true, 'the idle lapse fires');
        } else {
            await sim.set('kit_ca06_done', true);   // ca06 has no lapse timer: its own done mapping records it
        }
        assert.deepEqual(writes, [want]);
        // the debrief then finds a settled choice: done writes nothing further
        await sim.set(`kit_${ep}_done`, true);
        assert.deepEqual(writes, [want]);
    });
}
