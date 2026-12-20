// Person-chat reopen guard: across every shipped person/phone ink, a reopen that rests on saved choices
// writes nothing the saved conversation had not already written (no knot-top replay), and a quick re-tap
// after an #exit_conversation always lands on something the player can use.
// Run with: node --test test/js/person-chat-reopen-guard.test.mjs
// Set REOPEN_GUARD_REPORT=<path> to write the hub-top write report (HUB_TOP_WRITES.md); the test never fails on it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join, relative } from 'node:path';
import { readFileSync, writeFileSync, mkdtempSync, readdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const dir = mkdtempSync(join(tmpdir(), 'person-chat-reopen-guard-'));
writeFileSync(join(dir, 'reopen.mjs'), readFileSync(join(root, 'public/break_escape/js/minigames/person-chat/person-chat-reopen.js'), 'utf8'));
writeFileSync(join(dir, 'ink-engine.mjs'), readFileSync(join(root, 'public/break_escape/js/systems/ink/ink-engine.js'), 'utf8'));
globalThis.inkjs = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const R = await import(pathToFileURL(join(dir, 'reopen.mjs')).href);
const { default: InkEngine } = await import(pathToFileURL(join(dir, 'ink-engine.mjs')).href);
const { refreshReopenedChoices, rememberShownText, snapVars, collectSteps, choiceOwnerKnot, isExitTag, markClosedByExit, closedByExit, forgetShownText,
    restoredStoryShouldRestart, resumedStoryHadOnlyTheEnd } = R;

const GROUPS = {
    'm0* m10* sis*': /^(m0|m10|sis)/,
    'lab_*': /^lab_/,
    'eh_*': /^eh_/,
    'ca*': /^ca/,
};
const STEP_CAP = 60;
const TIER1_VAR = /trust|influence|rapport|money|cash|bribe|credit|reward|score/i;
const rows = []; // hub-top write report rows, filled by every group
const log = console.log;

function* storyFiles(re) {
    const base = join(root, 'scenarios');
    for (const sc of readdirSync(base).sort()) {
        if (!re.test(sc)) continue;
        const inkDir = join(base, sc, 'ink');
        if (!existsSync(inkDir)) continue;
        for (const f of readdirSync(inkDir).sort()) {
            if (!f.endsWith('.json') || f.endsWith('.ink.json')) continue;
            const src = join(inkDir, f.replace(/\.json$/, '.ink'));
            if (existsSync(src)) yield { sc, json: join(inkDir, f), src };
        }
    }
}

/** Every top-level knot and stitch path of the story (functions fail to enter and are skipped by the caller). */
function entryPaths(story) {
    const out = [];
    for (const [k, c] of story.mainContentContainer.namedContent) {
        if (k === 'global decl') continue;
        out.push(k);
        const only = c.namedOnlyContent;
        if (only) for (const sk of only.keys()) out.push(`${k}.${sk}`);
    }
    return out;
}

function numericDelta(a, b) {
    return typeof a === 'number' && typeof b === 'number' ? b - a : null;
}
const changedVars = (before, after) => Object.keys(after).filter(k => !Object.is(before[k], after[k]));

/** Source lines (1-based) of knots/stitches, the retalk targets after an exit tag, and where each var is gated. */
function indexSource(text) {
    const lines = text.split('\n');
    const knotLine = new Map();
    let knot = null;
    lines.forEach((l, i) => {
        let m = /^\s*===\s*(?:function\s+)?([A-Za-z_]\w*)/.exec(l);
        if (m) { knot = m[1]; knotLine.set(knot, i + 1); return; }
        m = /^\s*=\s*([A-Za-z_]\w*)/.exec(l);
        if (m && knot) knotLine.set(`${knot}.${m[1]}`, i + 1);
    });
    const retalk = new Set();
    lines.forEach((l, i) => {
        if (!/exit_conversation/.test(l)) return;
        for (let j = i; j < Math.min(lines.length, i + 8); j++) {
            const m = /->\s*([A-Za-z_][\w.]*)/.exec(lines[j]);
            if (m) { retalk.add(m[1]); break; }
        }
    });
    // targets of a sticky (+) choice: the player can pick it again every visit to the hub
    const sticky = new Set();
    lines.forEach((l, i) => {
        if (!/^\s*\+\s/.test(l)) return;
        for (let j = i; j < Math.min(lines.length, i + 8); j++) {
            if (j > i && /^\s*([+*]\s|===|=\s)/.test(lines[j])) break;
            const m = /->\s*([A-Za-z_][\w.]*)/.exec(lines[j]);
            if (m && !/^(DONE|END)$/.test(m[1])) { sticky.add(m[1]); break; }
        }
    });
    const externals = [...text.matchAll(/^\s*EXTERNAL\s+([A-Za-z_]\w*)/gm)].map(m => m[1]);
    const gates = v => {
        const re = new RegExp(`\\b${v}\\b`);
        const hits = [];
        lines.forEach((l, i) => {
            if (/^\s*~/.test(l)) return;
            if (/^\s*(VAR|CONST)\b/.test(l)) return;
            if (re.test(l) && /(\{|<|>|==|!=)/.test(l) && /(^\s*[+*]|\{)/.test(l)) hits.push(`${i + 1}: ${l.trim().slice(0, 80)}`);
        });
        return hits;
    };
    return { knotLine, retalk, sticky, externals, gates };
}

/** Same shape as the real engine for the helper: the story's engine with effectful externals stubbed in a probe. */
async function loadEngine(file) {
    const engine = new InkEngine(`guard_${file.sc}`);
    const text = readFileSync(file.json, 'utf8').replace(/^\uFEFF/, '');
    const origLog = console.log;
    console.log = () => {};
    try { engine.loadStory(text); } finally { console.log = origLog; }
    return engine;
}

function stateOf(story) { return story.state.ToJson(); }

/** Walk one story. Returns counters; asserts the guard invariants. */
async function guardStory(file, stats) {
    const engine = await loadEngine(file);
    const story = engine.story;
    const idx = indexSource(readFileSync(file.src, 'utf8'));
    const extCalls = [];
    for (const name of idx.externals) {
        try { story.BindExternalFunction(name, (...a) => { extCalls.push(name); return 0; }); } catch (e) { /* not callable here */ }
    }
    let trouble = false;
    story.onError = () => { trouble = true; };
    let observed = 0;
    story.variablesState.variableChangedEvent = () => { observed++; };
    const base = stateOf(story);
    const exits = new Map(); // choice source path -> saved state before choosing it
    const rel = relative(root, file.json);

    for (const entry of entryPaths(story)) {
        story.state.LoadJson(base);
        trouble = false;
        extCalls.length = 0;
        const before = snapVars(story);
        let run;
        try {
            story.ChoosePathString(entry);
            run = collectSteps(story, STEP_CAP);
        } catch (e) { continue; } // a function, or a path that cannot be entered
        if (trouble) continue;
        // hub-top write report: what a fresh entry writes before the first choice
        const after = snapVars(story);
        const writes = changedVars(before, after);
        const calls = [...new Set(extCalls)].filter(n => /influence|trust|rapport|reward/i.test(n));
        if (writes.length || calls.length) {
            const line = idx.knotLine.get(entry) || idx.knotLine.get(entry.split('.')[0]) || 0;
            const retalk = idx.retalk.has(entry) || idx.retalk.has(entry.split('.')[0]);
            const sticky = idx.sticky.has(entry) || idx.sticky.has(entry.split('.')[0]);
            for (const v of writes) rows.push({ rel, line, entry, v, delta: numericDelta(before[v], after[v]), to: after[v], retalk, sticky, gates: idx.gates(v), call: false });
            for (const c of calls) rows.push({ rel, line, entry, v: c, delta: null, to: null, retalk, sticky, gates: [], call: true });
        }
        const choices = story.currentChoices || [];
        if (!choices.length || run.overflow) continue;
        if ((story.state.callStack?.depth ?? 1) > 1) { stats.tunnel++; continue; }
        stats.rest++;
        // read currentChoices before saving: inkjs's getter renumbers the visible choices and leaves an invisible
        // default's index stale, so a save taken before the first read differs from one taken after it (the chat
        // always reads the choices before it saves)
        story.state.LoadJson(stateOf(story));
        void story.currentChoices;
        const saved = stateOf(story);
        story.state.LoadJson(saved);
        const savedVars = snapVars(story);
        // the player saw these lines before closing: the helper's echo check matches against them
        const npcKey = `guard_${file.sc}`;
        forgetShownText(npcKey);
        for (const st of run.steps) if (st.text && st.text.trim()) rememberShownText(npcKey, st.text, st.tags);
        // the old path (replay the owning knot with the observer on): report only
        try {
            const owner = choiceOwnerKnot(story);
            if (owner) {
                trouble = false;
                story.ChoosePathString(owner);
                collectSteps(story, STEP_CAP);
                if (!trouble && changedVars(savedVars, snapVars(story)).length) stats.oldWrites++;
            }
        } catch (e) { /* the old path could not run here: nothing to count */ }
        story.state.LoadJson(saved);
        // the new path, twice, nothing changed in between
        observed = 0;
        extCalls.length = 0;
        for (let pass = 0; pass < 2; pass++) {
            const r = refreshReopenedChoices({ npcId: `guard_${file.sc}`, story, engine, savedJson: saved, isGlobal: () => true });
            assert.ok(r.mode === 'unchanged' || r.mode === 'kept', `${rel} ${entry}: reopen ${pass + 1} was ${r.mode}`);
            // a hub line the knot prints on every entry ("What else?") is shown display-only: presentation tags only
            if (r.result) {
                assert.equal(r.result.displayOnly, true, `${rel} ${entry}: reopen ${pass + 1} returned lines that are not display-only`);
                assert.ok((r.result.tags || []).every(t => /^(speaker|delivery)\s*:/i.test(t)), `${rel} ${entry}: display-only line carried action tags`);
                stats.displayOnly++;
            }
            const now = stateOf(story);
            if (now !== saved) {
                let p = 0;
                while (p < now.length && now[p] === saved[p]) p++;
                assert.fail(`${rel} ${entry}: reopen ${pass + 1} (${r.mode}) changed the story state at ${p}: saved ...${saved.slice(Math.max(0, p - 60), p + 100)} | now ...${now.slice(Math.max(0, p - 60), p + 100)}`);
            }
            if (r.mode === 'kept') stats.kept[r.reason] = (stats.kept[r.reason] || 0) + 1; else stats.unchanged++;
            // R1 S1: inkjs forgets an invisible default across a save, so no blank button may reach the player
            assert.ok((story.currentChoices || []).every(c => String(c.text || '').trim()), `${rel} ${entry}: a blank choice shown after reopen ${pass + 1}`);
        }
        assert.equal(observed, 0, `${rel} ${entry}: observer fired on reopen`);
        assert.equal(extCalls.length, 0, `${rel} ${entry}: an external ran on reopen`);
        // exit choices at this rest point, for the quick re-tap check
        choices.forEach((c, i) => {
            const tagged = (c.tags || []).some(isExitTag);
            const key = `${c.sourcePath || c._sourcePath}`;
            if (!exits.has(key) && (tagged || /exit_conversation/.test(c.text || ''))) exits.set(key, { saved, i, tagged: true });
            else if (!exits.has(key)) exits.set(key, { saved, i, tagged: false });
        });
    }
    // Quick re-tap at every exit point: choose the exit choice, then check every save point on the way out.
    for (const [key, ex] of exits) {
        story.state.LoadJson(ex.saved);
        trouble = false;
        story.ChooseChoiceIndex(ex.i);
        const points = [];
        let sawExit = ex.tagged;
        for (let s = 0; s < STEP_CAP; s++) {
            if (!story.canContinue) break;
            let txt = '';
            try { txt = story.Continue(); } catch (e) { break; }
            if ((story.currentTags || []).some(isExitTag)) sawExit = true;
            points.push(stateOf(story));
        }
        if (!sawExit || trouble) continue;
        points.push(stateOf(story));
        stats.exitPoints++;
        const npcId = `guard_exit_${file.sc}`;
        for (const savedPoint of points) {
            markClosedByExit(npcId);
            assert.equal(closedByExit(npcId), true, `${rel} ${key}: exit mark`);
            forgetShownText(npcId);
            story.state.LoadJson(savedPoint);
            trouble = false;
            const resumed = story.currentChoices?.length > 0;
            let ended = false;
            if (!resumed) {
                let text = '';
                let guard = 0;
                try { while (story.canContinue && guard++ < STEP_CAP) text += story.Continue() || ''; } catch (e) { trouble = true; }
                ended = !story.canContinue && !(story.currentChoices?.length > 0);
                const result = { hasEnded: ended, text, choices: story.currentChoices || [], tags: [] };
                if (!trouble && ended && !text.trim()) {
                    assert.equal(resumedStoryHadOnlyTheEnd({ isReopen: true, result, restartOnRetalk: undefined }), true, `${rel} ${key}: ended empty must restart`);
                }
                if (!trouble && ended) assert.equal(restoredStoryShouldRestart({ stateRestored: true, seededFromSave: false, restartOnRetalk: undefined, story }), true, `${rel} ${key}: an ended re-tap must restart`);
            }
            assert.ok(!trouble, `${rel} ${key}: the re-tap hit an ink error`);
        }
    }
    story.state.LoadJson(base);
    return stats;
}

async function runGroup(label, re) {
    const t0 = Date.now();
    const total = { files: 0, rest: 0, tunnel: 0, unchanged: 0, displayOnly: 0, kept: {}, oldWrites: 0, exitPoints: 0 };
    for (const file of storyFiles(re)) {
        const s = { rest: 0, tunnel: 0, unchanged: 0, displayOnly: 0, kept: {}, oldWrites: 0, exitPoints: 0 };
        await guardStory(file, s);
        total.files++;
        for (const k of ['rest', 'tunnel', 'unchanged', 'displayOnly', 'oldWrites', 'exitPoints']) total[k] += s[k];
        for (const [k, v] of Object.entries(s.kept)) total.kept[k] = (total.kept[k] || 0) + v;
    }
    log(`guard ${label}: ${JSON.stringify(total)} in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
    return total;
}

for (const [label, re] of Object.entries(GROUPS)) {
    test(`guard ${label}: every rest point reopens without writes; every exit point re-taps cleanly`, async () => {
        const t = await runGroup(label, re);
        assert.ok(t.files > 0, 'stories found');
        assert.ok(t.rest > 0, 'rest points found');
    });
}

test('positive control: a knot-top write is flagged by the old path and passes the helper', async () => {
    const d = mkdtempSync(join(dir, 'ctl-'));
    const { spawnSync } = await import('node:child_process');
    writeFileSync(join(d, 's.ink'), 'VAR trust = 0\n-> top\n=== top ===\n~ trust += 10\nHello.\n+ [Ask] -> top\n+ [Bye] -> DONE\n');
    const r = spawnSync(join(root, 'bin/inklecate'), ['-o', join(d, 's.json'), join(d, 's.ink')], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const engine = new InkEngine('ctl');
    const origLog = console.log; console.log = () => {};
    try { engine.loadStory(readFileSync(join(d, 's.json'), 'utf8').replace(/^\uFEFF/, '')); } finally { console.log = origLog; }
    const story = engine.story;
    story.ChoosePathString('top');
    collectSteps(story, STEP_CAP);
    assert.equal(story.variablesState.trust, 10);
    const saved = stateOf(story);
    // old path: replay the knot, trust goes up again
    story.ChoosePathString(choiceOwnerKnot(story));
    collectSteps(story, STEP_CAP);
    assert.equal(story.variablesState.trust, 20, 'the old path farms');
    story.state.LoadJson(saved);
    for (let i = 0; i < 3; i++) {
        const out = refreshReopenedChoices({ npcId: 'ctl', story, engine, savedJson: saved, isGlobal: () => true });
        assert.ok(out.mode === 'unchanged' || out.mode === 'kept');
    }
    assert.equal(story.variablesState.trust, 10, 'the helper does not');
});

test.after(() => {
    const out = process.env.REOPEN_GUARD_REPORT;
    if (!out) return;
    const tier = r => (r.call || TIER1_VAR.test(r.v)) ? 1 : (r.delta !== null ? 2 : 3);
    const hasGate = r => (r.gates.length ? 1 : 0);
    const again = r => (r.retalk || r.sticky ? 1 : 0);
    const ranked = rows.map(r => ({ ...r, tier: tier(r) })).sort((a, b) =>
        a.tier - b.tier || again(b) - again(a) || hasGate(b) - hasGate(a) || (b.retalk ? 1 : 0) - (a.retalk ? 1 : 0) ||
        Math.abs(b.delta ?? 0) - Math.abs(a.delta ?? 0) || a.rel.localeCompare(b.rel) || a.line - b.line);
    const esc = s => String(s).replace(/\|/g, '\\|');
    const fmt = r => `| ${r.tier} | ${r.rel.replace(/\.json$/, '.ink')}:${r.line} | ${r.entry} | ${r.call ? `call ${r.v}()` : r.v} | ${r.delta !== null ? (r.delta >= 0 ? '+' : '') + r.delta : (r.call ? 'call' : esc(JSON.stringify(r.to)))} | ${[r.retalk ? 'retalk entry' : '', r.sticky ? 'sticky choice' : ''].filter(Boolean).join(', ')} | ${r.gates.length ? esc(r.gates.slice(0, 2).join(' ; ')) : ''} |`;
    const head = '| Tier | File:line | Knot | Variable | Amount | Repeatable via | What it gates (ink lines) |\n|---|---|---|---|---|---|---|';
    const body = [
        '# Hub-top writes ranked by how farmable they are',
        '',
        'Generated by `REOPEN_GUARD_REPORT=<path> node test/js/person-chat-reopen-guard.test.mjs`. A row is a knot or stitch whose top writes a global (or calls an influence external) on a fresh entry from default state, before the first choice. Tier 1: trust, influence, rapport, money, credit, reward, score names or an influence call. Tier 2: other numeric changes. Tier 3: flags and strings. Within a tier: knots the player can reach again first (a retalk entry: the target of the divert after an `#exit_conversation`, so a fresh talk reaches it again; or a sticky `+` choice that diverts to it, so the hub offers it every visit), then rows whose variable gates a choice or line, then amount. A knot behind a once-only `*` choice is not marked repeatable. Entries run from default variable values, so a write behind a condition that default state does not meet is not listed.',
        '',
        'The engine fix stops a reopen from replaying these (a reopen is `unchanged`, `refreshed`, `changed` or `kept`, never a knot-top rerun). A fresh talk still runs them, so retalk rows stay farmable by leaving through the exit choice and talking again: those need an ink once-guard, not an engine change.',
        '',
        `Rows: ${ranked.length} (tier 1: ${ranked.filter(r => r.tier === 1).length}, tier 2: ${ranked.filter(r => r.tier === 2).length}, tier 3: ${ranked.filter(r => r.tier === 3).length}).`,
        '',
        '## Top 10',
        '',
        head,
        ...ranked.slice(0, 10).map(fmt),
        '',
        '## All tier 1 rows',
        '',
        head,
        ...ranked.filter(r => r.tier === 1).map(fmt),
        '',
        '## Tier 2 rows',
        '',
        head,
        ...ranked.filter(r => r.tier === 2).map(fmt),
        '',
        `## Tier 3 rows (${ranked.filter(r => r.tier === 3).length}, flavour: flags and strings)`,
        '',
        head,
        ...ranked.filter(r => r.tier === 3).map(fmt),
        '',
    ].join('\n');
    writeFileSync(out, body);
    log(`guard report: ${ranked.length} rows -> ${out}`);
});
