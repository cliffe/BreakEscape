// attack-fit.js and attack-words.js (hack redesign, ATTACKS.md s4 and s5): which held attacks are
// listed against a service. The rule under test above all: an attack the server would accept is never
// filtered out, over every class, every family of the shared names file and every service kind.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const nv = join(here, '../../public/break_escape/js/minigames/network-view');
const F = await import(pathToFileURL(join(nv, 'attack-fit.js')));
const W = await import(pathToFileURL(join(nv, 'attack-words.js')));
const catalog = JSON.parse(readFileSync(join(here, '../../config/break_escape/attack_names.json'), 'utf8'));

// NetworkModel.technique_matches? (lib/break_escape/network_model.rb), line for line
function serverMatches(card, service, weakness) {
    const works = card?.worksOn;
    if (!works || !service || !weakness) return false;
    if (typeof works.class !== 'string' || !works.class || works.class !== weakness.class) return false;
    const fams = Array.isArray(works.families) ? works.families.filter(f => typeof f === 'string' && f).slice(0, 4) : [];
    if (Object.prototype.hasOwnProperty.call(weakness, 'family') && !fams.includes(weakness.family)) return false;
    if (Object.prototype.hasOwnProperty.call(works, 'product') && works.product !== service.product) return false;
    if (Object.prototype.hasOwnProperty.call(works, 'versions')
        && !(Array.isArray(works.versions) && works.versions.includes(service.version))) return false;
    return true;
}

// One sample service per kind, by name, by port alone and by cli words, each with and without a product
const SAMPLES = {
    web: [{ name: 'web', port: 80 }, { name: 'svc', port: 8443 }, { name: 'x', cli: { service: 'http' } }, { name: 'forum' }],
    files: [{ name: 'smb', port: 445 }, { name: 'svc', port: 21 }, { name: 'share' }],
    print: [{ name: 'printer', port: 9100 }, { name: 'svc', port: 631 }],
    camera: [{ name: 'camera', port: 554 }, { name: 'nvr' }],
    remote: [{ name: 'rdp', port: 3389 }, { name: 'ssh', port: 22 }, { name: 'telnet', port: 23 }],
    mail: [{ name: 'mail', port: 25 }, { name: 'svc', port: 993 }],
    db: [{ name: 'mysql', port: 3306 }, { name: 'svc', port: 5432 }],
    router: [{ name: 'router', port: 161 }, { name: 'gateway' }],
    pairing: [{ name: 'bluetooth' }, { name: 'ble' }],
    pc: [{ name: 'login' }],
    unknown: [{ name: 'svc' }, { name: 'zz', port: 4444 }]
};
const PRODUCTS = [{}, { product: 'Brackley ShareServe' }, { product: 'Brackley ShareServe', version: '3.1' }, { product: 'Other', version: '2.0' }];
const services = () => Object.entries(SAMPLES).flatMap(([kind, list]) => list.flatMap(s => PRODUCTS.map(p => ({ kind, service: { ...s, ...p } }))));

const CLASSES = [...Object.keys(W.CLASS_WORDS), 'made_up_class'];
const FAMILIES = [null, ...Object.keys(catalog.families)];
const WORKS_SHAPES = [{}, { product: 'Brackley ShareServe' }, { product: 'Brackley ShareServe', versions: ['3.1'] }, { versions: ['3.1'] }, { versions: [] }];

// The (class, kind) pairs the table leaves out on purpose. Anything else must be listed whenever the
// server would accept the card. Adding to this list is a design change: say why in attack-fit.js.
function leftOutOnPurpose(cls, kind, service) {
    if (kind === 'unknown') return false;
    if (cls === 'cleartext') return !['web', 'files', 'print', 'camera', 'mail', 'router'].includes(kind) && !F.plainText(service);
    if (cls === 'unpatched') return !service.product && !service.version;
    return false;
}

