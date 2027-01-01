// eh_lodge chats: no menu shows more than six choices at once (owner, 27 Dec: "very long lists of conversation
// options"), apart from the exceptions named below with their reason.
// Each story is walked from `start` under fixed presets of its declared globals (fresh, cold, quest ready, quest early,
// hearsay dealt, quest handed) and seeded random mid-game presets, picking unpicked choices first. Presets are cleaned of
// combinations the game cannot reach (see REAL below). Every menu met is measured by the hub it sits in.
// Plain node: node test/js/eh-lodge-choice-lists.test.mjs   (CHOICE_LIMIT=5 shows the check bites)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const here = dirname(fileURLToPath(import.meta.url));
const { Story } = createRequire(import.meta.url)(join(here, '../../public/break_escape/assets/vendor/ink.js'));
const inkDir = join(here, '../../scenarios/eh_lodge/ink');
const LIMIT = Number(process.env.CHOICE_LIMIT || 6);
const STORIES = ['ded_l_barman', 'ded_l_hargreaves', 'ded_l_menon', 'ded_l_oduya', 'ded_l_quayle', 'ded_l_wrona',
    'ded_l_steward', 'ded_l_secretary', 'ded_l_eddie', 'ded_l_netmender', 'ded_l_tide_caller', 'tide_sleeper', 'tide_guest'];

// Accepted menus above the limit: story -> hub -> [largest allowed, reason].
const EXCEPTIONS = {
    ded_l_barman: {
        kwame_lp_menu: [7, 'lost property: "Never mind" plus one line per owner (six owners), each item once'],
        'hub.topics': [7, 'after the hand-in, when the till and printout questions were never asked (the till can be solved '
            + 'without them): lost property opens beside them, with the glasses, one small-talk line, the thanks and the exit. '
            + 'All seven are useful; two of them give technique cards'],
    },
    ded_l_steward: {
        gwen_lp_menu: [7, 'lost property: "Never mind" plus one line per owner (six owners), each item once'],
        'hub.topics': [7, 'Gwen runs the desk: raffle card, lost property, food and (in the lights event) the fuse board are '
            + 'requests or directions the player needs, the keys offer and the witness question are useful, and the '
            + 'visitors chat gives a technique card, so it makes way only at seven. Seven while the night topic (bell time, cloak-ticket rule) is still unasked.'],
    },
    ded_l_secretary: {
        'hub.topics': [7, 'Siobhan: the night topic carries the badge clue and opens the card trick; the other six are the two '
            + 'hearsay requests, the password-reuse question, the reset and door-controller answers, and the exit'],
    },
};

// Combinations the game cannot reach, removed from every preset. How each is known:
const REAL = [
    // deduction-runtime.js (pq ready/early, ~line 2125): ready means every step ticked, early means a step is still
    // open, and each write clears the other's case; so a quest is never ready and early at once.
    (set) => { for (const k of Object.keys(set)) if (/^pq_.*_early$/.test(k) && set[k.replace(/_early$/, '_ready')]) delete set[k]; },
    // ded_l_barman.ink VAR comment: pq_ded_l_barman_tool is set by the quest reward, which is paid at the hand-in.
    (set) => { if (set.pq_ded_l_barman_tool) set.pq_ded_l_barman_handed = true; },
    // ded_l_barman.ink kwame_errand_go: the only write of lodge_fav_kwame_wet also sets lodge_fav_hargreaves_done, which
    // nothing clears. So he is never soaked while the errand is still on the menu.
    (set) => { if (set.lodge_fav_kwame_wet) set.lodge_fav_hargreaves_done = true; },
];

// The hubs that make small talk wait count their other choices in ink (<npc>_core), a hand-kept copy of the menu's
// conditions. It must match the menu: here the choices on show that are not small talk. Gwen's night chat is counted but
// steps aside at eight, so her count may be one above the menu then.
const CORE = {
    ded_l_barman: { fn: 'kwame_core', chat: /^(Busy night\?|You must hear a lot|Anyone ever try it on|Thanks for keeping)/ },
    ded_l_steward: { fn: 'gwen_core', chat: /^Do you get many visitors/, spare: 8 },
};

