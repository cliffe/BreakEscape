// The friendly view's network map (layout B, DESIGN.md section 3): machines on a map, the chosen
// machine's target panel, the Run bar, the result box under the finding, the commands panel, and
// in an ask game nothing on screen (attributes included) that names a weak spot's kind before it is earned.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mount, loadFixture, settle, imp } from './support/network-view-harness.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const CSS = readFileSync(join(here, '../../public/break_escape/css/network-view-map.css'), 'utf8');
const { NO_FINDINGS_TEXT } = await imp('minigames/network-view/view-texts.js');
const { CLASS_WORDS } = await imp('minigames/network-view/attack-words.js');
const { DETAILS_KEY, badgeOf, nextStep } = await imp('minigames/network-view/network-view-map.js');

// JSDOM with no URL has no storage: a plain one, so "remembered" can be seen
const store = new Map();
Object.defineProperty(window, 'localStorage', {
    configurable: true,
    value: {
        getItem: (k) => (store.has(k) ? store.get(k) : null),
        setItem: (k, v) => { store.set(k, String(v)); },
        removeItem: (k) => { store.delete(k); }
    }
});

const root = (h) => h.view().container;
const click = async (h, selector) => {
    const el = root(h).querySelector(selector);
    assert.ok(el, `no ${selector}`);
    el.click();
    await settle();
};

/** An ask game: the server's mode, and every finding's kind still hidden (the class is kept, to prove the client masks it). */
function askGame() {
    const body = loadFixture('techniques');
    body.techniqueHints = 'ask';
    for (const h of body.footholds[0].hosts) for (const f of h.findings || []) f.kindHidden = true;
    return body;
}

test('the map: one node per machine, each with a picture and a badge; the first is chosen and only its panel shows', async () => {
    const h = await mount(loadFixture('techniques'));
    const nodes = [...root(h).querySelectorAll('.nv-map .nv-node')];
    assert.equal(nodes.length, 2);
    for (const n of nodes) {
        assert.ok(n.querySelector('.nv-pic'), 'a picture');
        assert.ok(n.querySelector('.nv-badge'), 'a badge');
        assert.equal(n.querySelector('img'), null, 'no game art on the map');
    }
    assert.ok(nodes[0].classList.contains('nv-node-chosen'));
    assert.equal(nodes[0].querySelector('[data-choose]').getAttribute('aria-pressed'), 'true');
    const shown = [...root(h).querySelectorAll('.nv-panel')].filter(p => !p.hidden);
    assert.deepEqual(shown.map(p => p.dataset.panelHost), ['web']);
    assert.equal(root(h).querySelectorAll('[data-techniques]').length, 1, 'only the chosen panel carries the Run hook');
    h.end();
});

test('choosing another machine shows its panel, opens it on phones, and moves the Run hook', async () => {
    const h = await mount(loadFixture('techniques'));
    await click(h, '[data-choose="web01"]');
    const shown = [...root(h).querySelectorAll('.nv-panel')].filter(p => !p.hidden);
    assert.deepEqual(shown.map(p => p.dataset.panelHost), ['web01']);
    assert.equal(root(h).querySelector('.nv-layout').dataset.panelOpen, 'true');
    assert.equal(root(h).querySelector('[data-techniques]').closest('[data-panel-host]').dataset.panelHost, 'web01');
    await click(h, '[data-panel-host="web01"] [data-back]');
    assert.equal(root(h).querySelector('.nv-layout').dataset.panelOpen, 'false');
    h.end();
});

test('choosing a machine not yet scanned sends its scan', async () => {
    const h = await mount(loadFixture('swept_hosts'));
    const unscanned = [...root(h).querySelectorAll('[data-choose]')].find(b => b.closest('.nv-node').dataset.state === 'new');
    assert.ok(unscanned, 'a new machine on the map');
    unscanned.click();
    await settle();
    assert.ok(h.calls.some(c => c[0] === 'scan'), JSON.stringify(h.calls));
    h.end();
});

test('badges: scanned, weak spot found; nothing for a machine there is no way to scan', () => {
    assert.equal(badgeOf({ kind: 'pc', scanned: false }, null), null);
    assert.equal(badgeOf({ kind: 'device', scanned: true, services: [{ name: 'web' }], findings: [] }, null), 'scanned');
    assert.equal(badgeOf({ kind: 'device', scanned: true, services: [{ name: 'web' }], findings: [{ id: 'a', alias: 'f1', status: 'confirmed' }] }, null), 'weak');
});

test('the Next line says what to do and never names a kind or an attack', async () => {
    const h = await mount(askGame());
    const next = root(h).querySelector('.nv-panel:not([hidden]) .nv-next').textContent;
    assert.match(next, /\S/);
    for (const w of Object.values(CLASS_WORDS)) assert.ok(!next.includes(w), w);
    for (const t of ['Phishing', 'Text message']) assert.ok(!next.includes(t), t);
    assert.equal(typeof nextStep, 'function');
    h.end();
});

test('the Run bar: disabled until an attack is picked, then names it and its weak spot', async () => {
    const h = await mount(loadFixture('techniques'));
    const run = () => root(h).querySelector('[data-techniques] [data-action="use"]');
    assert.equal(run().disabled, true);
    await click(h, '[data-finding="f1"] [data-technique="phish"] [data-action="select-technique"]');
    assert.equal(run().disabled, false);
    assert.equal(root(h).querySelector("[data-techniques] .nv-runbar-pick").textContent, "Phishing note on Web gateway");
    h.end();
});

