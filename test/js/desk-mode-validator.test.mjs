// ca12 walk-in E1c: defend.deskMode through the Ruby validator (desk_mode_checks) and the schema.
// Run with: node --test test/js/desk-mode-validator.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const ruby = spawnSync('ruby', ['--version']);
const skip = ruby.status !== 0 && 'ruby not found';
const env = { ...process.env, LANG: 'C.UTF-8' };
const fx = JSON.parse(readFileSync(join(root, 'test/js/fixtures/social_awareness/clean_defend_only.json'), 'utf8'));

function lint(json) {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      require ${JSON.stringify(join(root, 'scripts/validate_social.rb'))}
      json = JSON.parse(${JSON.stringify(JSON.stringify(json))})
      ctx = ValidateSocial::Context.new(json: json, repo_root: '.', social: json['social'], imports: json['importGlobals'])
      puts JSON.generate(ValidateSocial::Awareness.check(ctx))`;
    const r = spawnSync('ruby', ['-e', script], { encoding: 'utf8', env });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
}
function schemaErrors(json) {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      JSON::Validator.use_multi_json = false
      social, other = ValidateSocial.split_schema_errors(validate_json(JSON.parse($stdin.read), ${JSON.stringify(join(root, 'scripts/scenario-schema.json'))}))
      puts JSON.generate(social + other)`;
    const r = spawnSync('ruby', ['-e', script], { encoding: 'utf8', env, input: JSON.stringify(json), maxBuffer: 64 << 20 });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
}

const IDS = fx.social.triageSets[0].messages.map((m) => m.id);
function withDesk(mutate) {
    const j = JSON.parse(JSON.stringify(fx));
    const ep = j.social.awarenessEpisode;
    j.globalVariables.desk_started = false;
    const items = {};
    IDS.forEach((id, i) => {
        items[id] = { verdict: `d${i}_verdict`, flags: `d${i}_flags`, done: `d${i}_done` };
        j.globalVariables[`d${i}_verdict`] = '';
        j.globalVariables[`d${i}_flags`] = '';
        j.globalVariables[`d${i}_done`] = false;
    });
    ep.defend.deskMode = { startGlobal: 'desk_started', items };
    if (mutate) mutate(ep.defend.deskMode, j, items);
    return j;
}
const deskIssues = (j) => lint(j).filter((s) => /deskMode/.test(s));
const hit = (list, re) => list.some((s) => re.test(s));

test('a clean desk config raises no deskMode issue', { skip }, () => {
    assert.deepEqual(deskIssues(withDesk()), []);
    assert.deepEqual(schemaErrors(withDesk()).filter((s) => /deskMode/.test(s)), []);
});

test('ERROR: not a defendOnly episode, or a full one without defend then debrief', { skip }, () => {
    const out = deskIssues(withDesk((d, j) => { j.social.awarenessEpisode.variant = 'brief'; }));
    assert.ok(hit(out, /needs a defendOnly episode/), out.join('\n'));
    for (const stages of [['brief', 'defend'], ['brief', 'debrief', 'defend'], ['brief', 'debrief']]) {
        const bad = deskIssues(withDesk((d, j) => { j.social.awarenessEpisode.variant = 'full'; j.social.awarenessEpisode.stages = stages; }));
        assert.ok(hit(bad, /needs a defendOnly episode/), stages.join(',') + bad.join('\n'));
    }
});

test('D1: a full episode whose stages list defend then debrief takes deskMode with no deskMode issue', { skip }, () => {
    const full = withDesk((d, j) => { const ep = j.social.awarenessEpisode; ep.variant = 'full'; ep.stages = ['brief', 'osint', 'write', 'flip', 'defend', 'debrief']; });
    assert.deepEqual(deskIssues(full), []);
    // the other desk checks still apply on the full variant
    const bad = deskIssues(withDesk((d, j) => {
        const ep = j.social.awarenessEpisode; ep.variant = 'full'; ep.stages = ['brief', 'osint', 'write', 'flip', 'defend', 'debrief']; d.startGlobal = 'nope';
    }));
    assert.ok(hit(bad, /startGlobal 'nope' is not declared/), bad.join('\n'));
    // a step-away beat after defend is legitimate in a full episode (the runner opens it after the desk)
    const beat = deskIssues(withDesk((d, j) => {
        const ep = j.social.awarenessEpisode; ep.variant = 'full'; ep.stages = ['brief', 'osint', 'write', 'flip', 'defend', 'debrief']; ep.stepAways = [{ id: 'b1', after: 'defend' }];
    }));
    assert.ok(!hit(beat, /step-away beat/), beat.join('\n'));
});

test('ERROR: startGlobal missing, blank or undeclared', { skip }, () => {
    assert.ok(hit(deskIssues(withDesk((d) => { delete d.startGlobal; })), /startGlobal is empty or missing/));
    assert.ok(hit(deskIssues(withDesk((d) => { d.startGlobal = ' '; })), /startGlobal is empty or missing/));
    assert.ok(hit(deskIssues(withDesk((d) => { d.startGlobal = 'nope'; })), /startGlobal 'nope' is not declared/));
});

