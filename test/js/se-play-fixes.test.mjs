// Fixes from a live play of SE-C: the verdict says what pressure did to a rushed person (Jo), a
// partly right form row names the field, and a padlock that scores nothing carries a neutral mark.
//
// Run with: node test/js/se-play-fixes.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, cpSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const scenario = JSON.parse(readFileSync(join(here, '../../scenarios/test_se_reactions/scenario.json.erb'), 'utf8'));
const social = scenario.social;

// The real files, copied into an ESM folder so the builder can be loaded in jsdom.
const dir = mkdtempSync(join(tmpdir(), 'se-play-'));
cpSync(js, dir, { recursive: true });
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'https://game.example/break_escape/games/1' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
window.gameState = { globalVariables: {} };
window.gameScenario = { social };
const load = (rel) => import(pathToFileURL(join(dir, rel)));
const { evaluateMessage } = await load('systems/phish-rules.js');
const { renderChecklist } = await load('minigames/mail-client/mail-bridge.js');
const { scorePage } = await load('minigames/landing-page-builder/landing-page-model.js');
const { LandingPageBuilderMinigame } = await load('minigames/landing-page-builder/landing-page-builder-minigame.js');

// ------------------------------------------------------------- the pressure row

const HELPED = '✓ The hurry helped: with a deadline close, people act before they check';
const ANYWAY = '✓ You hurried them, but the details were right, so it would have worked anyway';
const CALM = '✓ No hurry needed: the details were enough to convince them';

const levelled = (urgency) => ({
    part: 'pretext', text: '{document} {bay}', urgency,
    slots: [{ id: 'document', type: 'document' }, { id: 'bay', type: 'place' }]
});
const templates = { ...social.templates, t_low: levelled('low'), t_medium: levelled('medium'), t_high: levelled('high') };
const ctx = { accounts: social.mailClient.accounts, people: social.people, templates, payloadKit: social.mailClient.payloadKit };
const person = (id) => social.phishTargets.find((t) => t.id === id);

function send(target, urgency, details) {
    return evaluateMessage(target, {
        fromAccount: 'agency', to: 'x', subject: 's_parking',
        headerFrom: { name: 'facilities_full', address: 'facilities_address' },
        templates: { from: 'from_named', greeting: 'greet_generic', pretext: `t_${urgency}`, ask: 'ask_fill' },
        slots: {
            sender_name: 'facilities_full', sender_address: 'facilities_address',
            document: details >= 1 ? 'parking_form' : 'generic_doc', bay: details >= 2 ? 'jo_bay_14' : 'generic_bay'
        }
    }, ctx);
}
const urgencyRow = (r) => r.factors.find((f) => f.id === 'urgencyCalibrated');
/** The rows the player reads on the verdict panel. */
const shown = (r, target) => Array.from(renderChecklist(r, target).querySelectorAll('.mail-check-text, .mail-checklist-advisory'),
    (n) => n.textContent);
const mark = (line) => line.replace(/^✓ /, '');

for (const [name, urgency, details, line] of [
    ['high urgency stood in for a detail', 'high', 1, HELPED],
    ['high urgency, every detail right', 'high', 2, ANYWAY],
    ['low urgency', 'low', 2, CALM]
]) {
    test(`rushed, landed, ${name}: the verdict shows its line`, () => {
        const jo = person('jo_mail');
        const r = send(jo, urgency, details);
        assert.equal(r.landed, true);
        assert.equal(urgencyRow(r).mode, 'advisory');
        assert.equal(urgencyRow(r).line, line);
        assert.ok(shown(r, jo).includes(mark(line)), shown(r, jo).join(' | '));
    });
}

test('rushed: medium urgency and a missed send add no line to the verdict', () => {
    const jo = person('jo_mail');
    for (const r of [send(jo, 'medium', 2), send(jo, 'high', 0), send(jo, 'low', 1)]) {
        assert.ok(!shown(r, jo).some((l) => /hurr|pressure|rush/i.test(l)), shown(r, jo).join(' | '));
    }
});