function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; }; }
function run(story) { let n = 0; while (story.canContinue) { story.Continue(); if (++n > 800) throw new Error('runaway'); } }
function hubOf(c) {
    const keep = [];
    for (const p of (c.sourcePath || '').split('.')) { if (p === '' || /^(\d+|[cg]-\d+)$/.test(p)) break; keep.push(p); }
    return keep.join('.') || '(root)';
}

function presets(vars, kinds) {
    const named = { fresh: null, cold: /_cold$/, ready: /_ready$/, early: /_early$/, hearsay: /^hearsay_dealt$/, handed: /_(handed|tool)$/ };
    const list = [];
    for (const [name, re] of Object.entries(named)) {
        const set = {};
        if (re) for (const v of vars) if (kinds[v] === 'boolean' && re.test(v)) set[v] = true;
        if (!re || Object.keys(set).length) list.push({ name, set });
        if (re && name !== 'hearsay' && vars.includes('hearsay_dealt') && Object.keys(set).length) list.push({ name: `${name}+hearsay`, set: { ...set, hearsay_dealt: true } });
    }
    const r = rng(777);
    for (let i = 0; i < 16; i++) {
        const set = {};
        for (const v of vars) {
            if (kinds[v] === 'boolean' && r() < 0.25) set[v] = true;
            else if (kinds[v] === 'number' && r() < 0.5) set[v] = [-60, -30, -15, 0, 3, 10, 50, 99][Math.floor(r() * 8)];
        }
        if (vars.includes('hearsay_dealt') && r() < 0.7) set.hearsay_dealt = true;
        list.push({ name: `r${i}`, set });
    }
    for (const p of list) for (const fix of REAL) fix(p.set);
    return list;
}

const t0 = Date.now();
let failures = 0;
for (const name of STORIES) {
    const story = new Story(readFileSync(join(inkDir, `${name}.json`), 'utf8').replace(/^\uFEFF/, ''));
    story.allowExternalFunctionFallbacks = true;
    const vars = [...story.variablesState._globalVariables.keys()];
    const kinds = Object.fromEntries(vars.map((v) => [v, typeof story.variablesState[v]]));
    const largest = {}; // hub -> { n, texts, preset }
    for (const p of presets(vars, kinds)) {
        for (let w = 0; w < 5; w++) {
            const r = rng(1000 + w);
            story.ResetState();
            for (const [k, v] of Object.entries(p.set)) story.variablesState[k] = v;
            const picked = new Set();
            story.ChoosePathString('start');
            run(story);
            for (let step = 0; step < 40 && story.currentChoices.length; step++) {
                const ch = story.currentChoices;
                const hub = hubOf(ch[0]);
                if (!largest[hub] || ch.length > largest[hub].n) largest[hub] = { n: ch.length, texts: ch.map((c) => c.text), preset: p.name };
                const core = hub === 'hub.topics' && CORE[name];
                if (core) {
                    const shown = ch.filter((c) => !core.chat.test(c.text)).length;
                    const n = story.EvaluateFunction(core.fn);
                    assert.ok(n === shown || (n === core.spare && shown === n - 1),
                        `${name} (${p.name}): ${core.fn}() says ${n}, the menu shows ${shown}: ${JSON.stringify(ch.map((c) => c.text))}`);
                }
                const fresh = ch.map((_, i) => i).filter((i) => !picked.has(ch[i].text));
                const idx = fresh.length && r() < 0.85 ? fresh[Math.floor(r() * fresh.length)] : Math.floor(r() * ch.length);
                picked.add(ch[idx].text);
                story.ChooseChoiceIndex(idx);
                run(story);
            }
        }
    }
    for (const [hub, m] of Object.entries(largest)) {
        const allowed = Math.max(LIMIT, EXCEPTIONS[name]?.[hub]?.[0] || 0);
        if (m.n > allowed) {
            failures++;
            console.error(`FAIL ${name} ${hub}: ${m.n} choices (allowed ${allowed}) in preset ${m.preset}\n    ${JSON.stringify(m.texts)}`);
        }
    }
    const top = Object.entries(largest).sort((a, b) => b[1].n - a[1].n)[0];
    console.log(`ok ${name}: largest ${top ? `${top[1].n} in ${top[0]}` : 'none'}`);
}
console.log(`${((Date.now() - t0) / 1000).toFixed(1)} s`);
assert.equal(failures, 0, `${failures} menus over the limit`);
console.log(`eh-lodge-choice-lists: every menu is at most ${LIMIT}, or a named exception`);