test('ERROR: items empty or not an object', { skip }, () => {
    assert.ok(hit(deskIssues(withDesk((d) => { d.items = {}; })), /items must be an object/));
    assert.ok(hit(deskIssues(withDesk((d) => { d.items = []; })), /items must be an object/));
});

test('ERROR: an item id that is not a defend message', { skip }, () => {
    const out = deskIssues(withDesk((d, j, items) => { items.ghost = { verdict: 'd0_verdict', flags: 'd0_flags', done: 'd0_done' }; }));
    assert.ok(hit(out, /items\.ghost is not a message id/), out.join('\n'));
});

test('ERROR: undeclared, duplicate or blank item globals', { skip }, () => {
    const und = deskIssues(withDesk((d, j, items) => { items[IDS[0]].verdict = 'undeclared_g'; }));
    assert.ok(hit(und, /verdict 'undeclared_g' is not declared/), und.join('\n'));
    const dup = deskIssues(withDesk((d, j, items) => { items[IDS[1]].done = 'd0_done'; }));
    assert.ok(hit(dup, /'d0_done' is also used by/), dup.join('\n'));
    const blank = deskIssues(withDesk((d, j, items) => { items[IDS[0]].flags = ''; }));
    assert.ok(hit(blank, /flags is empty or missing/), blank.join('\n'));
    const sameAsStart = deskIssues(withDesk((d, j, items) => { items[IDS[0]].done = 'desk_started'; }));
    assert.ok(hit(sameAsStart, /startGlobal 'desk_started' is also a desk item global/), sameAsStart.join('\n'));
});

test('WARN: done not declared false, text global not "", a message with no item, a companion', { skip }, () => {
    const done = deskIssues(withDesk((d, j) => { j.globalVariables.d0_done = true; }));
    assert.ok(hit(done, /d0_done' is declared true/), done.join('\n'));
    const text = deskIssues(withDesk((d, j) => { j.globalVariables.d0_flags = 'x'; }));
    assert.ok(hit(text, /flags 'd0_flags' is declared "x"/), text.join('\n'));
    const missing = deskIssues(withDesk((d, j, items) => { delete items[IDS[IDS.length - 1]]; }));
    assert.ok(hit(missing, new RegExp(`no item for ${IDS[IDS.length - 1]}`)), missing.join('\n'));
    const comp = deskIssues(withDesk((d, j) => { j.social.awarenessEpisode.privacyPanel = { settings: [] }; }));
    assert.ok(hit(comp, /is set with privacyPanel/), comp.join('\n'));
    const prac = deskIssues(withDesk((d, j) => { j.social.awarenessEpisode.defend.practice = { scene: 'x' }; }));
    assert.ok(hit(prac, /is set with practice/), prac.join('\n'));
});

test('schema: a bad item key or a missing required key is an error', { skip }, () => {
    const bad = schemaErrors(withDesk((d, j, items) => { items[IDS[0]].colour = 'red'; }));
    assert.ok(bad.some((s) => /deskMode/.test(s) || /colour/.test(s)), bad.join('\n'));
    const noDone = schemaErrors(withDesk((d, j, items) => { delete items[IDS[0]].done; }));
    assert.ok(noDone.some((s) => /done/.test(s)), noDone.join('\n'));
    const noStart = schemaErrors(withDesk((d) => { delete d.startGlobal; }));
    assert.ok(noStart.some((s) => /startGlobal/.test(s)), noStart.join('\n'));
});

test('schema: strings.desk (heading, status, unscored) is accepted; an unknown key under it is not', { skip }, () => {
    const ok = schemaErrors(withDesk((d, j) => { j.social.awarenessEpisode.strings = { ...(j.social.awarenessEpisode.strings || {}), desk: { heading: 'Front desk', status: '{n} of {total} seen', unscored: 'Ask your facilitator.' } }; }));
    assert.deepEqual(ok.filter((s) => /desk|strings/.test(s)), []);
    const bad = schemaErrors(withDesk((d, j) => { j.social.awarenessEpisode.strings = { ...(j.social.awarenessEpisode.strings || {}), desk: { colour: 'red' } }; }));
    assert.ok(bad.some((s) => /desk|colour/.test(s)), bad.join('\n'));
});

test('WARN: deskMode with facilitated, or with a step-away beat after defend', { skip }, () => {
    const fac = deskIssues(withDesk((d, j) => { j.social.awarenessEpisode.facilitated = true; }));
    assert.ok(hit(fac, /facilitated: true/), fac.join('\n'));
    const legacy = deskIssues(withDesk((d, j) => { j.social.awarenessEpisode.stepAway = true; }));
    assert.ok(hit(legacy, /step-away beat after defend/), legacy.join('\n'));
    const beats = deskIssues(withDesk((d, j) => { j.social.awarenessEpisode.stepAways = [{ id: 'b1', after: 'defend' }]; }));
    assert.ok(hit(beats, /step-away beat after defend/), beats.join('\n'));
    const earlier = deskIssues(withDesk((d, j) => { j.social.awarenessEpisode.stepAways = [{ id: 'b1', after: 'brief' }]; }));
    assert.ok(!hit(earlier, /step-away beat/), earlier.join('\n'));
    assert.ok(!hit(deskIssues(withDesk()), /facilitated|step-away beat/));
});
