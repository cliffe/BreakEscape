// CA R5 Act, Watch, Haul, Trace: the flip's optional haul block (episode.flipHaul).
// Real flip module in jsdom, plus the validator and schema through ruby.
// Run with: node --test test/js/ca-flip-haul.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const js = join(root, 'public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'ca-flip-haul-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of [
    'minigames/episode-runner/flip-view.js', 'utils/global-condition.js',
    'minigames/inbox-triage/triage-flags.js', 'minigames/inbox-triage/triage-kinds.js', 'minigames/inbox-triage/triage-callback.js',
    'minigames/landing-page-builder/landing-page-render.js', 'minigames/landing-page-builder/landing-page-model.js', 'minigames/inbox-triage/triage-scoring.js',
    'minigames/mail-client/mail-reader.js', 'minigames/mail-client/mail-data.js', 'utils/display-dashes.js', 'ui/influence-bar.js',
    'systems/social-influence.js', 'systems/phish-rules.js', 'systems/global-writer.js', 'utils/escape-html.js', 'utils/author-html.js'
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
const { renderFlipView, haulRows } = await import(pathToFileURL(join(dir, 'minigames/episode-runner/flip-view.js')));

const sent = { id: 's', kind: 'email', playerSent: true, from: { name: 'A', address: 'a@x.example' }, to: 'b@x.example', subject: 'Hi', time: '09:00', body: 'Body', links: [], attachments: [], truth: { isPhish: true, flags: ['senderTrust'] } };
const HAUL = [
    { condition: 'globalVars.clicked === true', label: 'Sign-ins captured', value: 'Two staff typed their details.', next: 'Next you would try them on the VPN.' },
    { label: [{ condition: 'globalVars.clicked === true', text: 'Reach' }, { text: 'Reach (so far)' }], value: 'One mailbox.' },
    { condition: 'globalVars.x === true', label: 'Hidden', value: 'Not for this run.' }
];
const flip = (props) => {
    document.body.textContent = '';
    const h = document.createElement('div');
    document.body.appendChild(h);
    const view = renderFlipView(h, { message: sent, onContinue() {}, ...props });
    return { h, view };
};

test('haulRows keeps the rows whose condition holds and resolves copy lists', () => {
    const rows = haulRows(HAUL, { clicked: true });
    assert.deepEqual(rows.map((r) => r.label), ['Sign-ins captured', 'Reach']);
    assert.equal(rows[0].next, 'Next you would try them on the VPN.');
    assert.equal('next' in rows[1], false);
    assert.deepEqual(haulRows(HAUL, {}).map((r) => r.label), ['Reach (so far)']);
    assert.deepEqual(haulRows(null, {}), []);
    assert.deepEqual(haulRows([{ label: '', value: 'x' }, { label: 'a' }, 'junk', { condition: 'not a condition', label: 'a', value: 'b' }], {}), []);
});

test('the flip draws the haul before the victim aftermath and the defender line', () => {
    const { h, view } = flip({ haul: HAUL, globals: { clicked: true }, aftermath: { items: [{ id: 'a1', kind: 'email', to: 't@x.example', subject: 'Re: hi' }] } });
    const sec = h.querySelector('.aw-flip-haul');
    assert.ok(sec);
    assert.equal(sec.querySelectorAll('.aw-haul-row').length, 2);
    assert.match(sec.textContent, /Two staff typed their details/);
    assert.match(sec.querySelector('.aw-haul-next').textContent, /VPN/);
    const order = [...h.querySelectorAll('.aw-flip-haul, .aw-flip-aftermath, .aw-defender-line')].map((n) => n.className.split(' ')[0]);
    assert.deepEqual(order, ['aw-flip-haul', 'aw-flip-aftermath', 'aw-defender-line']);
    assert.ok(view.getState().parts.includes('haul'));
    assert.equal(view.getState().haul, 2);
    assert.equal(sec.querySelector('h3').textContent, 'What you walked away with');
});

test('no row holds, or a missed or no-send flip: no haul block', () => {
    assert.equal(flip({ haul: [HAUL[2]], globals: {} }).h.querySelector('.aw-flip-haul'), null);
    assert.equal(flip({ message: null, haul: HAUL, globals: { clicked: true } }).h.querySelector('.aw-flip-haul'), null, 'nothing replayed');
    assert.equal(flip({ missed: true, haul: HAUL, globals: { clicked: true } }).h.querySelector('.aw-flip-haul'), null);
    assert.equal(flip({ landedNoTells: true, haul: HAUL, globals: { clicked: true } }).h.querySelector('.aw-flip-haul'), null);
    assert.equal(flip({ globals: { clicked: true } }).h.querySelector('.aw-flip-haul'), null, 'no haul authored');
});

