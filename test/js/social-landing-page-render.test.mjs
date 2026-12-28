// Landing-page builder preview renderer (SE design 07 N3, N6b renderer half, N8; packet P5-B).
//
// Proves the safety properties by construction, not by convention:
//   - the preview DOM holds none of the forbidden elements, in all six states;
//   - no file in the builder folder calls a network API;
//   - authored domains (homograph letter, `xn--` label) render raw, never through
//     displayDashes;
//   - the N6b runtime guard blocks an off-menu or non-`.example` domain;
//   - every authored domain/address/label is set in var(--se-font-readable) (N8).
// Run with: bundle exec node --test test/js/social-landing-page-render.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, readdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const builderDir = join(js, 'minigames/landing-page-builder');

// The renderer imports the N6b guard (resolveDomainOption, isDomainBlocked) from the model
// (one source, P5-R), so copy both into an ESM folder, keeping their relative layout.
const dir = mkdtempSync(join(tmpdir(), 'social-landing-render-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
mkdirSync(join(dir, 'minigames/landing-page-builder'), { recursive: true });
for (const name of ['landing-page-render.js', 'landing-page-model.js']) {
    writeFileSync(
        join(dir, 'minigames/landing-page-builder', name),
        readFileSync(join(builderDir, name), 'utf8'),
    );
}

const { renderLandingPage, resolveDomainOption, isDomainBlocked } =
    await import(pathToFileURL(join(dir, 'minigames/landing-page-builder/landing-page-render.js')));
// Same module instance the renderer imported (Node caches by URL), so the re-exported guard
// is the literal model function — the single-source proof below is an identity check.
const modelMod =
    await import(pathToFileURL(join(dir, 'minigames/landing-page-builder/landing-page-model.js')));

function freshDoc() {
    return new JSDOM('<!doctype html><body></body>').window.document;
}

// U+0435 is Cyrillic small letter ie (confusable with Latin e). Written as an escape here,
// exactly as the scenario data must (07 §5).
const HOMO = 'ledgerwеll.example';

// A minimal page definition modelled on 07 §5.
const pageDef = {
    id: 'payroll_login',
    linkText: 'ledgerwell.example/payroll',
    brands: [
        {
            id: 'ledgerwell', name: 'Ledgerwell', look: 'generic', realDomain: 'ledgerwell.example',
            realFields: ['email', 'password'],
            domains: [
                { id: 'd_unrelated', domain: 'payroll-online.example', trick: 'unrelated', tier: 0 },
                { id: 'd_letter', domain: 'ledgerwall.example', trick: 'wrong-letter', tier: 1 },
                { id: 'd_word', domain: 'ledgerwell-hr.example', trick: 'extra-word', tier: 2 },
                { id: 'd_vv', domain: 'ledgervvell.example', trick: 'typo-squat', tier: 3 },
                { id: 'd_homo', domain: HOMO, browserDomain: 'xn--ledgerwll-m0h.example', trick: 'homograph', tier: 3 },
            ],
        },
    ],
    purposes: [
        { id: 'signin', label: 'Sign in' },
        { id: 'payslip', label: 'Payslip ready' },
    ],
    wordings: [
        { id: 'w_formal', match: true, text: 'Your first payslip is ready. Sign in to the staff portal to view it.' },
    ],
    fields: ['email', 'password', 'one_time_code', 'card_number', 'ni_number'],
};

// The attempt-2 worked-example choices (07 §4): credibility 87.
const workedChoices = {
    brand: 'ledgerwell', purpose: 'payslip', domainId: 'd_word', logo: 'crisp',
    wording: 'w_formal', fields: ['email', 'password'], padlock: true,
};
const homoChoices = { ...workedChoices, domainId: 'd_homo' };

const FORBIDDEN = ['a', 'form', 'input', 'textarea', 'select', 'button', 'iframe', 'script'];

function assertDomSafe(root, label) {
    for (const tag of FORBIDDEN) {
        assert.equal(root.querySelectorAll(tag).length, 0, `${label}: preview contains <${tag}>`);
    }
    assert.equal(root.querySelectorAll('[contenteditable]').length, 0, `${label}: preview has contenteditable`);
}

test('six states pass the DOM-safety walk', () => {
    const states = [
        { name: 'build', opts: { pageDef, choices: workedChoices, mode: 'build', doc: freshDoc() } },
        { name: 'score', opts: { pageDef, choices: workedChoices, mode: 'score', doc: freshDoc() } },
        { name: 'inspect (step 6 hot-spots)', opts: { pageDef, choices: workedChoices, mode: 'inspect', doc: freshDoc() } },
        { name: 'blocked placeholder', opts: { pageDef, choices: { ...workedChoices, domainId: 'd_offmenu' }, doc: freshDoc() } },
        { name: 'homograph option', opts: { pageDef, choices: homoChoices, mode: 'build', doc: freshDoc() } },
        { name: 'worked-example page', opts: { pageDef, choices: workedChoices, mode: 'score', doc: freshDoc() } },
    ];
    for (const { name, opts } of states) {
        const { root } = renderLandingPage(opts);
        assertDomSafe(root, name);
    }
});

test('step 6 renders five focusable hot-spots, build does not', () => {
    const inspectRoot = renderLandingPage({ pageDef, choices: workedChoices, mode: 'inspect', doc: freshDoc() }).root;
    // div role="button" hot-spots are allowed (tag names, not roles, are forbidden).
    const spots = inspectRoot.querySelectorAll('[role="button"]');
    assert.equal(spots.length, 5, 'expected padlock, address, logo, wording and form hot-spots');
    for (const s of spots) {
        assert.equal(s.tagName.toLowerCase(), 'div');
        assert.equal(s.getAttribute('tabindex'), '0');
    }
    assert.equal(inspectRoot.getAttribute('role'), 'group');

    const buildRoot = renderLandingPage({ pageDef, choices: workedChoices, mode: 'build', doc: freshDoc() }).root;
    assert.equal(buildRoot.querySelectorAll('[role="button"]').length, 0, 'build mode has no hot-spots');
    assert.equal(buildRoot.getAttribute('role'), 'img');
});

test('form fields are inert boxes, never controls', () => {
    const { root } = renderLandingPage({ pageDef, choices: workedChoices, doc: freshDoc() });
    const boxes = root.querySelectorAll('.lpb-field');
    assert.equal(boxes.length, 2, 'email + password boxes');
    assert.equal(boxes[0].querySelector('.lpb-field-label').textContent, 'Email');
    assert.equal(boxes[1].querySelector('.lpb-field-label').textContent, 'Password');
    // no control of any kind inside the form
    assertDomSafe(root.querySelector('.lpb-form'), 'form');
});

// Strip // line and /* */ block comments so the grep tests executable code, not the
// prose documenting the safety rule (which must name the APIs it forbids).
function stripComments(src) {
    return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
}

test('no builder file calls a network API', () => {
    const banned = /\b(fetch|XMLHttpRequest|WebSocket|sendBeacon)\b/;
    const files = readdirSync(builderDir).filter((f) => f.endsWith('.js'));
    assert.ok(files.length > 0, 'builder folder has at least the renderer');
    for (const f of files) {
        const src = stripComments(readFileSync(join(builderDir, f), 'utf8'));
        const hit = src.match(banned);
        assert.equal(hit, null, `${f} references ${hit && hit[0]}`);
    }
});

test('the build client posts only the closed-set keys (page id, target, choices)', async () => {
    // The network call lives outside the builder folder (systems/se-landing-page-client.js). Its
    // body must carry only the closed set: no free text, no score. The builder types nothing, so
    // choices is the raw authored-choice object and rides through unchanged.
    const { landingPageBuildBody } =
        await import(pathToFileURL(join(js, 'systems/se-landing-page-client.js')));
    const body = landingPageBuildBody({ pageId: 'payroll_login', targetId: 'lord', choices: workedChoices });
    assert.deepEqual(Object.keys(body).sort(), ['choices', 'pageId', 'targetId']);
    assert.equal(body.choices, workedChoices, 'choices passed through, nothing added');
    // no score or verdict field leaks in, even if one is handed alongside
    const padded = landingPageBuildBody({
        pageId: 'p', targetId: 't', choices: { brand: 'ledgerwell' }, credibility: 99, built: true
    });
    assert.deepEqual(Object.keys(padded).sort(), ['choices', 'pageId', 'targetId']);
});

test('the renderer never imports displayDashes', () => {
    const src = readFileSync(join(builderDir, 'landing-page-render.js'), 'utf8');
    assert.equal(/display-dashes|displayDashes/.test(src.replace(/\/\/.*$/gm, '')), false);
});

test('homograph domain and its punycode form render raw', () => {
    const { root } = renderLandingPage({ pageDef, choices: homoChoices, mode: 'build', doc: freshDoc() });
    const text = root.querySelector('.lpb-address').textContent;
    // the Cyrillic letter survives, shown as typed
    assert.ok(text.includes('е'), 'Cyrillic letter present in the address bar');
    assert.ok(text.includes(HOMO), 'domain shown exactly as authored');
    // the xn-- label keeps its double hyphen (not turned into an en dash by displayDashes)
    assert.ok(text.includes('xn--ledgerwll-m0h'), 'punycode shown raw with double hyphen');
    assert.ok(!text.includes('–'), 'no en dash in the address bar');
});

test('the authored domain is in the address font, the page text in the pixel font (N8)', () => {
    const { root } = renderLandingPage({ pageDef, choices: workedChoices, doc: freshDoc() });
    const addr = root.querySelector('.lpb-address-text');
    assert.match(addr.style.fontFamily, /se-font-address/);
    const label = root.querySelector('.lpb-field-label');
    assert.match(label.style.fontFamily, /se-font-readable/);
    const copy = root.querySelector('.lpb-copy');
    assert.match(copy.style.fontFamily, /se-font-readable/);
});

test('the renderer re-exports the model N6b guard (one source, P5-R)', () => {
    // identity: the renderer holds no copy of the guard, only the model's exports
    assert.equal(isDomainBlocked, modelMod.isDomainBlocked);
    assert.equal(resolveDomainOption, modelMod.resolveDomainOption);
    // and isDomainBlocked is exactly guardDomain(...).blocked across the N6b fixtures
    for (const ch of [workedChoices, { ...workedChoices, domainId: 'd_offmenu' }]) {
        assert.equal(isDomainBlocked(pageDef, ch), modelMod.guardDomain(pageDef, ch).blocked);
    }
});

test('N6b guard: off-menu and non-.example domains are blocked', () => {
    // (c) a menu domain whose host ends .example: allowed
    assert.equal(isDomainBlocked(pageDef, workedChoices), false);
    assert.ok(resolveDomainOption(pageDef, workedChoices));

    // (b) an id that is not on the authored menu: blocked
    assert.equal(isDomainBlocked(pageDef, { ...workedChoices, domainId: 'd_offmenu' }), true);
    assert.equal(resolveDomainOption(pageDef, { ...workedChoices, domainId: 'd_offmenu' }), null);

    // (a) a menu entry injected with a non-.example host (e.g. ledgerwell.test): blocked
    const injected = {
        ...pageDef,
        brands: [{ ...pageDef.brands[0], domains: [...pageDef.brands[0].domains, { id: 'd_test', domain: 'ledgerwell.test' }] }],
    };
    assert.equal(isDomainBlocked(injected, { ...workedChoices, domainId: 'd_test' }), true);
});

test('blocked placeholder draws the frame only', () => {
    const { root, blocked } = renderLandingPage({ pageDef, choices: { ...workedChoices, domainId: 'd_offmenu' }, doc: freshDoc() });
    assert.equal(blocked, true);
    assert.ok(root.classList.contains('is-blocked'));
    assert.equal(root.querySelector('.lpb-address-text').textContent, 'Blocked address');
    assert.ok(root.querySelector('.lpb-body') === null, 'no page body when blocked');
    // C-LP2: a deliberately blocked look-alike (a service is chosen) keeps the bare placeholder,
    // no start hint.
    assert.ok(root.querySelector('.lpb-preview-empty') === null, 'no empty hint once a choice is made');
    assertDomSafe(root, 'blocked');
});

test('C-LP2: the empty preview shows a start hint before any choice', () => {
    const { root, blocked } = renderLandingPage({ pageDef, choices: {}, mode: 'build', doc: freshDoc() });
    assert.equal(blocked, true, 'nothing chosen is a blocked preview');
    const hint = root.querySelector('.lpb-preview-empty');
    assert.ok(hint, 'the empty state has a hint element');
    assert.match(hint.textContent, /pick a service/i);
    assert.ok(root.querySelector('.lpb-body') === null, 'still no page body');
    assertDomSafe(root, 'empty');
});

test('before a domain is chosen the address says there is none yet', () => {
    const { root } = renderLandingPage({ pageDef, choices: {}, mode: 'build', doc: freshDoc() });
    assert.equal(root.querySelector('.lpb-address-text').textContent, 'No address yet');
    assert.ok(root.classList.contains('is-empty'));
    assert.ok(!root.classList.contains('is-blocked'));
    assert.equal(root.querySelector('.lpb-not-secure'), null);
});

test('a blocked address injected straight into the renderer still draws the placeholder', () => {
    // guard fixture (a): the renderer refuses even a domain that is on the menu object,
    // because its host does not end .example
    const injected = {
        ...pageDef,
        brands: [{ ...pageDef.brands[0], domains: [{ id: 'd_test', domain: 'ledgerwell.test' }] }],
    };
    const { root, blocked } = renderLandingPage({ pageDef: injected, choices: { brand: 'ledgerwell', domainId: 'd_test', fields: [] }, doc: freshDoc() });
    assert.equal(blocked, true);
    assert.equal(root.querySelector('.lpb-address-text').textContent, 'Blocked address');
});

test('P3 N-7: a logo image that fails to load is removed, the region marked, and the builder told once', () => {
    const doc = freshDoc();
    const { root, regions } = renderLandingPage({ pageDef, choices: { ...workedChoices, logo: 'crisp' }, doc, logoBase: '/nope-r3/' });
    doc.body.appendChild(root);
    const img = regions.logo.querySelector('img');
    assert.ok(img, 'drawn until it fails');
    const seen = [];
    doc.body.addEventListener('lpb-logo-missing', (e) => seen.push(e.detail.src));
    img.dispatchEvent(new doc.defaultView.Event('error'));
    assert.ok(regions.logo.querySelector('img') === null);
    assert.ok(regions.logo.classList.contains('is-unavailable'));
    assert.equal(seen.length, 1);
    // the next render of the same brand draws no broken image at all
    const again = renderLandingPage({ pageDef, choices: { ...workedChoices, logo: 'crisp' }, doc: freshDoc(), logoBase: '/nope-r3/' });
    assert.ok(again.regions.logo.querySelector('img') === null);
    assert.ok(again.regions.logo.classList.contains('is-unavailable'));
});

test('the drawn submit button reads purposes[].button, default Sign in, never the purpose label', () => {
    const btn = (def, purpose) => renderLandingPage({ pageDef: def, choices: { ...workedChoices, purpose }, doc: freshDoc() })
        .root.querySelector('.lpb-submit').textContent;
    // no button set: the heading says "Payslip ready", the button still says Sign in
    const plain = renderLandingPage({ pageDef, choices: workedChoices, doc: freshDoc() }).root;
    assert.equal(plain.querySelector('.lpb-purpose').textContent, 'Payslip ready');
    assert.equal(plain.querySelector('.lpb-submit').textContent, 'Sign in');
    const withButtons = { ...pageDef, purposes: [
        { id: 'signin', label: 'Sign in' },
        { id: 'payslip', label: 'Payslip ready', button: 'Sign in to view' },
        { id: 'reset', label: 'Password reset', button: 'Reset password' },
        { id: 'blank', label: 'Session expired', button: '  ' },
    ] };
    assert.equal(btn(withButtons, 'payslip'), 'Sign in to view');
    assert.equal(btn(withButtons, 'reset'), 'Reset password');
    assert.equal(btn(withButtons, 'blank'), 'Sign in', 'a blank button falls back to Sign in');
    assert.equal(btn(withButtons, 'signin'), 'Sign in');
    assert.equal(btn(withButtons, 'no_such_purpose'), 'Sign in');
});

test('the sign-in logo is drawn at 64px and the padlock at an exact 2x of its 12x21 glyph (24x42), pixelated (CA r4: about twice the old 32 and 20)', () => {
    const css = readFileSync(join(builderDir, '..', '..', '..', 'css', 'landing-page-builder-minigame.css'), 'utf8');
    const block = (sel) => { const m = css.match(new RegExp(`${sel.replace('.', '\\.')}\\s*\\{([^}]*)\\}`)); assert.ok(m, sel); return m[1]; };
    const logo = block('.lpb-logo-img');
    assert.match(logo, /height:\s*64px/);
    assert.match(logo, /width:\s*auto/);
    assert.match(logo, /image-rendering:\s*pixelated/);
    const lock = block('.lpb-padlock-icon');
    // an integer multiple of the glyph's native size, never a fractional scale
    const png = readFileSync(join(builderDir, '..', '..', '..', 'assets', 'icons', 'padlock_glyph_12x21.png'));
    const [nw, nh] = [png.readUInt32BE(16), png.readUInt32BE(20)];
    assert.deepEqual([nw, nh], [12, 21]);
    assert.equal(parseInt(lock.match(/width:\s*(\d+)px/)[1], 10), nw * 2);
    assert.equal(parseInt(lock.match(/height:\s*(\d+)px/)[1], 10), nh * 2);
    assert.match(readFileSync(join(builderDir, 'landing-page-render.js'), 'utf8'), /padlock_glyph_12x21\.png/);
    assert.match(lock, /image-rendering:\s*pixelated/);
    assert.match(css, /\.lpb-logo\s*\{[^}]*min-height:\s*64px/);
});