test('a refused Run leaves a red result box under the finding, which stays through a redraw', async () => {
    const h = await mount(loadFixture('techniques'));
    await click(h, '[data-finding="f1"] [data-technique="phish"] [data-action="select-technique"]');
    await click(h, '[data-techniques] [data-action="use"]');
    const box = () => root(h).querySelector('[data-finding="f1"] .nv-result');
    assert.ok(box(), 'a result box');
    assert.equal(box().dataset.result, 'fail');
    assert.match(box().textContent, /\S/);
    const reason = box().querySelector('.nv-result-line').textContent;
    const panel = root(h).querySelector('.nv-panel:not([hidden])');
    assert.equal(panel.textContent.split(reason).length - 1, 1, 'the reason is said once, in the box');
    assert.equal(panel.querySelector('.nv-runbar').textContent.includes(reason), false);
    await click(h, '[data-choose="web01"]');
    await click(h, '[data-choose="web"]');
    assert.ok(box(), 'kept after a redraw');
    h.end();
});

test('the commands panel: hidden at first, the choice remembered, lines drawn as text', async () => {
    store.clear();
    let h = await mount(loadFixture('techniques'));
    const box = () => root(h).querySelector('.nv-details');
    assert.ok(box(), 'there is a panel on an ops view');
    assert.equal(box().hidden, false);
    assert.equal(box().querySelector('.nv-details-log').hidden, true, 'its log is hidden at first');
    assert.equal(box().querySelector('[data-details-toggle]').getAttribute('aria-expanded'), 'false');
    await click(h, '[data-details-toggle]');
    assert.equal(box().querySelector('.nv-details-log').hidden, false);
    assert.equal(store.get(DETAILS_KEY), 'open');
    h.end();
    h = await mount(loadFixture('techniques'));
    assert.equal(box().querySelector('.nv-details-log').hidden, false, 'remembered open');
    assert.equal(box().querySelector('.nv-details-log script'), null);
    await click(h, '[data-details-toggle]');
    assert.equal(store.get(DETAILS_KEY), 'closed');
    h.end();
    store.clear();
});

test('a view with no ops: no commands panel, no attacks, no Run bar', async () => {
    const h = await mount(loadFixture('plain'));
    const box = root(h).querySelector('.nv-details');
    assert.ok(!box || box.hidden, 'no commands panel');
    assert.equal(root(h).querySelectorAll('.nv-attacks, .nv-runbar').length, 0);
    h.end();
});

test('ASK GAME: before any Run nothing in the DOM, attributes included, names a weak spot\'s kind', async () => {
    const h = await mount(askGame());
    const body = askGame();
    const checkAll = (when) => {
        const html = document.body.innerHTML;
        for (const [id, word] of Object.entries(CLASS_WORDS)) {
            assert.ok(!html.includes(word), `${when}: class word "${word}"`);
            assert.ok(!html.includes(id), `${when}: class id "${id}"`);
        }
        assert.ok(!html.includes('worksOn'), `${when}: worksOn`);
        assert.equal(document.querySelectorAll('.nv-attack-fit').length, 0, `${when}: a fit mark`);
        // The attacks are listed in the server's order, not with the fitting one first
        const names = [...document.querySelectorAll('[data-finding="f1"] .nv-attack-name')].map(e => e.textContent);
        assert.deepEqual(names, Object.values(body.techniques).map(t => t.name), `${when}: order`);
    };
    checkAll('at first');
    await click(h, '[data-choose="web01"]');
    checkAll('after choosing another machine');
    await click(h, '[data-choose="web"]');
    await click(h, '[data-finding="f1"] [data-technique="phish_sms"] [data-action="select-technique"]');
    checkAll('after a pick');
    await click(h, '[data-details-toggle]');
    checkAll('with the commands panel open');
    store.clear();
    h.end();
});

test('CSS: square corners, 2px lines, sticky Run bar, phone slide-over with Back, 44px targets, reduced motion', () => {
    assert.doesNotMatch(CSS, /border-radius:\s*[1-9]/);
    assert.match(CSS, /\.nv-runbar \{[^}]*position: sticky;[^}]*bottom: 0;/);
    const phone = CSS.slice(CSS.indexOf('@media (max-width: 600px) and (min-height: 500.02px)'));
    assert.match(phone, /\.nv-target \{[^}]*position: absolute;[^}]*transform: translateX/);
    assert.match(phone, /\[data-panel-open="true"\] \.nv-target \{[^}]*transform: none;/);
    assert.match(phone, /\.nv-back \{[^}]*display: inline-flex;/);
    assert.match(CSS, /\.nv-back \{\s*display: none;/);
    for (const sel of ['.nv-node-btn {', '.nv-run {', '.nv-attack-pick {']) {
        const at = CSS.indexOf(sel);
        assert.ok(at >= 0, sel);
        assert.match(CSS.slice(at, CSS.indexOf('}', at)), /min-height: 44px;/, sel);
    }
    assert.match(CSS, /@media \(prefers-reduced-motion: reduce\) \{[^@]*transition: none;/);
    for (const m of CSS.matchAll(/font-size:\s*(\d+)px/g)) assert.equal(Number(m[1]) % 16, 0, `font-size ${m[1]}px`);
});

test('a machine\'s panel is named by its title text, with no attribute holding a name', async () => {
    const h = await mount(loadFixture('techniques'));
    for (const panel of root(h).querySelectorAll('.nv-panel[data-panel-host]')) {
        assert.equal(panel.hasAttribute('aria-label'), false);
        const title = panel.querySelector(`#${panel.getAttribute('aria-labelledby')}`);
        assert.ok(title?.textContent.trim(), 'the title it points at has text');
    }
    h.end();
});

test('Look for weak spots turns into the quiet Look again once a service has findings', async () => {
    const h = await mount(loadFixture('techniques'));
    const check = root(h).querySelector('[data-panel-host="web"] [data-service] .network-check');
    assert.ok(check, 'a check button');
    assert.equal(check.textContent, 'Look again');
    assert.ok(check.classList.contains('nv-quiet'));
    h.end();
});