test('a montage flip draws the haul right after the intro, above the beat cards, and the defender line last', () => {
    document.body.textContent = '';
    const h = document.createElement('div');
    document.body.appendChild(h);
    const beats = [{ id: 'b1', situation: 'A prompt.', optionId: 'o', taken: true, safe: false, line: 'It waited.' }];
    const view = renderFlipView(h, { montage: true, beats, flipBeat: 'b1', haul: HAUL, globals: { clicked: true }, strings: { flipDefenderLine: 'Defender.' }, onContinue() {} });
    const order = [...h.querySelectorAll('.aw-montage-intro, .aw-montage, .aw-flip-haul, .aw-defender-line')].map((n) => (n.classList.contains('aw-montage-intro') ? 'aw-montage-intro' : n.className.split(' ')[0]));
    assert.deepEqual(order, ['aw-montage-intro', 'aw-flip-haul', 'aw-montage', 'aw-defender-line']);
    assert.deepEqual(view.getState().parts, ['haul', 'montage']);
});

test('the heading can be authored, and text goes in as text', () => {
    const { h } = flip({ strings: { flipHaulHeading: 'Your take' }, haul: [{ label: '<b>x</b>', value: '<i>y</i>' }], globals: {} });
    assert.equal(h.querySelector('.aw-flip-haul h3').textContent, 'Your take');
    assert.equal(h.querySelector('.aw-haul-label').textContent, '<b>x</b>');
    assert.equal(h.querySelector('.aw-flip-haul b'), null);
});

// ---- validator and schema ----
const ruby = spawnSync('ruby', ['--version']);
const skip = ruby.status !== 0 && 'ruby not found';
const env = { ...process.env, LANG: 'C.UTF-8' };
const fx = JSON.parse(readFileSync(join(root, 'test/js/fixtures/social_awareness/clean_full.json'), 'utf8'));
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
const withEp = (extra) => { const j = JSON.parse(JSON.stringify(fx)); Object.assign(j.social.awarenessEpisode, extra); return j; };
const decl = Object.keys(fx.globalVariables || {})[0];

test('validator: flipHaul needs a list, a label and a value, a readable condition and declared globals', { skip }, () => {
    assert.ok(lint(withEp({ flipHaul: [] })).some((s) => /flipHaul must be a non-empty list/.test(s)));
    const bad = lint(withEp({ flipHaul: [{ label: '', value: 'x' }, { label: 'a', value: ' ' }, { condition: 'foo bar', label: 'a', value: 'b' }, { condition: 'globalVars.no_such_global', label: 'a', value: 'b', next: '' }, 'junk'] }));
    assert.ok(bad.some((s) => /flipHaul\[0\]\.label is empty/.test(s)), bad.join('\n'));
    assert.ok(bad.some((s) => /flipHaul\[1\]\.value is empty/.test(s)));
    assert.ok(bad.some((s) => /flipHaul\[2\]\.condition/.test(s)));
    assert.ok(bad.some((s) => /flipHaul\[3\]\.condition reads globalVars\.no_such_global/.test(s)));
    assert.ok(bad.some((s) => /flipHaul\[3\]\.next is empty/.test(s)));
    assert.ok(bad.some((s) => /flipHaul\[4\] must be an object/.test(s)));
    if (decl) {
        const ok = lint(withEp({ flipHaul: [{ condition: `globalVars.${decl}`, label: 'Sign-ins', value: 'Two.', next: [{ text: 'Try the VPN.' }] }] }));
        assert.ok(!ok.some((s) => /flipHaul/.test(s)), ok.join('\n'));
    }
});

test('schema: flipHaul and flipHaulHeading accept strings and copy lists; a row without a value is rejected', { skip }, () => {
    const good = schemaErrors(withEp({ flipHaul: [{ condition: 'globalVars.a', label: 'L', value: [{ text: 'V' }], next: 'N' }] }));
    assert.deepEqual(good.filter((e) => /flipHaul/.test(e)), []);
    const j = withEp({ flipHaul: [{ label: 'L', value: 'V' }] });
    j.social.awarenessEpisode.strings = { ...(j.social.awarenessEpisode.strings || {}), flipHaulHeading: 'Your take' };
    assert.deepEqual(schemaErrors(j).filter((e) => /flipHaul/.test(e)), []);
    assert.ok(schemaErrors(withEp({ flipHaul: [{ label: 'L' }] })).some((e) => /flipHaul/.test(e)));
    assert.ok(schemaErrors(withEp({ flipHaul: [{ label: 'L', value: 'V', extra: 1 }] })).some((e) => /flipHaul/.test(e)));
});