test('the sample services land in the kinds they stand for', () => {
    for (const [kind, list] of Object.entries(SAMPLES)) {
        for (const s of list) assert.equal(F.serviceKind(s, kind === 'pc' ? { kind: 'pc' } : null), kind, JSON.stringify(s));
    }
    assert.equal(F.serviceKind({ name: 'svc' }, { kind: 'pc' }), 'pc');
    assert.ok(F.SERVICE_KINDS.every(k => k in SAMPLES));
});

test('no attack the server would accept is filtered out: every class, catalog family, kind and product shape', () => {
    let accepted = 0;
    for (const { kind, service } of services()) {
        for (const cls of CLASSES) {
            for (const fam of FAMILIES) {
                for (const shape of WORKS_SHAPES) {
                    for (const cardFams of [undefined, fam ? [fam] : undefined, ['shared', 'leftover']]) {
                        const card = { worksOn: { class: cls, ...shape, ...(cardFams ? { families: cardFams } : {}) } };
                        const weakness = { class: cls, ...(fam ? { family: fam } : {}) };
                        if (!serverMatches(card, service, weakness)) continue;
                        accepted += 1;
                        if (leftOutOnPurpose(cls, kind, service)) continue;
                        assert.equal(F.relevant('any_id', card, service, null), true, `${cls}/${fam}/${kind} ${JSON.stringify(service)} ${JSON.stringify(card)}`);
                    }
                }
            }
        }
    }
    assert.ok(accepted > 500, `only ${accepted} accepted combinations were tried`);
});

test('a card in the server fits list is listed whatever the table says', () => {
    for (const { service } of services()) {
        for (const cls of [...CLASSES, 'talk']) {
            assert.equal(F.relevant('urgency', { worksOn: { class: cls, product: 'Nope' } }, service, null, ['urgency']), true);
        }
    }
});

test('the product and version tests drop only what the server would refuse', () => {
    for (const { service } of services()) {
        for (const shape of WORKS_SHAPES) {
            const card = { worksOn: { class: 'misconfig', ...shape } };
            const server = serverMatches(card, service, { class: 'misconfig' });
            if (!server) assert.equal(F.relevant('x', card, service), false, `${JSON.stringify(service)} ${JSON.stringify(shape)}`);
        }
    }
});

test('talk attacks and the Page maker attack are never listed on a machine', () => {
    for (const { service } of services()) {
        assert.equal(F.relevant('cover_story', { worksOn: { class: 'talk' } }, service), false);
        for (const id of F.NEVER_ON_MACHINES) assert.equal(F.relevant(id, { worksOn: { class: 'misconfig' } }, service), false, id);
    }
});

test('a card with no worksOn, or an unknown class, fails open', () => {
    assert.equal(F.relevant('x', {}, { name: 'mysql', port: 3306 }), true);
    assert.equal(F.relevant('x', { worksOn: { class: 'made_up' } }, { name: 'mysql', port: 3306 }), true);
    assert.equal(F.relevant('x', { worksOn: { class: 'cleartext' } }, { name: 'zz' }), true);
});

test('sniffing is left off services that send no sign-ins in plain text, and kept where they do', () => {
    const card = { worksOn: { class: 'cleartext' } };
    assert.equal(F.relevant('read_in_clear', card, { name: 'mysql', port: 3306 }), false);
    assert.equal(F.relevant('read_in_clear', card, { name: 'rdp', port: 3389 }), false);
    assert.equal(F.relevant('read_in_clear', card, { name: 'bluetooth' }), false);
    assert.equal(F.relevant('read_in_clear', card, { name: 'telnet', port: 23 }), true);
    assert.equal(F.relevant('read_in_clear', card, { name: 'admin', cli: { protocol: 'http' } }), true);
    assert.equal(F.relevant('read_in_clear', card, { name: 'web', port: 443 }), true);
});