test('the commands X shows only while open, closes the panel and is remembered', async () => {
    store.clear();
    const h = await mount(loadFixture('techniques'));
    const close = () => root(h).querySelector('[data-details-close]');
    assert.equal(close().hidden, true);
    await click(h, '[data-details-toggle]');
    assert.equal(close().hidden, false);
    await click(h, '[data-details-close]');
    assert.equal(root(h).querySelector('.nv-details-log').hidden, true);
    assert.equal(close().hidden, true);
    assert.equal(store.get(DETAILS_KEY), 'closed');
    h.end();
    store.clear();
});

test('picking an attack brings its weak spot to the top of the panel, and each column keeps its scroll', async () => {
    const h = await mount(loadFixture('techniques'));
    const proto = window.HTMLElement.prototype;
    const real = proto.getBoundingClientRect;
    proto.getBoundingClientRect = function () {
        return { top: this.matches?.('[data-finding]') ? 240 : 40, bottom: 0, height: 0, left: 0, right: 0, width: 0 };
    };
    try {
        root(h).querySelector('.nv-map').scrollTop = 30;
        await click(h, '[data-finding="f1"] [data-technique="phish"] [data-action="select-technique"]');
        assert.equal(root(h).querySelector('.nv-target').scrollTop, 196, 'the finding at the top of the panel');
        assert.equal(root(h).querySelector('.nv-map').scrollTop, 30, 'the map kept where it was');
    } finally {
        proto.getBoundingClientRect = real;
    }
    h.end();
});