test('rushed: the row changes nothing else', () => {
    const jo = person('jo_mail');
    const { rushed: _, ...urgency } = jo.urgency;
    const plain = send({ ...jo, urgency }, 'high', 2);
    const r = send(jo, 'high', 2);
    assert.deepEqual(r.factors.filter((f) => f.id !== 'urgencyCalibrated'), plain.factors);
    for (const k of ['landed', 'open', 'firstFail', 'failCount', 'tells']) assert.deepEqual(r[k], plain[k], k);
});

test("rushed: a mission's own pass string wins", () => {
    const jo = { ...person('jo_mail'), factorStrings: { urgencyCalibrated: { pass: '✓ Our own line' } } };
    assert.equal(urgencyRow(send(jo, 'high', 1)).line, '✓ Our own line');
});

test('not rushed: no new row', () => {
    const dana = person('dana_mail');
    for (const urgency of ['low', 'high']) {
        const r = send(dana, urgency, 2);
        assert.equal(r.landed, true);
        assert.equal(urgencyRow(r), undefined);
        assert.ok(!shown(r, dana).some((l) => /hurr|pressure/i.test(l)));
    }
});

// ------------------------------------------------------------- the sign-in page

const page = social.landingPages.find((p) => p.id === 'ivy_rota_page');
const choices = (over) => ({
    brand: 'kestrel_rota', purpose: 'p_rota', domainId: 'd_rota_real', logo: 'crisp', wording: null,
    fields: ['email', 'password'], padlock: true, ...over
});
const row = (c, id, def = page) => scorePage(def, c, def.targets.ivy_mail).factors.find((f) => f.id === id);

test('a partly right form row names the missing or extra field as the builder does', () => {
    assert.equal(row(choices({ fields: ['email'] }), 'form').line,
        '~ Form: the real sign-in also asks for something this one leaves out: Password.');
    assert.equal(row(choices({ fields: [] }), 'form').line,
        '~ Form: the real sign-in also asks for something this one leaves out: Email and Password.');
    assert.equal(row(choices({ fields: ['email', 'password', 'one_time_code'] }), 'form').line,
        '~ Form: asks for a field the real sign-in does not use: One-time code.');
});

test('names that do not fit: the first and "and more"; a page\'s own labels are used', () => {
    const long = { ...page, fieldLabels: { email: 'Your work email address', password: 'Your rota system password' } };
    assert.equal(row(choices({ fields: [] }), 'form', long).line,
        '~ Form: the real sign-in also asks for something this one leaves out: Your work email address and more.');
});

test('a padlock that scores 0 has a neutral mark; the data keeps pass and 0', () => {
    const f = row(choices({}), 'padlock');
    assert.equal(f.result, 'pass');
    assert.equal(f.points, 0);
    assert.equal(f.line, 'Padlock: shown. It makes no difference here: fake pages can show one too.');

    const panel = (scored) => LandingPageBuilderMinigame.prototype._scorePanel.call({
        scored, pageDef: page, _targetCfg: () => page.targets.ivy_mail, _stale: () => false,
        _logoUnavailable: () => false, _isFakeCheck: () => false
    }).querySelector('[data-factor="padlock"]');
    const zero = panel(scorePage(page, choices({}), page.targets.ivy_mail));
    assert.ok(zero.classList.contains('is-neutral'));
    assert.equal(zero.querySelector('.lpb-check-word').textContent, 'Note');
    // A padlock that does score keeps its green Pass.
    const scoring = { ...page, points: {} };
    const paid = panel(scorePage(scoring, choices({}), scoring.targets.ivy_mail));
    assert.ok(paid.classList.contains('is-pass'));
    assert.equal(paid.querySelector('.lpb-check-word').textContent, 'Pass');
});