const view = (mode, findings) => ({
    techniqueHints: mode,
    techniques: {
        default_logins: { name: 'Default account sign-in', summary: 's', defence: 'd', worksOn: { class: 'default_creds' } },
        forum_module: { name: 'Password-reset bypass: Quill', worksOn: { class: 'unpatched', product: 'Quill Forum' } },
        read_in_clear: { name: 'Sniff sign-ins', worksOn: { class: 'cleartext' } },
        urgency: { name: 'Urgency pressure', worksOn: { class: 'talk' } }
    },
    _findings: findings
});
const row = (findings) => ({
    id: 'h1', kind: 'device', scanned: true,
    services: [{ name: 'web', port: 80, product: 'Quill Forum', version: '2.1' }, { name: 'mysql', port: 3306, product: 'Brackley DB' }],
    findings
});

test('hostPlan lists each finding with the attacks worth listing, and each attack with its findings', () => {
    const r = row([{ id: 'h1.web.a', alias: 'f1', service: 'web' }, { id: 'h1.mysql.b', alias: 'f2', service: 'mysql' }]);
    const plan = F.hostPlan(view('ask'), r);
    assert.deepEqual(plan.findings.map(f => [f.id, f.attacks]), [
        ['h1.web.a', ['default_logins', 'forum_module', 'read_in_clear']],
        ['h1.mysql.b', ['default_logins']]
    ]);
    assert.deepEqual(plan.attacks.map(a => a.id), ['default_logins', 'forum_module', 'read_in_clear']);
    assert.equal(plan.attacks[0].defence, 'd');
    assert.ok(plan.attacks.every(a => !('fits' in a)), 'ask mode carries no fits');
});

test('ask mode: the plan does not change with the finding class or family (nothing new is learned)', () => {
    const base = F.hostPlan(view('ask'), row([{ id: 'h1.web.a', alias: 'f1', service: 'web', kindHidden: true }]));
    for (const cls of CLASSES) {
        for (const fam of FAMILIES) {
            const f = { id: 'h1.web.a', alias: 'f1', service: 'web', class: cls, ...(fam ? { family: fam } : {}) };
            assert.deepEqual(F.hostPlan(view('ask'), row([f])), base, `${cls}/${fam}`);
        }
    }
});

test('show mode: fits are carried and always listed, even a talk card the server says fits', () => {
    const r = row([{ id: 'h1.mysql.b', alias: 'f2', service: 'mysql', fits: ['urgency', 'default_logins'] }]);
    const plan = F.hostPlan(view('show'), r);
    assert.deepEqual(plan.findings[0].attacks, ['default_logins', 'urgency']);
    assert.deepEqual(plan.attacks.find(a => a.id === 'urgency').fits, ['h1.mysql.b']);
});

test('attack-words imports nothing; attack-fit imports only ops-model; no DOM in either', () => {
    const words = readFileSync(join(nv, 'attack-words.js'), 'utf8');
    const fit = readFileSync(join(nv, 'attack-fit.js'), 'utf8');
    assert.doesNotMatch(words, /^\s*import\s/m);
    assert.deepEqual([...fit.matchAll(/^\s*import[^;]*from\s+'([^']+)'/gm)].map(m => m[1]), ['./ops-model.js']);
    for (const t of [words, fit]) assert.doesNotMatch(t, /\bdocument\.|\bwindow\.|innerHTML/);
});

test('finding words and try-next lines: findings are states, and no try-next line names an attack', () => {
    assert.equal(W.CLASS_WORDS.default_creds, 'Factory password still set');
    const attackNames = Object.values(catalog.techniques).flatMap(t => [t.name, t.nameWithoutProduct]).filter(Boolean)
        .map(n => n.replace(/: \{product\}$/, '').toLowerCase());
    for (const [code, line] of Object.entries(W.TRY_NEXT)) {
        for (const n of attackNames) assert.ok(!line.toLowerCase().includes(n), `${code} names ${n}`);
    }
    assert.equal(W.tryNextText('wrong_class'), W.TRY_NEXT.wrong_class);
    assert.equal(W.tryNextText('nope'), '');
});
