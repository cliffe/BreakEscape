// CA R5 E2: any debrief or flip copy key may be a conditional array of { condition?, text }.
// Real modules run in jsdom. Run with: node --test test/js/ca-conditional-copy.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { JSDOM } from 'jsdom';
import { rubySync } from './helpers/ruby-preload.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const js = join(root, 'public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'ca-conditional-copy-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of [
    'minigames/episode-runner/flip-view.js', 'utils/global-condition.js', 'utils/parse-literal.js', 'minigames/episode-runner/debrief-view.js', 'minigames/episode-runner/episode-model.js',
    'minigames/inbox-triage/triage-flags.js', 'minigames/inbox-triage/triage-kinds.js', 'minigames/inbox-triage/triage-callback.js',
    'minigames/landing-page-builder/landing-page-render.js', 'minigames/landing-page-builder/landing-page-model.js', 'minigames/inbox-triage/triage-scoring.js',
    'minigames/mail-client/mail-reader.js', 'minigames/mail-client/mail-data.js', 'utils/display-dashes.js', 'ui/influence-bar.js',
    'systems/social-influence.js', 'systems/phish-rules.js', 'systems/global-writer.js', 'minigames/episode-runner/role-swap.js',
    'systems/awareness-measure.js', 'utils/escape-html.js', 'utils/author-html.js'
]) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
console.log = () => {};
console.warn = () => {};
window.gameState = { globalVariables: {} };
const mod = (rel) => import(pathToFileURL(join(dir, rel)));
const { renderFlipView } = await mod('minigames/episode-runner/flip-view.js');
const { renderDebrief } = await mod('minigames/episode-runner/debrief-view.js');
const { resolveCopyStrings, isCopyList } = await mod('utils/global-condition.js');
const { pickCopyText } = await mod('minigames/episode-runner/episode-model.js');

const host = () => { document.body.textContent = ''; const d = document.createElement('div'); document.body.appendChild(d); return d; };
const COND = [
    { condition: 'globalVars.heard === true', text: 'You played the voicemail.' },
    { text: 'The voicemail was there to open.' }
];
const sent = { id: 's', kind: 'email', playerSent: true, from: { name: 'A', address: 'a@x.example' }, to: 'b@x.example', subject: 'Hi', time: '09:00', body: 'Body', links: [], attachments: [], truth: { isPhish: true, flags: ['senderTrust'] } };
const result = { answers: [], score: 0, total: 0 };
const flipText = (strings, globals) => { const h = host(); renderFlipView(h, { message: sent, strings, globals, onContinue() {} }); return h.textContent; };
const debriefText = (strings, globals) => { const h = host(); renderDebrief(h, { result, set: { messages: [] }, strings, globals, onFinish() {} }); return h.textContent; };

test('resolveCopyStrings: strings pass through, arrays pick the first holding entry, no match drops the key', () => {
    const plain = { flipIntro: 'Plain.' };
    assert.equal(resolveCopyStrings(plain, {}), plain, 'nothing to resolve returns the same object');
    assert.equal(resolveCopyStrings({ a: COND }, { heard: true }).a, 'You played the voicemail.');
    assert.equal(resolveCopyStrings({ a: COND }, { heard: false }).a, 'The voicemail was there to open.');
    assert.equal('a' in resolveCopyStrings({ a: [COND[0]] }, {}), false, 'none holds: key dropped');
    assert.deepEqual(resolveCopyStrings({ conceptPanel: COND }, {}).conceptPanel, COND, 'conceptPanel keeps its own handling');
    assert.deepEqual(resolveCopyStrings({ flipDefenderLineByGlobal: [{ global: 'x', line: 'y' }] }, {}).flipDefenderLineByGlobal, [{ global: 'x', line: 'y' }], 'other arrays untouched');
    assert.equal(resolveCopyStrings({ voicePanel: [{ heading: 'H', text: 'T' }] }, {}).voicePanel.heading, 'H');
    assert.equal(isCopyList([]), false);
    assert.equal(pickCopyText(COND, { heard: true }), 'You played the voicemail.');
});

