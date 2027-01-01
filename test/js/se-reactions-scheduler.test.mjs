// SE-A: the miss global through a REAL MailScheduler: scheduled, exported, restored into
// a new scheduler, and written only on delivery.
//
// Run with: node test/js/se-reactions-scheduler.test.mjs
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const fixture = JSON.parse(readFileSync(join(here, 'fixtures/social/mail/scheduler-scenario.json'), 'utf8'));
const dir = mkdtempSync(join(tmpdir(), 'se-reactions-scheduler-'));
const copy = (src, name, fix = s => s) => writeFileSync(join(dir, name), fix(readFileSync(join(js, src), 'utf8')));
copy('config.js', 'config.mjs');
copy('api-client.js', 'api-client.mjs', s => s.replace(/'\.\/config\.js'/g, "'./config.mjs'"));
copy('state-sync.js', 'state-sync.mjs', s => s.replace(/'\.\/(api-client|config)\.js'/g, "'./$1.mjs'"));
copy('systems/global-writer.js', 'global-writer.mjs');
copy('systems/mail-scheduler.js', 'mail-scheduler.mjs', s => s.replace("'./global-writer.js'", "'./global-writer.mjs'"));

globalThis.window = { breakEscapeConfig: { gameId: 1, apiBasePath: '/games/1', csrfToken: 't' } };
globalThis.document = { querySelector: () => null };
const { MailScheduler } = await import(pathToFileURL(join(dir, 'mail-scheduler.mjs')).href);

function make(saved = null) {
    const clock = { t: 1_000_000 };
    const writes = [];
    const s = new MailScheduler({ now: () => clock.t, writeGlobal: (name, value) => { writes.push([name, value]); } });
    const sc = JSON.parse(JSON.stringify(fixture));
    sc.social.mailClient.seededMessages = sc.social.mailClient.seededMessages.filter(m => !m.deliverAt);
    s.init({ scenario: sc, saved });
    return { s, clock, writes };
}

const sent = (s, landed) => s.addMessage('guest', {
    id: 'msg_sent_1', thread: 'hampshire:guest', folder: 'sent', fromAccount: 'guest',
    from: { name: 'Jed Baker', address: 'guest@workstation.example' }, to: 'careers@ledgerwell.example',
    targetId: 'hampshire', subject: 'My CV', body: 'Hello', landed, tells: [], read: true
});
const job = (extra) => ({ targetId: 'hampshire', accountId: 'guest', msgId: 'msg_sent_1', ...extra });

// export, then rebuild the nested shape the server hands back (as in social-mail-scheduler.test.mjs)
function save(s) {
    const exported = JSON.parse(JSON.stringify(s.exportMailState()));
    const saved = { jobs: exported.jobs, drafts: exported.drafts, metrics: exported.metrics, mailboxes: {} };
    for (const [k, v] of Object.entries(exported)) {
        if (!k.startsWith('mailboxes.')) continue;
        const [box] = k.slice(10).split('.');
        (saved.mailboxes[box] ||= { messages: [] }).messages.push(v);
    }
    return saved;
}

test('the miss global survives save and restore and is written only on delivery', () => {
    const a = make();
    sent(a.s, false);
    a.s.scheduleTextJob(job({ text: 'Who is this?', landed: false, outcomeGlobal: 'landed_g', missGlobal: 'sr_dana_missed' }));
    a.clock.t += 10_000;
    const saved = save(a.s);
    assert.equal(saved.jobs[0].outcomeGlobal, 'sr_dana_missed');
    assert.deepEqual(a.writes, []);

    const b = make(saved);
    b.clock.t += 4_999;
    assert.equal(b.s.tick(), 0);
    assert.deepEqual(b.writes, [], 'not before delivery');
    b.clock.t += 1;
    assert.equal(b.s.tick(), 1);
    assert.equal(b.s.state.mailboxes.guest.messages.at(-1).body, 'Who is this?');
    assert.deepEqual(b.writes, [['sr_dana_missed', true]]);
});

test('a landed job with a missGlobal writes only the landed global', () => {
    const { s, clock, writes } = make();
    sent(s, true);
    s.scheduleTextJob(job({ text: 'Opening it.', landed: true, outcomeGlobal: 'landed_g', missGlobal: 'sr_dana_missed' }));
    clock.t += 15_000;
    assert.equal(s.tick(), 1);
    assert.deepEqual(writes, [['landed_g', true]]);
});

test('a silent job with a missGlobal delivers no message but writes the global', () => {
    const { s, clock, writes } = make();
    sent(s, false);
    const before = JSON.stringify(s.state.mailboxes);
    s.scheduleTextJob(job({ text: '', missGlobal: 'sr_dana_missed' }));
    clock.t += 15_000;
    assert.equal(s.tick(), 1);
    assert.equal(JSON.stringify(s.state.mailboxes), before);
    assert.deepEqual(writes, [['sr_dana_missed', true]]);
    assert.equal(s.state.jobs.length, 0);
});