test('CSS: Test shares the tags\' line, Scan comes first, and the upright title never breaks inside a word', () => {
    assert.match(CSS, /\.nv-target \.network-finding > \.network-finding-head,\s*\.nv-target \.network-finding > \.network-confirm \{\s*flex: 0 1 auto;/);
    assert.match(CSS, /\.network-row-control > \.network-scan \{\s*order: -1;/);
    assert.match(CSS, /\.console-title \{[^}]*overflow-wrap: normal;/);
});

// Keyboard: a redraw must leave focus where the player pressed, never drop it on the page
const press = async (h, selector) => {
    const el = root(h).querySelector(selector);
    assert.ok(el, `no ${selector}`);
    el.focus();
    el.click();
    await settle();
};
const PHISH = '[data-finding="f1"] [data-technique="phish"] [data-action="select-technique"]';

test('focus stays on the attack after picking it', async () => {
    const h = await mount(loadFixture('techniques'));
    await press(h, PHISH);
    assert.equal(document.activeElement, root(h).querySelector(PHISH));
    h.end();
});

test('focus stays by the finding\'s attacks after the hint', async () => {
    const h = await mount(askGame());
    window.ApiClient.network = async (id, { hint } = {}) => {
        const body = askGame();
        if (hint) for (const host of body.footholds[0].hosts) for (const f of host.findings || []) if (f.id === hint) f.fits = ['phish'];
        return body;
    };
    await press(h, '[data-finding="f1"] [data-hint]');
    assert.equal(root(h).querySelector('[data-finding="f1"] [data-hint]'), null);
    const at = document.activeElement;
    assert.ok(at.classList.contains('nv-attack-pick') && at.closest('[data-finding="f1"]'), at.outerHTML.slice(0, 120));
    h.end();
});

test('a hint with no reply says so by the attacks, not as a failed Run, and can be asked again', async () => {
    const h = await mount(askGame());
    window.ApiClient.network = async () => { throw new Error('offline'); };
    await press(h, '[data-finding="f1"] [data-hint]');
    const finding = root(h).querySelector('[data-finding="f1"]');
    assert.match(finding.querySelector('.network-ask-reason').textContent, /\S/);
    assert.equal(finding.querySelector('.nv-result'), null);
    assert.equal(document.activeElement, finding.querySelector('[data-hint]'));
    h.end();
});

test('focus moves to a found machine after a sweep', async () => {
    const body = loadFixture('techniques');
    const [net] = body.footholds[0].networks;
    const found = net.hosts;
    net.hosts = []; net.swept = false; body.footholds[0].hosts = [];
    const h = await mount(body);
    window.ApiClient.networkScan = async () => {
        net.hosts = found; net.swept = true; body.footholds[0].hosts = found;
        return { success: true, network: { id: net.id, swept: true, hosts: found } };
    };
    await press(h, '[data-action="sweep"]');
    assert.equal(root(h).querySelector('[data-action="sweep"]'), null);
    const at = document.activeElement;
    assert.ok(root(h).contains(at) && at !== root(h), 'focus is kept in the view');
    assert.ok(at.closest('[data-host-id], [data-panel-host], [data-choose]'), at.outerHTML.slice(0, 120));
    h.end();
});

test('the bridge\'s attack selector is the one under the picked finding', async () => {
    const h = await mount(loadFixture('techniques'));
    await click(h, '[data-choose="web01"]');
    await click(h, '[data-finding="f10"] [data-action="select-finding"]');
    await click(h, '[data-finding="f10"] [data-more]');
    const card = h.view().getTestState().techniques.find(t => t.id === 'phish');
    assert.ok(card.select.startsWith('[data-finding="f10"] '), card.select);
    await click(h, card.select);
    assert.equal(h.view().getTestState().selectedFinding, 'f10');
    h.end();
});

test('ASK GAME: a wrong pick that opens the kind of weak spot shows it on the map', async () => {
    const h = await mount(askGame());
    window.ApiClient.networkTechnique = async () => ({ success: false, reason: 'wrong_class', kindShown: true });
    const word = () => root(h).querySelector('[data-finding="f1"] .network-finding-class')?.textContent;
    assert.equal(word(), undefined);
    await click(h, PHISH);
    await click(h, '[data-techniques] [data-action="use"]');
    assert.ok(Object.values(CLASS_WORDS).includes(word()), String(word()));
    h.end();
});

test('a pick on another finding moves the pick, and Run acts on the finding the Run bar names', async () => {
    const h = await mount(loadFixture('techniques'));
    const bar = () => root(h).querySelector('[data-techniques] .nv-runbar-pick').textContent;
    await click(h, PHISH);
    await click(h, '[data-choose="web01"]');
    // f10 is of another kind than this card, so it waits behind "Show N more"
    await click(h, '[data-finding="f10"] [data-more]');
    await click(h, '[data-finding="f10"] [data-technique="phish"] [data-action="select-technique"]');
    assert.equal(root(h).querySelector(PHISH).getAttribute('aria-pressed'), 'false');
    assert.equal(bar(), "Phishing note on Web gateway two");
    assert.equal(root(h).querySelector("[data-finding=\"f10\"]").dataset.selected, "true");
    await click(h, '[data-choose="web"]');
    assert.equal(root(h).querySelector('[data-techniques] [data-action="use"]').disabled, true, 'the pick is not this machine\'s');
    await click(h, '[data-choose="web01"]');
    assert.equal(bar(), "Phishing note on Web gateway two");
    assert.equal(root(h).querySelector("[data-finding=\"f10\"]").dataset.selected, "true");
    await click(h, '[data-techniques] [data-action="use"]');
    assert.deepEqual(h.calls.filter(c => c[0] === 'technique').map(c => c[2].findingId), ['web01.web.old_banner']);
    h.end();
});

test('the commands panel is the console\'s own log: read-only, followed live, gone when closed', async () => {
    store.clear();
    const h = await mount(loadFixture('techniques'), { params: { skin: 'gui' } });
    const panel = () => root(h).querySelector('.nv-details .network-term-logpanel');
    const F = await imp('minigames/network-view/terminal-format.js');
    assert.equal(panel(), null, 'nothing drawn while hidden');
    await click(h, '[data-details-toggle]');
    const rows = () => panel().querySelectorAll('.network-term-line-out').length;
    const id = loadFixture('techniques').footholds[0].id;
    assert.ok(panel(), 'the log panel');
    assert.equal(panel().getAttribute('role'), 'log');
    assert.equal(panel().querySelector('input, button, textarea'), null, 'read-only');
    assert.equal(rows(), F.logFor(id).lines.length);
    F.appendLine(F.logFor(id), [{ text: 'a later <b>line</b>' }]);
    assert.equal(rows(), F.logFor(id).lines.length, 'follows the log');
    assert.ok(panel().textContent.includes('a later <b>line</b>'), 'as text');
    assert.equal(root(h).querySelector('[data-details-console]').hidden, false, 'a way to the full console');
    const old = panel();
    await click(h, '[data-details-close]');
    assert.equal(panel(), null);
    assert.equal(old.isConnected, false);
    await click(h, '[data-details-toggle]');
    await click(h, '[data-details-console]');
    assert.ok(root(h).querySelector('.network-term'), 'the full console');
    assert.equal(panel(), null, 'the map and its panel are gone');
    h.end();
    store.clear();
});

test('CSS: on a phone the open commands stay in the flow, over neither Run nor the result', () => {
    assert.doesNotMatch(CSS, /\.nv-details\[data-open="true"\] \{[^}]*position: absolute/);
    assert.match(CSS, /\.nv-details \.network-term-log \{\s*height: clamp\(60px, 16vh, 140px\);/);
});

test('a card never used says nothing about progress, whatever kind it is; a used one says where it has worked', async () => {
    const body = loadFixture('techniques');
    const cards = body.techniques;
    const [talk, other] = Object.keys(cards);
    Object.assign(cards[talk], { knackAt: 2, machines: [], worksOn: { class: 'talk' } });
    Object.assign(cards[other], { knackAt: 2, machines: [] });
    delete cards[other].knack;
    delete cards[talk].knack;
    let h = await mount(body);
    const lines = (id) => [...root(h).querySelectorAll(`[data-finding="f1"] [data-technique="${id}"] .network-technique-mastery`)].map(e => e.textContent);
    assert.deepEqual(lines(talk), []);
    assert.deepEqual(lines(other), []);
    h.end();
    cards[other].machines = [{ hostId: 'web01', name: 'WEB01' }];
    h = await mount(body);
    assert.deepEqual(lines(talk), []);
    assert.deepEqual(lines(other), ["Worked on: WEB01. One more machine and you'll have the knack: a check then confirms what it fits."]);
    h.end();
});

test('CSS: the map and the full console both take the whole window height, so the console log keeps its room', () => {
    const scene = readFileSync(join(here, '../../public/break_escape/js/minigames/network-view/network-view-minigame.js'), 'utf8');
    assert.match(scene, /static consoleWindowFill = true;/, 'the shared fill window (minigames-framework.css) gives both their height');
    assert.doesNotMatch(CSS, /\.console-window(?![\w-])/, 'no second copy of the window rules here');
});

test('a result left above the view is scrolled back down to, its first line showing', async () => {
    const h = await mount(loadFixture('techniques'));
    const renderer = h.view().renderer;
    const rect = (top, height) => () => ({ top, bottom: top + height, height });
    const box = { scrollTop: 200, getBoundingClientRect: rect(100, 300) };
    const said = { getBoundingClientRect: rect(40, 80) };
    const game = renderer.game;
    renderer.game = { querySelector: () => box };
    renderer.showResultBox({ querySelector: () => said });
    renderer.game = game;
    assert.equal(box.scrollTop, 140, 'up by the 60px it was above the view');
    h.end();
});

test('CSS: on an upright phone the panel head, with Back in it, is shown and stays at the top of the panel', () => {
    // It is hidden everywhere else: without the display here a phone had no way back to the list
    assert.match(CSS, /\.nv-target \.nv-panel-head \{\s*display: flex;\s*position: sticky;\s*top: 0;/);
});

test('CSS: the Console name of a finding (f1) is not shown on the map screen', () => {
    assert.match(CSS, /\.nv-target \.network-finding-head \.network-finding-alias \{\s*display: none;/);
    assert.equal(CSS.match(/network-finding-alias/g).length, 1, 'nothing shows it again');
});

test('CSS: on touch screens the landscape machine buttons are 44px', () => {
    assert.match(CSS, /\.nv-node-btn \{\s*min-height: 44px;\s*padding: 2px 8px;/);
});

test('a vulnerability a Test found: no jump when it is all in view, or when another machine was chosen', async () => {
    const h = await mount(loadFixture('techniques'));
    await click(h, '[data-choose="web01"]');
    const renderer = h.view().renderer;
    const el = root(h).querySelector('[data-finding="f10"]');
    const id = h.view().view.hosts?.flatMap(r => r.findings || []).find(f => f.alias === 'f10')?.id ?? 'web01.web.old_banner';
    const rect = (top, height) => () => ({ top, bottom: top + height, height });
    const box = root(h).querySelector('.nv-target');
    box.getBoundingClientRect = rect(100, 300);
    root(h).querySelector('[data-techniques]').getBoundingClientRect = rect(350, 50);
    for (const [top, chosen, moves] of [[150, true, false], [300, true, true], [90, true, true], [300, false, false]]) {
        if (!chosen) await click(h, '[data-choose="web"]');
        root(h).querySelector('[data-techniques]') && (root(h).querySelector('[data-techniques]').getBoundingClientRect = rect(350, 50));
        box.scrollTop = 40;
        el.getBoundingClientRect = rect(top, 100);
        assert.equal(renderer.showFinding(id), moves, `${top} ${chosen}`);
        assert.equal(box.scrollTop, moves ? 40 + top - 100 - 4 : 40);
    }
    h.end();
});

test('two vulnerabilities on one machine take the same attack: the Run bar says in words which one Run is for', async () => {
    const fx = loadFixture('techniques');
    for (const b of [fx.footholds[0], ...fx.footholds[0].networks]) {
        for (const r of b.hosts || []) if (r.id === 'web') r.findings.push({ ...structuredClone(r.findings[0]), id: 'web.web.second', alias: 'f2', summary: 'Another thing <b>here</b>.' });
    }
    const h = await mount(fx);
    const bar = () => root(h).querySelector('[data-techniques] .nv-runbar-pick').textContent;
    await click(h, '[data-choose="web"]');
    for (const [alias, words] of [['f1', 'Summary for f1.'], ['f2', 'Another thing <b>here</b>.']]) {
        const more = root(h).querySelector(`[data-finding="${alias}"] [data-more]`);
        if (more) await click(h, `[data-finding="${alias}"] [data-more]`);
        await click(h, `[data-finding="${alias}"] [data-technique="phish"] [data-action="select-technique"]`);
        assert.equal(bar(), `Phishing note on Web gateway: ${words}`);
        const pressed = [...root(h).querySelectorAll('.nv-panel [data-action="select-technique"][aria-pressed="true"], .nv-target [data-action="select-technique"][aria-pressed="true"]')];
        assert.equal(new Set(pressed).size, 1, 'one pressed attack');
        assert.ok(pressed[0].closest(`[data-finding="${alias}"]`), 'under the picked vulnerability');
    }
    h.end();
});

test('a win box too tall for the room keeps its Open button clear of the Run bar', async () => {
    const h = await mount(loadFixture('techniques'));
    const renderer = h.view().renderer;
    const rect = (top, height) => () => ({ top, bottom: top + height, height });
    const box = { scrollTop: 200, getBoundingClientRect: rect(100, 90) };
    const said = { getBoundingClientRect: rect(102, 124), querySelector: () => ({}) };
    const game = renderer.game;
    renderer.game = { querySelector: () => box };
    renderer.showResultBox({ querySelector: () => said });
    renderer.game = game;
    assert.equal(box.scrollTop, 240, 'the bottom of the box ends 4 above the floor at 190');
    h.end();
});

// What is on screen: the screen reader's own copy is not a second showing
const times = (h, sentence) => {
    const seen = root(h).cloneNode(true);
    for (const el of seen.querySelectorAll('.nv-sr-only')) el.remove();
    return seen.textContent.split(sentence).length - 1;
};

test('a refusal is said once, in the result box, not in the notice too', async () => {
    const h = await mount(loadFixture('techniques'));
    await click(h, '[data-finding="f1"] [data-technique="phish"] [data-action="select-technique"]');
    await click(h, '[data-techniques] [data-action="use"]');
    const line = root(h).querySelector('[data-finding="f1"] .nv-result-line').textContent;
    assert.equal(times(h, line.split('.')[0]), 1);
    assert.equal(root(h).querySelector('.network-view-notice').textContent, '');
    h.end();
});

test('what a Run got is said once, in the result box, not on the weak spot too', async () => {
    const h = await mount(loadFixture('techniques'));
    window.ApiClient.networkTechnique = async () => ({ success: true, grant: 'credential', keyringChanged: false });
    await click(h, '[data-finding="f1"] [data-technique="phish"] [data-action="select-technique"]');
    await click(h, '[data-techniques] [data-action="use"]');
    const { CREDENTIAL_GRANT_TEXT } = await imp('minigames/network-view/view-texts.js');
    assert.equal(times(h, CREDENTIAL_GRANT_TEXT), 1);
    assert.ok(root(h).querySelector('[data-finding="f1"] .nv-result').textContent.includes(CREDENTIAL_GRANT_TEXT));
    assert.ok(root(h).querySelector('[data-finding="f1"] .network-finding-worked'), 'the weak spot keeps what worked');
    h.end();
});

test('a compromised machine: bolts round its picture, flickering once when it happens and not when first seen', async () => {
    const { MapRenderer } = await imp('minigames/network-view/network-view-map.js');
    const row = (id, won) => ({ id, kind: 'pc', host: id, services: [], findings: [], ...(won ? { session: { via: 'technique' } } : {}) });
    window.gameState = { globalVariables: {} };
    const r = new MapRenderer({});
    const block = (...rows) => [{ block: null, own: true, rows, down: false }];
    r.view = {};
    r.noteOwned(block(row('old', true), row('new', false)));
    r.noteOwned(block(row('old', true), row('new', true)));
    // Its picture drawn and on screen (a test DOM has no layout): the owed flicker is played
    const game = document.createElement('div');
    game.innerHTML = `<ul>${r.nodeHtml(row('new', true), block()[0])}</ul>`;
    r.game = game;
    r.playOwed();
    assert.ok(game.querySelector('.nv-owned.nv-zap'));
    assert.match(r.nodeHtml(row('new', true), block()[0]), /class="nv-owned nv-zap"[^]*class="nv-bolts"[^]*Compromised/);
    assert.doesNotMatch(r.nodeHtml(row('old', true), block()[0]), /nv-zap/);
    assert.match(r.nodeHtml(row('old', true), block()[0]), /nv-owned[^]*nv-bolts/);
    assert.doesNotMatch(r.nodeHtml(row('safe', false), block()[0]), /nv-owned/);
    assert.match(CSS, /prefers-reduced-motion: reduce\) \{\s*\.nv-zap > \.nv-bolts \{\s*animation: none;/);
});

/** The techniques view with its first machine made a computer with a sign-in, its weak spot kept. */
function pcGame() {
    const body = loadFixture('techniques');
    const web = (list) => (list || []).filter(r => r.id === 'web');
    const rows = () => [...web(body.footholds[0].hosts), ...(body.footholds[0].networks || []).flatMap(n => web(n.hosts))];
    for (const r of rows()) Object.assign(r, { kind: 'pc', host: 'WEB01' });
    return { body, signedIn: (session) => { for (const r of rows()) r.session = session; } };
}
const runPhish = async (h) => {
    await click(h, '[data-finding="f1"] [data-technique="phish"] [data-action="select-technique"]');
    await click(h, '[data-techniques] [data-action="use"]');
    await settle();
};
const zapping = (h) => root(h).querySelectorAll('.nv-owned.nv-zap').length;
const look = () => new Promise(r => setTimeout(r, 260));
const again = async () => { window.startNetworkViewMinigame('jack_a'); await settle(); };

test('a saved sign-in: the Next line says to use it, and the flicker plays when the map comes back, once', async () => {
    const game = pcGame();
    const h = await mount(game.body);
    window.ApiClient.networkTechnique = async () => ({ success: true, grant: 'credential', keyringChanged: false });
    const next = () => root(h).querySelector('[data-panel-host="web"] .nv-next').textContent;
    assert.doesNotMatch(next(), /sign-in to use/, 'none found yet');
    await runPhish(h);
    assert.equal(next(), 'Next: you have a sign-in to use here, so press Sign in.');
    assert.equal(zapping(h), 0, 'a saved sign-in is not yet a way in');
    // Sign in, the desktop opens, it is closed, and the player opens the map again
    await click(h, '[data-panel-host="web"] [data-action="sign-in"]');
    h.end();
    game.signedIn({ via: 'password', who: 'clerk' });
    await again();
    assert.ok(zapping(h) > 0, 'played on the way back');
    h.end();
    await again();
    assert.ok(root(h).querySelector('.nv-owned'), 'still compromised');
    assert.equal(zapping(h), 0, 'not replayed');
    h.end();
});

test('a machine compromised out of sight flickers the first time its picture is on screen, once', async () => {
    const game = pcGame();
    const h = await mount(game.body);
    const rect = window.HTMLElement.prototype.getBoundingClientRect;
    window.HTMLElement.prototype.getBoundingClientRect = () => ({ left: 0, top: 0, width: 24, height: 24 });
    // What is on top at any point: something else (the panel over the map, or a picture scrolled away)
    let top = () => document.body;
    document.elementFromPoint = () => top();
    try {
        const session = { via: 'technique', who: 'clerk' };
        window.ApiClient.networkTechnique = async () => { game.signedIn(session); return { success: true, grant: 'session', session }; };
        await runPhish(h);
        await look();
        assert.ok(root(h).querySelector('.nv-owned'), 'compromised');
        assert.equal(zapping(h), 0, 'nothing plays unseen');
        top = () => root(h).querySelector('.nv-node .nv-owned > .nv-pic');
        await look();
        assert.ok(root(h).querySelector('.nv-node .nv-owned.nv-zap'), 'played when seen');
        h.end();
        await again();
        await look();
        assert.equal(zapping(h), 0, 'not replayed');
        h.end();
    } finally {
        window.HTMLElement.prototype.getBoundingClientRect = rect;
        delete document.elementFromPoint;
    }
});

test('"nothing was found" goes when another machine is chosen, and does not come back', async () => {
    const h = await mount(loadFixture('techniques'));
    window.ApiClient.networkCheck = async () => ({ success: true, hostId: 'web', service: 'web', findings: [] });
    const notice = () => root(h).querySelector('.network-view-notice').textContent;
    await click(h, '[data-panel-host="web"] [data-action="check"]');
    assert.equal(notice(), NO_FINDINGS_TEXT);
    await click(h, '[data-choose="web01"]');
    assert.equal(notice(), '');
    await click(h, '[data-choose="web"]');
    assert.equal(notice(), '');
    h.end();
});

// --- after a reload: the window remembers no use, so the rows alone must give the same screen

const NEXT_SIGN_IN = 'Next: you have a sign-in to use here, so press Sign in.';
const NEXT_OPEN = 'Next: you are in. Press Open to look around.';

/** The techniques view with one PC, carrying one used finding as the server sends it. */
async function reloaded(worked, { session = null } = {}) {
    const body = loadFixture('techniques');
    body.footholds[0].hosts = [{
        id: 'files01', kind: 'pc', name: 'File server', host: 'FILES01', headless: false, remoteSignIn: true,
        scanned: true, services: [{ name: 'web', label: 'web', port: 80, product: 'P', version: '1.0' }],
        findings: [{ id: 'f1', alias: 'f1', service: 'web', status: 'confirmed', ...worked }],
        ...(session ? { session } : {})
    }];
    const h = await mount(body);
    const q = (s) => root(h).querySelector(s);
    const seen = {
        state: q('.nv-node').dataset.state,
        next: q('.nv-panel:not([hidden]) .nv-next').textContent,
        worked: !!q('[data-finding="f1"] .network-finding-worked-tag'),
        attacks: !!q('[data-finding="f1"] [data-technique]')
    };
    h.end();
    return seen;
}

const SAVED = { workedWith: 'phish', workedGrant: 'credential' };
const SIGNED = { via: 'password', username: 'sam', displayName: 'Sam' };

test('reload, sign-in found and not used: "Sign-in found", WORKED, press Sign in, no attack offered again', async () => {
    assert.deepEqual(await reloaded(SAVED), { state: 'signin', next: NEXT_SIGN_IN, worked: true, attacks: false });
});

test('reload, the kind sent with no card name (no knack record): the same screen', async () => {
    assert.deepEqual(await reloaded({ workedGrant: 'credential' }),
        { state: 'signin', next: NEXT_SIGN_IN, worked: true, attacks: false });
});

test('reload after signing in: Compromised, and Next says to press Open', async () => {
    assert.deepEqual(await reloaded(SAVED, { session: SIGNED }), { state: 'in', next: NEXT_OPEN, worked: true, attacks: false });
});

test('reload, session won: Compromised, press Open', async () => {
    const won = { workedWith: 'phish', workedGrant: 'session' };
    const seen = await reloaded(won, { session: { ...SIGNED, via: 'technique' } });
    assert.deepEqual([seen.state, seen.next, seen.worked], ['in', NEXT_OPEN, true]);
});

test('reload of an older save (worked, no kind sent): worked but not Compromised', async () => {
    const seen = await reloaded({ workedWith: 'phish' });
    assert.deepEqual([seen.state, seen.worked], ['scanned', true]);
});

// --- a machine with nothing listening

const EMPTY_PC = { id: 'bare', kind: 'pc', name: 'Bare PC', host: 'BARE-01', headless: false, remoteSignIn: true };
const OTHER_PC = { ...EMPTY_PC, id: 'full', name: 'Full PC', host: 'FULL-01' };
const NOTHING = 'Scanned. Nothing on it is listening.';

async function bareView(hosts) {
    const body = loadFixture('swept_hosts');
    const entry = body.footholds[0];
    entry.hosts = hosts;
    const block = entry.networks.find(b => b.id === body.network?.id) || entry.networks[0];
    block.hosts = hosts;
    return mount(body);
}
const node = (h, id) => root(h).querySelector(`[data-choose="${id}"]`).closest('.nv-node');
const panel = (h, id) => root(h).querySelector(`[data-panel-host="${id}"]`);

test('an unscanned PC with nothing listening looks like any other unscanned PC', async () => {
    const h = await bareView([EMPTY_PC, OTHER_PC]);
    for (const id of ['bare', 'full']) {
        assert.equal(node(h, id).dataset.state, 'new', id);
        assert.ok(!panel(h, id).textContent.includes('listening'), id);
    }
    h.end();
});

test('after a reload a scanned PC with nothing listening shows as done, with the one line', async () => {
    const h = await bareView([{ ...EMPTY_PC, scanned: true, services: [] }]);
    assert.equal(node(h, 'bare').dataset.state, 'scanned');
    assert.equal(panel(h, 'bare').querySelector('.nv-next').textContent, NOTHING);
    assert.equal(panel(h, 'bare').querySelector('[data-action="scan"]'), null);
    h.end();
});

test('a network just reached scrolls into view once; never while the player moves the map or has an attack waiting to run', async () => {
    const h = await mount(loadFixture('techniques'));
    const r = h.view().renderer;
    const map = () => root(h).querySelector('.nv-map');
    const proto = window.HTMLElement.prototype;
    const real = proto.getBoundingClientRect;
    const now = Date.now;
    const own = r.view;
    const net = (id) => ({ id, name: `Net ${id}`, scope: 'net', via: { host: 'web' }, hosts: [{ id: `${id}-pc`, kind: 'pc', scanned: false, services: [], findings: [] }] });
    const withNets = (...ids) => ({ ...own, networks: [...(own.networks || []), ...ids.map(net)] });
    // The column shows 0 to 400; each further network is 300 tall, from 300 down, less the scroll
    proto.getBoundingClientRect = function () {
        const nets = this.matches?.('.nv-net') ? [...this.parentNode.querySelectorAll('.nv-net')] : null;
        const top = nets ? nets.indexOf(this) * 300 - this.parentNode.scrollTop : 0;
        const tall = nets ? 300 : 400;
        return { top, bottom: top + tall, height: tall, left: 0, right: 0, width: 10 };
    };
    try {
        const draw = (v) => { r.view = v; r.draw(v); };
        draw(own);
        assert.equal(map().scrollTop, 0, 'nothing new on the first view');
        const at = root(h).querySelectorAll('.nv-net').length;
        draw(withNets('far'));
        const shown = map().scrollTop;
        assert.equal(shown, (at + 1) * 300 - 400, 'down until the new network shows');
        map().scrollTop = 0;
        draw(withNets('far'));
        assert.equal(map().scrollTop, 0, 'once only');
        // The player is moving the map: it waits, and comes once they have let go
        map().dispatchEvent(new window.Event('wheel', { bubbles: true }));
        draw(withNets('far', 'office'));
        assert.equal(map().scrollTop, 0, 'not while they move it');
        Date.now = () => now() + 5000;
        draw(withNets('far', 'office'));
        assert.ok(map().scrollTop > 0, 'after that it does');
        map().scrollTop = 0;
        // An attack picked and not yet run
        r.selectedFinding = r.view.hosts.flatMap(x => x.findings || [])[0].id;
        r.selectedTechnique = 'phish';
        draw(withNets('far', 'office', 'third'));
        assert.equal(map().scrollTop, 0, 'not while an attack waits to run');
        r.selectedTechnique = null;
        draw(withNets('far', 'office', 'third'));
        assert.ok(map().scrollTop > 0);
        // A long drag of the scrollbar: pressed once, then only scroll events
        let t = now() + 20000;
        Date.now = () => t;
        map().dispatchEvent(new window.Event('pointerdown', { bubbles: true }));
        t += 5000;
        map().scrollTop = 0;
        map().dispatchEvent(new window.Event('scroll'));
        draw(withNets('far', 'office', 'third', 'fourth'));
        assert.equal(map().scrollTop, 0, 'not while they drag the scrollbar, however long');
        // Let go: a scroll the redraw makes is not the player's
        map().dispatchEvent(new window.Event('pointerup', { bubbles: true }));
        t += 5000;
        map().dispatchEvent(new window.Event('scroll'));
        draw(withNets('far', 'office', 'third', 'fourth'));
        assert.ok(map().scrollTop > 0, 'after that it does');
    } finally {
        proto.getBoundingClientRect = real;
        Date.now = now;
    }
    h.end();
});

test('next step signed in where looking round is offered: the look and its finding come before a scan', () => {
    const row = { id: 'pc', kind: 'pc', host: 'PC', address: '10.0.0.5', scanned: false, session: { username: 'desk', via: 'password' } };
    const block = { ops: true, swept: true, techniques: {}, scanned: [], sessions: [] };
    const next = (look, findings = []) => nextStep({ looks: look ? { pc: look } : undefined }, { ...row, findings }, block);
    const SCAN = 'Next: scan PC to see what it runs.';
    assert.equal(next(null), SCAN, 'no looking round here: as before');
    assert.match(next({ done: false }), /press Look round/);
    assert.match(next({ done: true, unread: ['/etc/a.conf'] }), /read the settings file/);
    assert.notEqual(next({ done: true, unread: [] }, [{ id: 'pc.x', alias: 'f1', local: true, status: 'unconfirmed' }]), SCAN);
    assert.equal(next({ done: true, unread: [] }), SCAN, 'nothing found: a scan is next');
});

test('next step with a settings file and looking round', () => {
    const FILE_NEXT = 'Next: the file holds an admin sign-in. Use it on this machine.';
    const session = { username: 'desk', via: 'password' };
    const file = { id: 'pc.file', local: true, status: 'confirmed', lines: ['password = tulip'], workedGrant: 'credential' };
    const row = (over = {}) => ({ id: 'pc', kind: 'pc', host: 'PC', session, ...over });
    const next = (r, view = {}) => nextStep(view, r, null);
    assert.equal(next(row({ findings: [file] })), FILE_NEXT);
    assert.equal(next(row({ findings: [file], session: { ...session, access: 'admin' } })), NEXT_OPEN);
    assert.equal(next(row({ findings: [file], session: { ...session, via: 'technique' } })), NEXT_OPEN);
    const looks = (look) => ({ looks: { pc: look } });
    assert.equal(next(row(), looks({ done: false })), 'Next: press Look round to check this machine, or Open to use it.');
    assert.equal(next(row(), looks({ done: true, unread: ['/etc/a.conf'] })), 'Next: read the settings file, or press Open to use this machine.');
    for (const view of [{}, looks({ done: true, unread: [] })]) assert.equal(next(row(), view), 'Next: open the session to look around.');
});

test('a compromised machine is marked Compromised, and Admin once its session is an administrator\'s', async () => {
    for (const [access, word] of [[undefined, 'Compromised'], ['admin', 'Admin']]) {
        const body = loadFixture('techniques');
        const row = body.footholds[0].hosts[0];
        row.session = { npcId: null, via: 'technique', ...(access ? { access } : {}) };
        for (const params of [{ assistant: { tokens: 1000 } }, {}]) {
            const h = await mount(body, { params });
            const badge = root(h).querySelector('.nv-node .nv-badge-in');
            // Without the assistant, other missions' maps keep the word they had
            assert.equal(badge?.textContent, params.assistant ? word : 'Compromised');
            h.end();
        }
    }
});

test('the machine open on the map is open again after a desktop or a sign-in, and not after the view was closed', async () => {
    const pcs = () => [EMPTY_PC, OTHER_PC];
    for (const [reason, kept] of [['handover', 'full'], ['close', 'bare']]) {
        const h = await bareView(pcs());
        assert.equal(h.view().renderer.chosen, 'bare', 'the first listed, to start with');
        await click(h, '[data-choose="full"]');
        assert.equal(h.view().renderer.chosen, 'full');
        h.view().exitReason = reason;
        h.end();
        const back = await bareView(pcs());
        assert.equal(back.view().renderer.chosen, kept, reason);
        back.end();
    }
    // A machine no longer listed is not held on to
    const h = await bareView(pcs());
    await click(h, '[data-choose="full"]');
    h.view().exitReason = 'handover';
    h.end();
    const back = await bareView([EMPTY_PC]);
    assert.equal(back.view().renderer.chosen, 'bare');
    back.end();
});