test('flipDefenderLine and flipIntro: string, matching array, non-matching array falls to the fallback or the default', () => {
    assert.match(flipText({ flipDefenderLine: 'Plain defender.' }, {}), /Plain defender\./);
    assert.match(flipText({ flipDefenderLine: COND }, { heard: true }), /You played the voicemail\./);
    assert.match(flipText({ flipDefenderLine: COND }, { heard: false }), /The voicemail was there to open\./);
    assert.doesNotMatch(flipText({ flipDefenderLine: COND }, { heard: false }), /You played/);
    // no entry holds, no fallback: the built-in default shows, never the conditional text
    const t = flipText({ flipDefenderLine: [COND[0]], flipIntro: [COND[0]] }, {});
    assert.match(t, /People who fall for messages like this/);
    assert.match(t, /This is the message you just wrote/);
    assert.doesNotMatch(t, /voicemail/);
});

test('voicePanel, habitLine, mondayCard and noBlameLine honour conditions in the debrief', () => {
    const strings = { voicePanel: COND, habitLine: [COND[0]], mondayCard: [{ condition: 'globalVars.heard === true', text: 'Monday heard.' }, { text: 'Monday plain.' }] };
    const heard = debriefText(strings, { heard: true });
    assert.match(heard, /You played the voicemail\./);
    assert.match(heard, /Monday heard\./);
    const skipped = debriefText(strings, { heard: false });
    assert.match(skipped, /The voicemail was there to open\./, 'voicePanel fallback');
    assert.doesNotMatch(skipped, /You played/);
    assert.match(skipped, /Monday plain\./);
    // habitLine is optional: no entry holds, nothing is drawn
    assert.equal(document.querySelector('.aw-habit-line'), null);
    // a plain string still works
    assert.match(debriefText({ voicePanel: 'Just text.' }, {}), /Just text\./);
});

test('a voicePanel entry keeps its heading', () => {
    debriefText({ voicePanel: [{ heading: 'Copied voices', text: 'Body text.' }] }, {});
    assert.equal(document.querySelector('.aw-voice-panel .aw-panel-heading').textContent, 'Copied voices');
});

// ---- validator and schema ----
const ruby = rubySync(['--version']);
const skip = ruby.status !== 0 && 'ruby not found';
const env = { ...process.env, LANG: 'C.UTF-8' };
const fx = JSON.parse(readFileSync(join(root, 'test/js/fixtures/social_awareness/clean_full.json'), 'utf8'));
function lint(json) {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      require ${JSON.stringify(join(root, 'scripts/validate_social.rb'))}
      json = JSON.parse(${JSON.stringify(JSON.stringify(json))})
      ctx = ValidateSocial::Context.new(json: json, repo_root: '.', social: json['social'], imports: json['importGlobals'])
      puts JSON.generate(ValidateSocial::Awareness.check(ctx))`;
    const r = rubySync(['-e', script], { encoding: 'utf8', env });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
}
function schemaErrors(json) {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      JSON::Validator.use_multi_json = false
      social, other = ValidateSocial.split_schema_errors(validate_json(JSON.parse($stdin.read), ${JSON.stringify(join(root, 'scripts/scenario-schema.json'))}))
      puts JSON.generate(social + other)`;
    const r = rubySync(['-e', script], { encoding: 'utf8', env, input: JSON.stringify(json), maxBuffer: 64 << 20 });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
}
const withStrings = (extra) => { const j = JSON.parse(JSON.stringify(fx)); Object.assign(j.social.awarenessEpisode.strings ||= {}, extra); return j; };

