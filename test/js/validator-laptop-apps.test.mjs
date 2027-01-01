// scripts/validate_laptop_apps.rb check_laptop_apps (EH1 laptop plan s3): a laptopDesktop laptop is
// never droppable (it may hold the capture log); each laptopApp has a known kind (the same list as
// laptop-apps.js), one showWhen condition, a short badge, and sits in a laptopDesktop laptop.
// Run with: node test/js/validator-laptop-apps.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const ruby = rubySync(['--version']);
const skip = ruby.status !== 0 && 'ruby not found';

function run(expr, input = null) {
    const script = `require 'json'; require ${JSON.stringify(join(root, 'scripts/validate_laptop_apps.rb'))}
      puts JSON.generate(${expr})`;
    const r = rubySync(['-e', script], { input: input == null ? '' : JSON.stringify(input), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' } });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
}
const issues = (scenario) => run('check_laptop_apps(JSON.parse(STDIN.read))', scenario);
const has = (list, frag) => list.some(s => s.includes(frag));

const app = (laptopApp, extra = {}) => ({ id: `app_${laptopApp.kind}`, type: 'notes', name: 'App', laptopApp, ...extra });
const scenario = (laptop) => ({ startItemsInInventory: [laptop], rooms: {} });
const laptop = (extra = {}) => ({ id: 'my_laptop', type: 'laptop', name: 'Laptop', laptopDesktop: true,
    contents: [app({ kind: 'wifi-panel' }), app({ kind: 'capture-log', badge: 'captures', showWhen: { arrived: 'captures' } })], ...extra });

test('the Ruby kind list matches laptop-apps.js', { skip }, async () => {
    const { KIND_NAMES } = await import(pathToFileURL(join(root, 'public/break_escape/js/minigames/container/laptop-apps.js')));
    assert.deepEqual(run('LAPTOP_APP_KINDS').sort(), [...KIND_NAMES].sort());
});

test('a clean laptop has no issues', { skip }, () => {
    assert.deepEqual(issues(scenario(laptop())), []);
});

test('a laptop desktop is never droppable, and may hold the capture log', { skip }, () => {
    const out = issues(scenario(laptop({ droppable: true, holds: { captures: true } })));
    assert.ok(has(out, 'must not be droppable'), out.join('\n'));
    assert.ok(!has(out, 'capture log holder'), out.join('\n'));
    assert.ok(out.every(s => s.startsWith('❌')));
});

test('locked: false on a laptop desktop is an error; no locked key or locked true is not', { skip }, () => {
    const out = issues(scenario(laptop({ locked: false })));
    assert.ok(has(out, 'remove "locked": false'), out.join('\n'));
    assert.ok(!has(issues(scenario(laptop())), 'locked'));
    assert.ok(!has(issues(scenario(laptop({ locked: true }))), 'locked'));
});

test('app errors: unknown kind, two or no showWhen conditions, a bad badge', { skip }, () => {
    const out = issues(scenario(laptop({ contents: [
        app({ kind: 'telnet' }),
        app({ kind: 'cracker', showWhen: { global: 'a', item: 'b' } }),
        app({ kind: 'rogue-ap', showWhen: { weather: 'rain' } }),
        app({ kind: 'osint-browser', badge: '' })
    ] })));
    assert.ok(has(out, 'laptopApp.kind "telnet"'), out.join('\n'));
    assert.equal(out.filter(s => s.includes('showWhen needs exactly one')).length, 2, out.join('\n'));
    assert.ok(has(out, 'badge must be'), out.join('\n'));
});

test('warnings: a laptopApp outside a laptop desktop, or nested in a folder; a laptop with no apps', { skip }, () => {
    const out = issues({ startItemsInInventory: [
        laptop({ id: 'empty_lap', contents: [{ id: 'f', type: 'folder', contents: [app({ kind: 'wifi-panel' }, { id: 'deep' })] }] }),
        { id: 'pc', type: 'pc', contents: [app({ kind: 'wifi-panel' }, { id: 'stray' })] }
    ] });
    assert.ok(has(out, "'empty_lap': laptopDesktop laptop has no laptopApp"), out.join('\n'));
    assert.ok(has(out, "'deep': laptopApp is only read"), out.join('\n'));
    assert.ok(has(out, "'stray': laptopApp is only read"), out.join('\n'));
    assert.ok(out.every(s => s.startsWith('⚠️')), out.join('\n'));
});

test('hasContent: true on a kind that can hold something; anything else is an error', { skip }, () => {
    const of = (kind, hasContent) => issues(scenario(laptop({ contents: [app({ kind, showWhen: { hasContent } })] })));
    for (const kind of ['capture-log', 'cracker', 'page-builder', 'blank-card']) assert.deepEqual(of(kind, true), []);
    assert.ok(has(of('cracker', false), 'hasContent must be true'));
    assert.ok(has(of('wifi-panel', true), 'would never show'));
});

// The mail app (kind mail) opens the same client as a mail_terminal, so the same accountIds rule
// (scripts/validate_social/mail.rb mail_terminals) applies to it inside a carried laptop.
function mailLint(md) {
    const json = {
        social: { mailClient: { mailboxes: [{ id: 'mine' }], accounts: [{ id: 'me', kind: 'given', mailbox: 'mine', address: 'me@a.example', displayName: 'Me', person: null }] } },
        startItemsInInventory: [laptop({ contents: [app({ kind: 'mail' }, md === undefined ? {} : { minigameData: md })] })],
        rooms: {}
    };
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_social.rb'))}
    json = JSON.parse(${JSON.stringify(JSON.stringify(json))})
    ctx = ValidateSocial::Context.new(json: json, repo_root: '.', social: json['social'], imports: [])
    puts JSON.generate(ValidateSocial::Mail.mail_terminals(ctx))`;
    const r = rubySync(['-e', script], { encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' } });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
}

test('mail app: a known kind, and it needs accountIds that are real accounts, as a mail_terminal does', { skip }, () => {
    assert.deepEqual(issues(scenario(laptop({ contents: [app({ kind: 'mail' })] }))), []);
    assert.deepEqual(mailLint({ accountIds: ['me'], defaultAccount: 'me' }), []);
    assert.ok(has(mailLint(undefined), 'laptop mail app) has no minigameData.accountIds'), mailLint(undefined).join('\n'));
    assert.ok(has(mailLint({ accountIds: ['ghost'] }), "names 'ghost'"));
    assert.ok(has(mailLint({ accountIds: ['me'], defaultAccount: 'ghost' }), "defaultAccount 'ghost'"));
});