test('validator: a bad condition and an empty text are errors; no fallback on a defaulted key warns; hideable keys do not', { skip }, () => {
    const bad = lint(withStrings({ flipDefenderLine: [{ condition: 'foo bar', text: 'x' }, { text: '' }] }));
    assert.ok(bad.some((s) => /strings\.flipDefenderLine\[0\]\.condition/.test(s)), bad.join('\n'));
    assert.ok(bad.some((s) => /strings\.flipDefenderLine\[1\]\.text/.test(s)));
    const nofb = lint(withStrings({ flipIntro: [{ condition: 'globalVars.x === true', text: 'x' }] }));
    assert.ok(nofb.some((s) => /strings\.flipIntro/.test(s) && /would see no line/.test(s)), nofb.join('\n'));
    const hide = lint(withStrings({ habitLine: [{ condition: 'globalVars.x === true', text: 'x' }] }));
    assert.ok(!hide.some((s) => /strings\.habitLine.*would see no line/.test(s)), hide.join('\n'));
    const ok = lint(withStrings({ flipDefenderLine: [{ condition: 'globalVars.x === true', text: 'x' }, { text: 'y' }] }));
    assert.ok(!ok.some((s) => /strings\.flipDefenderLine/.test(s) && !/not declared/.test(s)), ok.join('\n'));
});

test('schema: the array form is accepted on the copy keys; an entry without text is rejected', { skip }, () => {
    const good = schemaErrors(withStrings({ flipDefenderLine: COND, voicePanel: COND, habitLine: COND, mondayCard: COND }));
    assert.deepEqual(good.filter((e) => /strings/.test(e)), []);
    const bad = schemaErrors(withStrings({ flipDefenderLine: [{ condition: 'globalVars.x' }] }));
    assert.ok(bad.some((e) => /flipDefenderLine/.test(e)), JSON.stringify(bad));
});

// ---- E2b: episode.endAfter ----
const withEp = (extra) => { const j = JSON.parse(JSON.stringify(fx)); Object.assign(j.social.awarenessEpisode, extra); return j; };

test('validator and schema: endAfter needs a line and a global; an undeclared global warns', { skip }, () => {
    const decl = Object.keys(fx.globalVariables || {})[0] || null;
    const bad = lint(withEp({ endAfter: [{ global: 'no_such_global', line: '' }] }));
    assert.ok(bad.some((s) => /endAfter\[0\]\.line is empty/.test(s)), bad.join('\n'));
    assert.ok(bad.some((s) => /endAfter\[0\]\.global 'no_such_global' is not declared/.test(s)));
    assert.ok(lint(withEp({ endAfter: [] })).some((s) => /endAfter must be a non-empty list/.test(s)));
    if (decl) assert.ok(!lint(withEp({ endAfter: [{ global: decl, line: 'A word at the desk first.' }] })).some((s) => /endAfter/.test(s)));
    assert.deepEqual(schemaErrors(withEp({ endAfter: [{ global: 'g_x', line: 'A word at the desk first.' }] })).filter((e) => /endAfter/.test(e)), []);
    assert.ok(schemaErrors(withEp({ endAfter: [{ global: 'g_x' }] })).some((e) => /endAfter/.test(e)));
});

test('n-B2: an endAfter global that is declared but never set warns; a setGlobal mapping clears it', { skip }, () => {
    const j = withEp({ endAfter: [{ global: 'desk_word', line: 'A word at the desk first.' }] });
    j.globalVariables = { ...(j.globalVariables || {}), desk_word: false };
    assert.ok(lint(j).some((s) => /endAfter\[0\]\.global 'desk_word' is declared but nothing sets it/.test(s)));
    const room = Object.values(j.rooms)[0];
    room.eventMappings = [...(room.eventMappings || []), { eventPattern: 'npc_used:x', setGlobal: { desk_word: true } }];
    assert.ok(!lint(j).some((s) => /desk_word/.test(s)));
});

test('n-B3: briefCards and defendIntro lists are left alone by the resolver', () => {
    const s = { briefCards: [{ text: 'a' }, { text: 'b' }], defendIntro: [{ text: 'c' }], other: [{ text: 'd' }] };
    const out = resolveCopyStrings(s, {});
    assert.equal(out.briefCards, s.briefCards);
    assert.equal(out.defendIntro, s.defendIntro);
    assert.equal(out.other, 'd');
});
