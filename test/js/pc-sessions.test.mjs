// Access model step 8 (docs/achitechture/ACCESS_MODEL_PLAN.md 5.3): systems/pc-sessions.js
// is the only place the client signs in to or out of a sign-in PC, and the only source of
// the sign-in events. A password sign-in emits one pc_signed_in; Sign out and a container
// 403 each emit one pc_signed_out, and the 403 sends no request; a switch keeps the first
// session through a wrong password, then emits pc_signed_out for the first account and
// pc_signed_in for the second (with previousNpcId; firstAtPc marks the first sign-in at a PC);
// on load, password sessions are kept (and a claimed one ends). pc_signed_out says why (reason).
// Run with: node test/js/pc-sessions.test.mjs
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');

globalThis.window = {};
const { PcSessions, sessionLockable, pcSessions: singleton, SIGNED_OUT_MESSAGE, SCREEN_LOCKED_MESSAGE, unplugEndedMessage, relayEndedMessage } =
    await import(dataUrl(readFileSync(join(js, 'systems/pc-sessions.js'), 'utf8').split("'../utils/sync-before-fetch.js'").join(`'${dataUrl(readFileSync(join(js, 'utils/sync-before-fetch.js'), 'utf8'))}'`).split("'./mfa-client.js'").join(`'${dataUrl(readFileSync(join(js, 'systems/mfa-client.js'), 'utf8'))}'`).split("'./helpdesk-client.js'").join(`'${dataUrl(readFileSync(join(js, 'systems/helpdesk-client.js'), 'utf8'))}'`)));

const ACCOUNTS = {
    sokafor: { password: 'right-sam', npcId: 'sam', displayName: 'Sam Okafor' },
    ishaw: { password: 'right-ian', npcId: 'ian', displayName: 'Ian Shaw' }
};

let events, calls;
function setup({ answer } = {}) {
    events = [];
    calls = [];
    window.eventDispatcher = { emit: (name, data) => events.push([name, data]) };
    window.ApiClient = {
        login: async (pcId, fields) => {
            calls.push(['login', pcId, fields]);
            if (answer) return answer(pcId, fields);
            const acct = ACCOUNTS[fields.username];
            if (!acct || acct.password !== fields.password) {
                throw Object.assign(new Error('Incorrect username or password'), {
                    status: 422, body: { success: false, message: 'Incorrect username or password', attemptsLeft: 4 }
                });
            }
            return { success: true, npcId: acct.npcId, username: fields.username, displayName: acct.displayName, via: 'password' };
        },
        logout: async (pcId) => { calls.push(['logout', pcId]); return { success: true }; }
    };
    return new PcSessions();
}
const named = (name) => events.filter(([n]) => n === name).map(([, d]) => d);
const settle = () => new Promise(r => setTimeout(r, 0));

test('the module is window.pcSessions, with list() for the test bridge', () => {
    assert.equal(window.pcSessions, singleton);
    assert.equal(typeof singleton.list, 'function');
});

test('a password sign-in emits one pc_signed_in with the npcId and via password', async () => {
    const s = setup();
    const result = await s.signIn('hot_desk', 'sokafor', 'right-sam');
    assert.equal(result.ok, true);
    assert.deepEqual(result.session, { pcId: 'hot_desk', npcId: 'sam', username: 'sokafor', displayName: 'Sam Okafor', via: 'password' });
    assert.deepEqual(named('pc_signed_in'), [{ pcId: 'hot_desk', npcId: 'sam', username: 'sokafor', via: 'password', previousNpcId: null, firstAtPc: true }]);
    assert.equal(named('pc_signed_in:hot_desk').length, 1);
    assert.equal(named('pc_signed_out').length, 0);
    assert.deepEqual(calls, [['login', 'hot_desk', { username: 'sokafor', password: 'right-sam' }]]);
    assert.equal(s.has('hot_desk'), true);
    assert.equal(s.wasSignedIn('hot_desk'), true);
    assert.deepEqual(s.list(), [result.session]);
});

test('a refusal keeps no session and reports the reason: wrong, not permitted, locked out', async () => {
    const s = setup();
    const wrong = await s.signIn('hot_desk', 'sokafor', 'nope');
    assert.equal(wrong.ok, false);
    assert.equal(wrong.reason, 'wrong');
    assert.equal(wrong.attemptsLeft, 4);
    assert.equal(s.has('hot_desk'), false);

    const s2 = setup({ answer: () => { throw Object.assign(new Error('x'), { status: 422, body: { message: "This account can't sign in on this PC", notPermitted: true } }); } });
    const refused = await s2.signIn('ian_pc', 'sokafor', 'right-sam');
    assert.equal(refused.reason, 'not_permitted');
    assert.equal(refused.message, "This account can't sign in on this PC");

    const s3 = setup({ answer: () => { throw Object.assign(new Error('x'), { status: 422, body: { message: 'This account is locked on this PC', lockedOut: true, attemptsLeft: 0 } }); } });
    const locked = await s3.signIn('lockout_pc', 'sokafor', 'right-sam');
    assert.equal(locked.reason, 'locked_out');
    assert.equal(locked.lockedOut, true);
    assert.deepEqual(named('pc_signin_failed'), [{ pcId: 'lockout_pc', reason: 'locked_out', attemptsLeft: 0 }]);
    assert.equal(named('pc_signed_in').length + named('pc_signed_out').length, 0);
});

test('no answer from the server is an error, not a refusal, and emits nothing', async () => {
    const s = setup({ answer: () => { throw Object.assign(new Error('Failed to fetch')); } });
    const result = await s.signIn('hot_desk', 'sokafor', 'right-sam');
    assert.equal(result.ok, false);
    assert.equal(result.error, true);
    assert.equal(events.length, 0);
});

test('Sign out emits one pc_signed_out with the npcId, sends POST /logout and closes the open desktop', async () => {
    const s = setup();
    await s.signIn('hot_desk', 'sokafor', 'right-sam');
    const closed = [];
    s.registerDesktop('hot_desk', (message) => closed.push(message));
    events.length = 0; calls.length = 0;
    assert.equal(await s.signOut('hot_desk'), true);
    assert.deepEqual(named('pc_signed_out'), [{ pcId: 'hot_desk', npcId: 'sam', reason: 'sign_out' }]);
    assert.equal(named('pc_signed_out:hot_desk').length, 1);
    assert.deepEqual(calls, [['logout', 'hot_desk']]);
    assert.deepEqual(closed, [SIGNED_OUT_MESSAGE]);
    assert.equal(SIGNED_OUT_MESSAGE, 'Signed out');
    assert.equal(s.has('hot_desk'), false);
    assert.equal(s.wasSignedIn('hot_desk'), true, 'signed-in PCs are remembered for tasks');
    // A second sign-out has nothing to end
    assert.equal(await s.signOut('hot_desk'), false);
    assert.equal(named('pc_signed_out').length, 1);
});

test('a container 403 drops the session locally: one pc_signed_out, no request', async () => {
    const s = setup();
    await s.signIn('hot_desk', 'sokafor', 'right-sam');
    events.length = 0; calls.length = 0;
    assert.equal(s.dropLocal('hot_desk'), true);
    assert.deepEqual(named('pc_signed_out'), [{ pcId: 'hot_desk', npcId: 'sam', reason: 'no_session' }]);
    assert.deepEqual(calls, []);
    assert.equal(s.has('hot_desk'), false);
    assert.equal(s.dropLocal('hot_desk'), false);
    assert.equal(named('pc_signed_out').length, 1);
});

test('a switch keeps the first session through a wrong password, then signs the first out and the second in', async () => {
    const s = setup();
    await s.signIn('hot_desk', 'sokafor', 'right-sam');
    events.length = 0;
    const wrong = await s.signIn('hot_desk', 'ishaw', 'nope');
    assert.equal(wrong.ok, false);
    assert.equal(s.get('hot_desk').npcId, 'sam', 'Sam is still signed in');
    assert.equal(named('pc_signed_out').length, 0);

    events.length = 0;
    await s.signIn('hot_desk', 'ishaw', 'right-ian');
    const order = events.filter(([n]) => n === 'pc_signed_out' || n === 'pc_signed_in');
    assert.deepEqual(order, [
        ['pc_signed_out', { pcId: 'hot_desk', npcId: 'sam', reason: 'switch' }],
        ['pc_signed_in', { pcId: 'hot_desk', npcId: 'ian', username: 'ishaw', via: 'password', previousNpcId: 'sam', firstAtPc: false }]
    ]);
    assert.equal(s.get('hot_desk').npcId, 'ian');
});

test('on load, password sessions are kept and marked restored; a claimed session ends with POST /logout', async () => {
    const s = setup();
    s.load({
        ian_pc: { npcId: 'ian', username: 'ishaw', displayName: 'Ian Shaw', via: 'password' },
        jake_pc: { npcId: 'jake', username: 'jbrooks', displayName: 'Jake Brooks', via: 'claim' }
    }, ['ian_pc', 'jake_pc', 'hot_desk']);
    await settle();
    assert.deepEqual(s.list(), [{ pcId: 'ian_pc', npcId: 'ian', username: 'ishaw', displayName: 'Ian Shaw', via: 'password' }]);
    assert.deepEqual(calls, [['logout', 'jake_pc']]);
    assert.deepEqual(named('pc_signed_out'), [{ pcId: 'jake_pc', npcId: 'jake', reason: 'claim_ended' }]);
    assert.equal(named('pc_signed_in').length, 0, 'a kept session is not a new sign-in');
    assert.deepEqual(s.signedInPcs().sort(), ['hot_desk', 'ian_pc', 'jake_pc']);

    events.length = 0;
    s.desktopOpened('ian_pc');
    assert.deepEqual(named('pc_desktop_opened'), [{ pcId: 'ian_pc', npcId: 'ian', via: 'password', restored: true }]);
    await s.signIn('hot_desk', 'sokafor', 'right-sam');
    events.length = 0;
    s.desktopOpened('hot_desk');
    assert.equal(named('pc_desktop_opened')[0].restored, false);
});

test('the sign-in screen reports its tiles as usernames and a list for mapping conditions', () => {
    const s = setup();
    s.screenShown('known_pc', [{ username: 'sokafor' }, { username: 'lfox' }]);
    assert.deepEqual(named('pc_signin_shown'), [{ pcId: 'known_pc', usernames: ['sokafor', 'lfox'], usernameList: 'sokafor,lfox' }]);
    assert.equal(named('pc_signin_shown:known_pc').length, 1);
});

test('pc_signed_in tells a switch from a plain sign-in: previousNpcId and firstAtPc', async () => {
    // Task mappings tell "switched from Sam to Ian here" (previousNpcId) from "Ian signed in
    // here with no one signed in", and "the first sign-in at this PC" (firstAtPc) from a later one.
    const s = setup();
    await s.signIn('hot_desk', 'ishaw', 'right-ian');
    await s.signOut('hot_desk');
    await s.signIn('hot_desk', 'sokafor', 'right-sam');
    await s.signIn('hot_desk', 'ishaw', 'right-ian');
    assert.deepEqual(named('pc_signed_in').map(d => [d.npcId, d.previousNpcId, d.firstAtPc]), [
        ['ian', null, true],
        ['sam', null, false],
        ['ian', 'sam', false]
    ]);
    assert.deepEqual(named('pc_signed_out').map(d => [d.npcId, d.reason]), [['ian', 'sign_out'], ['sam', 'switch']]);

    // After a reload signedInPcs counts too, and a restored session is the previous account.
    const r = setup();
    r.load({ ian_pc: { npcId: 'ian', username: 'ishaw', displayName: 'Ian Shaw', via: 'password' } }, ['ian_pc', 'hot_desk']);
    await r.signIn('hot_desk', 'sokafor', 'right-sam');
    await r.signIn('ian_pc', 'sokafor', 'right-sam');
    await r.signIn('lockout_pc', 'sokafor', 'right-sam');
    assert.deepEqual(named('pc_signed_in').map(d => [d.pcId, d.previousNpcId, d.firstAtPc]), [
        ['hot_desk', null, false],
        ['ian_pc', 'ian', false],
        ['lockout_pc', null, true]
    ]);
});

// ── Access model step 9 (5.4): the claim and when it ends ──────────────────────────────

const CLAIM_ANSWER = (pcId, fields) => {
    if (fields.claim === 'owner' && pcId === 'dana_pc') {
        return { success: true, npcId: 'dana', username: 'dreyes', displayName: 'Dana Reyes', via: 'claim' };
    }
    if (fields.claim === 'owner') {
        throw Object.assign(new Error('Sign in required'), { status: 422, body: { success: false, message: 'Sign in required' } });
    }
    const acct = ACCOUNTS[fields.username];
    if (!acct || acct.password !== fields.password) {
        throw Object.assign(new Error('x'), { status: 422, body: { success: false, message: 'Incorrect username or password', attemptsLeft: null } });
    }
    return { success: true, npcId: acct.npcId, username: fields.username, displayName: acct.displayName, via: 'password' };
};

test('step 9: a claim sends claim owner with the workstation globals and emits one pc_signed_in with via claim', async () => {
    const s = setup({ answer: CLAIM_ANSWER });
    window.gameState = { globalVariables: { dana_pc_screen_locked: false, dana_pc_owner_away: true } };
    const r = await s.claim('dana_pc');
    assert.equal(r.ok, true);
    assert.deepEqual(calls, [['login', 'dana_pc', { claim: 'owner', globals: { dana_pc_screen_locked: false, dana_pc_owner_away: true } }]]);
    assert.deepEqual(named('pc_signed_in'), [{ pcId: 'dana_pc', npcId: 'dana', username: 'dreyes', via: 'claim', previousNpcId: null, firstAtPc: true }]);
    assert.equal(named('pc_signed_in:dana_pc').length, 1);
    assert.deepEqual(s.get('dana_pc'), { pcId: 'dana_pc', npcId: 'dana', username: 'dreyes', displayName: 'Dana Reyes', via: 'claim' });
    // A refused claim keeps no session and emits nothing (the sign-in screen opens instead)
    events.length = 0;
    const refused = await s.claim('ian_pc');
    assert.equal(refused.ok, false);
    assert.equal(refused.reason, 'refused');
    assert.equal(s.has('ian_pc'), false);
    assert.deepEqual(events, []);
    delete window.gameState;
});

test('step 9: a claim ends on the owner\'s return and on the auto lock; a password session on neither', async () => {
    const s = setup({ answer: CLAIM_ANSWER });
    const closed = [];
    await s.claim('dana_pc');
    s.registerDesktop('dana_pc', (msg) => closed.push(msg));
    await s.signIn('ian_pc', 'ishaw', 'right-ian');
    events.length = 0; calls.length = 0;
    await s.ownerReturned('ian_pc');
    await s.screenAutoLocked('ian_pc');
    assert.equal(s.has('ian_pc'), true, 'a password session is kept');
    assert.deepEqual(calls, []);
    await s.ownerReturned('dana_pc');
    assert.equal(s.has('dana_pc'), false);
    assert.deepEqual(calls, [['logout', 'dana_pc']]);
    assert.deepEqual(named('pc_signed_out'), [{ pcId: 'dana_pc', npcId: 'dana', reason: 'owner_returned', firstAtPc: true }]);
    assert.deepEqual(closed, ['Dana Reyes is back at the desk']);
    // The next claim there is not the first; the auto lock ends it with "The screen locked"
    events.length = 0; closed.length = 0;
    await s.claim('dana_pc');
    assert.equal(named('pc_signed_in')[0].firstAtPc, false);
    s.registerDesktop('dana_pc', (msg) => closed.push(msg));
    await s.screenAutoLocked('dana_pc');
    assert.deepEqual(named('pc_signed_out'), [{ pcId: 'dana_pc', npcId: 'dana', reason: 'auto_locked', firstAtPc: false }]);
    assert.deepEqual(closed, ['The screen locked']);
});

test('step 9: the workstation events reach the claim through the dispatcher', async () => {
    const s = setup({ answer: CLAIM_ANSWER });
    const handlers = {};
    window.eventDispatcher.on = (pattern, cb) => { handlers[pattern] = cb; };
    s.listen();
    s.listen();   // idempotent
    assert.deepEqual(Object.keys(handlers).sort(), ['network_device_unplugged', 'npc_borrowed_session:*', 'npc_sat_at:*', 'workstation_auto_locked:*', 'workstation_owner_returned:*']);
    await s.claim('dana_pc');
    events.length = 0;
    handlers['workstation_owner_returned:*']({ objectId: 'dana_pc', ownerId: 'dana' });
    await settle();
    assert.deepEqual(named('pc_signed_out').map(d => d.reason), ['owner_returned']);
    delete window.eventDispatcher.on;
});

test('step 9: on load, every claimed session restored from sessions is signed out, each with one pc_signed_out', async () => {
    const s = setup();
    s.load({
        dana_pc: { npcId: 'dana', username: 'dreyes', displayName: 'Dana Reyes', via: 'claim' },
        kai_pc: { npcId: 'kai', username: 'kbrennan', displayName: 'Kai Brennan', via: 'claim' },
        ian_pc: { npcId: 'ian', username: 'ishaw', displayName: 'Ian Shaw', via: 'password' }
    }, ['dana_pc', 'kai_pc', 'ian_pc']);
    await settle();
    assert.deepEqual(calls.sort(), [['logout', 'dana_pc'], ['logout', 'kai_pc']]);
    assert.deepEqual(named('pc_signed_out').map(d => [d.pcId, d.npcId, d.reason]).sort(),
        [['dana_pc', 'dana', 'claim_ended'], ['kai_pc', 'kai', 'claim_ended']]);
    assert.deepEqual(s.list().map(x => x.pcId), ['ian_pc']);
    assert.deepEqual(s.signedInPcs().sort(), ['dana_pc', 'ian_pc', 'kai_pc']);
});

test('step 9: the owner-present message names the owner and reports pc_in_use with whether the PC was signed in before', () => {
    const s = setup();
    s.inUseShown('dana_pc', 'dana');
    s.signedIn.add('dana_pc');
    s.inUseShown('dana_pc', 'dana');
    assert.deepEqual(named('pc_in_use'), [
        { pcId: 'dana_pc', ownerId: 'dana', signedInBefore: false },
        { pcId: 'dana_pc', ownerId: 'dana', signedInBefore: true }
    ]);
});

// Code review R1, m4: workstation_owner_returned fired while the claim was in flight
test('a claim granted after the owner has returned ends at once with owner_returned', async () => {
    const s = setup({ answer: CLAIM_ANSWER });
    window.workstationState = { presence: () => ({ ownerId: 'dana', present: true }) };
    const r = await s.claim('dana_pc');
    assert.equal(r.ok, false);
    assert.equal(r.reason, 'owner_returned');
    assert.equal(r.message, 'Dana Reyes is back at the desk');
    assert.equal(s.has('dana_pc'), false);
    assert.deepEqual(calls.map(c => c[0]), ['login', 'logout']);
    assert.deepEqual(named('pc_signed_out'), [{ pcId: 'dana_pc', npcId: 'dana', reason: 'owner_returned', firstAtPc: true }]);
    // The owner away: the claim stands
    window.workstationState = { presence: () => ({ ownerId: 'dana', present: false }) };
    events.length = 0;
    assert.equal((await s.claim('dana_pc')).ok, true);
    assert.equal(s.has('dana_pc'), true);
    delete window.workstationState;
});

// Code review R2, m3: workstation_auto_locked fired while the claim was in flight
test('a claim granted after the screen auto locked ends at once with auto_locked', async () => {
    const s = setup({
        answer: (pcId, fields) => {
            // The needs tick locks the screen while POST /login is answered
            window.gameState.globalVariables.dana_pc_screen_locked = true;
            return CLAIM_ANSWER(pcId, fields);
        }
    });
    window.gameState = { globalVariables: { dana_pc_screen_locked: false, dana_pc_owner_away: true } };
    window.workstationState = { presence: () => ({ ownerId: 'dana', present: false }) };
    const r = await s.claim('dana_pc');
    assert.equal(r.ok, false);
    assert.equal(r.reason, 'auto_locked');
    assert.equal(r.message, SCREEN_LOCKED_MESSAGE);
    assert.equal(s.has('dana_pc'), false);
    assert.deepEqual(calls.map(c => c[0]), ['login', 'logout']);
    assert.deepEqual(named('pc_signed_out'), [{ pcId: 'dana_pc', npcId: 'dana', reason: 'auto_locked', firstAtPc: true }]);
    // The screen still open after the answer: the claim stands
    const t = setup({ answer: CLAIM_ANSWER });
    window.gameState = { globalVariables: { dana_pc_screen_locked: false, dana_pc_owner_away: true } };
    assert.equal((await t.claim('dana_pc')).ok, true);
    assert.equal(t.has('dana_pc'), true);
    delete window.gameState;
    delete window.workstationState;
});

// ---------------------------------------------------------------- slice 9.3a step 8 (4.4)

const remoteAnswer = (pcId, fields) => {
    if (fields.password !== 'right-lena') {
        throw Object.assign(new Error('refused'), { status: 422, body: { success: false, message: 'Incorrect username or password', attemptsLeft: 4 } });
    }
    return { success: true, npcId: 'lena', username: 'lfox', displayName: 'Lena Fox', via: 'password',
        ...(fields.foothold ? { remote: true, footholdId: fields.foothold, host: 'HB-FIN-02' } : {}) };
};

test('9.3a: a remote sign-in sends the foothold and emits pc_signed_in with remote: true', async () => {
    const s = setup({ answer: remoteAnswer });
    const r = await s.signIn('lena_pc', 'lfox', 'right-lena', { foothold: 'jack_comms_port' });
    assert.equal(r.ok, true);
    assert.deepEqual(calls[0], ['login', 'lena_pc', { username: 'lfox', password: 'right-lena', foothold: 'jack_comms_port' }]);
    const [signedIn] = named('pc_signed_in');
    assert.equal(signedIn.remote, true);
    assert.equal(signedIn.footholdId, 'jack_comms_port');
    assert.deepEqual(s.get('lena_pc'), { pcId: 'lena_pc', npcId: 'lena', username: 'lfox', displayName: 'Lena Fox', via: 'password',
        remote: true, footholdId: 'jack_comms_port', host: 'HB-FIN-02' });
    assert.deepEqual(s.list().map(e => [e.pcId, e.remote, e.host]), [['lena_pc', true, 'HB-FIN-02']]);
    s.desktopOpened('lena_pc');
    assert.equal(named('pc_desktop_opened')[0].remote, true);
});

test('devices R m8c: a sign-in over a Wi-Fi foothold emits pc_signed_in and pc_signed_in:<pc> with footholdId wifi_office_lan', async () => {
    const s = setup({ answer: remoteAnswer });
    const r = await s.signIn('lena_pc', 'lfox', 'right-lena', { foothold: 'wifi_office_lan' });
    assert.equal(r.ok, true);
    assert.deepEqual(calls[0], ['login', 'lena_pc', { username: 'lfox', password: 'right-lena', foothold: 'wifi_office_lan' }]);
    const [signedIn] = named('pc_signed_in');
    assert.equal(signedIn.remote, true);
    assert.equal(signedIn.footholdId, 'wifi_office_lan', 'the lab\'s door_admin Wi-Fi mapping reads data.footholdId');
    const [perPc] = named('pc_signed_in:lena_pc');
    assert.equal(perPc?.footholdId, 'wifi_office_lan', 'and the per-PC event the mapping listens on carries it too');
});

test('9.3a: a local sign-in carries no remote fields, and a keyboard desktop answer settles a remote session', async () => {
    const s = setup({ answer: remoteAnswer });
    await s.signIn('lena_pc', 'lfox', 'right-lena');
    assert.equal(calls[0][2].foothold, undefined, 'no foothold sent');
    assert.equal(named('pc_signed_in')[0].remote, undefined);
    assert.equal(s.get('lena_pc').remote, undefined);
    await s.signIn('lena_pc', 'lfox', 'right-lena', { foothold: 'jack_comms_port' });
    assert.equal(s.get('lena_pc').remote, true);
    assert.equal(s.settle('lena_pc', { npcId: 'lena', username: 'lfox', via: 'password' }), true);
    assert.equal(s.get('lena_pc').remote, undefined, 'the server cleared the foothold');
    events.length = 0;
    s.desktopOpened('lena_pc');
    assert.equal(named('pc_desktop_opened')[0].remote, undefined);
});

test('9.3a: a 422 remoteBlocked emits pc_signin_failed with reason remote_blocked', async () => {
    const s = setup({ answer: () => { throw Object.assign(new Error('off'), { status: 422, body: { success: false, message: 'Remote sign-in is turned off on this PC', remoteBlocked: true } }); } });
    const r = await s.signIn('kiosk_pc', 'sokafor', 'whatever', { foothold: 'jack_comms_port' });
    assert.equal(r.ok, false);
    assert.equal(r.reason, 'remote_blocked');
    assert.equal(r.message, 'Remote sign-in is turned off on this PC');
    assert.deepEqual(named('pc_signin_failed'), [{ pcId: 'kiosk_pc', reason: 'remote_blocked', attemptsLeft: null }]);
    assert.equal(s.has('kiosk_pc'), false);
});

test('9.3a: an unplug ends exactly the sessions named in endedPcIds, closing their desktops with the reason', async () => {
    const s = setup({ answer: remoteAnswer });
    const handlers = {};
    window.eventDispatcher.on = (pattern, cb) => { handlers[pattern] = cb; };
    await s.signIn('lena_pc', 'lfox', 'right-lena', { foothold: 'jack_comms_port' });
    await s.signIn('door_box', 'lfox', 'right-lena', { foothold: 'jack_comms_port' });
    await s.signIn('sam_pc', 'lfox', 'right-lena');
    const closed = [];
    s.registerDesktop('door_box', (message, reason) => closed.push([message, reason]));
    events.length = 0; calls.length = 0;
    handlers['network_device_unplugged']({ jackId: 'comms_port', footholdId: 'jack_comms_port', endedPcIds: ['door_box', 'not_held'] });
    assert.deepEqual(s.list().map(e => e.pcId).sort(), ['lena_pc', 'sam_pc']);
    assert.deepEqual(named('pc_signed_out'), [{ pcId: 'door_box', npcId: 'lena', reason: 'link_dropped', remote: true, footholdId: 'jack_comms_port' }]);
    assert.deepEqual(closed, [['The link dropped', 'link_dropped']]);
    assert.equal(calls.length, 0, 'no request: the server already ended them');
    delete window.eventDispatcher.on;
});

// Review R1 (lab networks): the unplug happens at the jack, so no desktop is open to say "The
// link dropped". One toast names the hosts of the sessions it ended; an open desktop's own
// message covers that one; nothing ended, no toast.
test('9.3a: an unplug that ends sessions with no desktop open shows one toast naming their hosts', async () => {
    const hosts = { door_box: 'LW-DOOR01', lena_pc: 'HB-FIN-02', kiosk_pc: 'HB-KIOSK' };
    const s = setup({ answer: (pcId, fields) => ({ ...remoteAnswer(pcId, fields), ...(fields.foothold ? { host: hosts[pcId] } : {}) }) });
    const handlers = {};
    const toasts = [];
    window.eventDispatcher.on = (pattern, cb) => { handlers[pattern] = cb; };
    const options = [];
    window.gameAlert = (message, type, title, ms, opts) => { toasts.push([message, type, ms]); options.push(opts); };
    for (const pc of ['door_box', 'lena_pc', 'kiosk_pc']) await s.signIn(pc, 'lfox', 'right-lena', { foothold: 'jack_comms_port' });

    handlers['network_device_unplugged']({ jackId: 'comms_port', footholdId: 'jack_comms_port', endedPcIds: ['door_box'] });
    assert.deepEqual(toasts, [['Unplugged. Your session on LW-DOOR01 ended.', 'info', 5000]]);
    // Review R2 n1: host labels are author text, so the toast is plain text
    assert.deepEqual(options, [{ plainText: true }]);

    toasts.length = 0;
    const closed = [];
    s.registerDesktop('kiosk_pc', (message, reason) => closed.push([message, reason]));
    handlers['network_device_unplugged']({ jackId: 'comms_port', footholdId: 'jack_comms_port', endedPcIds: ['lena_pc', 'kiosk_pc'] });
    assert.deepEqual(closed, [['The link dropped', 'link_dropped']]);
    assert.deepEqual(toasts, [['Unplugged. Your session on HB-FIN-02 ended.', 'info', 5000]], 'the open desktop says it itself');

    toasts.length = 0;
    handlers['network_device_unplugged']({ jackId: 'comms_port', footholdId: 'jack_comms_port', endedPcIds: [] });
    handlers['network_device_unplugged']({ jackId: 'comms_port', footholdId: 'jack_comms_port', endedPcIds: ['not_held'] });
    assert.deepEqual(toasts, [], 'nothing ended, no toast');
    delete window.eventDispatcher.on;
    delete window.gameAlert;
});

// Review R2 n1: a remote session with no host label is named "a remote PC", never by its
// internal object id.
test('9.3a: the unplug toast never names a session by its internal PC id', async () => {
    const s = setup({ answer: (pcId, fields) => { const a = remoteAnswer(pcId, fields); delete a.host; return a; } });
    const handlers = {};
    const toasts = [];
    window.eventDispatcher.on = (pattern, cb) => { handlers[pattern] = cb; };
    window.gameAlert = (message) => toasts.push(message);
    await s.signIn('door_box', 'lfox', 'right-lena', { foothold: 'jack_comms_port' });
    assert.equal(s.get('door_box').host ?? null, null);
    handlers['network_device_unplugged']({ jackId: 'comms_port', footholdId: 'jack_comms_port', endedPcIds: ['door_box'] });
    assert.deepEqual(toasts, ['Unplugged. Your session on a remote PC ended.']);
    delete window.eventDispatcher.on;
    delete window.gameAlert;
});

test('unplugEndedMessage joins hosts and names none as null', () => {
    assert.equal(unplugEndedMessage([]), null);
    assert.equal(unplugEndedMessage(['A']), 'Unplugged. Your session on A ended.');
    assert.equal(unplugEndedMessage(['A', 'B']), 'Unplugged. Your sessions on A and B ended.');
    assert.equal(unplugEndedMessage(['A', 'B', 'C']), 'Unplugged. Your sessions on A, B and C ended.');
});

test('9.3a: the desktop close callback receives the reason (sign_out, no_session)', async () => {
    const s = setup();
    await s.signIn('hot_desk', 'sokafor', 'right-sam');
    const closed = [];
    s.registerDesktop('hot_desk', (message, reason) => closed.push([message, reason]));
    await s.signOut('hot_desk');
    await s.signIn('hot_desk', 'sokafor', 'right-sam');
    s.registerDesktop('hot_desk', (message, reason) => closed.push([message, reason]));
    s.dropLocal('hot_desk', { message: 'gone' });
    assert.deepEqual(closed, [['Signed out', 'sign_out'], ['gone', 'no_session']]);
});

test('9.3a: on load a remote session keeps remote, footholdId and host', () => {
    const s = setup();
    s.load({ lena_pc: { npcId: 'lena', username: 'lfox', displayName: 'Lena Fox', via: 'password', remote: true, footholdId: 'jack_comms_port', host: 'HB-FIN-02' },
        sam_pc: { npcId: 'sam', username: 'sokafor', displayName: 'Sam Okafor', via: 'password' } }, ['lena_pc', 'sam_pc']);
    assert.equal(s.get('lena_pc').host, 'HB-FIN-02');
    assert.equal(s.get('lena_pc').footholdId, 'jack_comms_port');
    assert.equal(s.get('sam_pc').remote, undefined);
});

// ── Access 9.2 H-4 (ACCESS_MODEL_SLICE_9_2_PLAN.md 6.4): guest claims and displacement ──

const GUEST_ANSWER = (pcId, fields) => (fields.claim === 'guest'
    ? { success: true, npcId: 'ian', username: 'ishaw', displayName: 'Ian Shaw', via: 'claim' }
    : (() => { throw Object.assign(new Error('Sign in required'), { status: 422, body: { message: 'Sign in required' } }); })());

test('H-4: a guest claim sends claim "guest", emits pc_signed_in via claim, and ends on the auto lock', async () => {
    const s = setup({ answer: GUEST_ANSWER });
    const r = await s.claim('hot_desk', { as: 'guest' });
    assert.equal(r.ok, true);
    assert.equal(calls[0][2].claim, 'guest');
    assert.equal(named('pc_signed_in')[0].via, 'claim');
    assert.equal(s.sessions.get('hot_desk').guest, true);
    const closed = [];
    s.registerDesktop('hot_desk', (m, why) => closed.push([m, why]));
    assert.equal(await s.ownerReturned('hot_desk'), false, 'an owner return never ends a guest claim');
    assert.equal(await s.screenAutoLocked('hot_desk'), true);
    assert.deepEqual(closed, [[SCREEN_LOCKED_MESSAGE, 'auto_locked']]);
    assert.deepEqual(named('pc_signed_out').map(d => d.reason), ['auto_locked']);
});

test('H-4: a guest claim ends on a reload like any claim', async () => {
    const s = setup();
    s.load({ hot_desk: { npcId: 'ian', username: 'ishaw', displayName: 'Ian Shaw', via: 'claim' } }, ['hot_desk']);
    await settle();
    assert.deepEqual(calls, [['logout', 'hot_desk']]);
    assert.deepEqual(named('pc_signed_out').map(d => d.reason), ['claim_ended']);
    assert.equal(s.has('hot_desk'), false);
});

test('H-4: npc_sat_at displaces a password, a claimed and a guest session: one logout, the message, reason displaced; a remote copy is kept', async () => {
    for (const kind of ['password', 'claim', 'guest']) {
        const s = setup();
        const handlers = {};
        window.eventDispatcher.on = (pattern, cb) => { handlers[pattern] = cb; };
        window.npcManager = { getNPC: id => ({ ian: { displayName: 'Ian Shaw' } }[id]) };
        s.listen();
        const session = { npcId: 'temp_user', username: 'temp', displayName: 'Temp', via: kind === 'guest' ? 'claim' : kind === 'remote' ? 'password' : kind };
        if (kind === 'guest') session.guest = true;
        if (kind === 'remote') Object.assign(session, { remote: true, footholdId: 'f1', host: 'HD-01' });
        s._replace('hot_desk', session);
        const closed = [];
        s.registerDesktop('hot_desk', (m, why) => closed.push([m, why]));
        events.length = 0;
        handlers['npc_sat_at:*']({ npcId: 'ian', objectId: 'hot_desk' });
        await settle();
        assert.deepEqual(calls, [['logout', 'hot_desk']], kind);
        assert.deepEqual(named('pc_signed_out').map(d => d.reason), ['displaced'], kind);
        assert.deepEqual(closed, [['Ian Shaw has signed in at this PC', 'displaced']], kind);
        assert.equal(s.has('hot_desk'), false);
        delete window.eventDispatcher.on;
        delete window.npcManager;
    }
    // A remote copy is not at the keyboard (core plan 5.4): kept, no logout, no event, its desktop stays open
    const s = setup();
    const handlers = {};
    window.eventDispatcher.on = (pattern, cb) => { handlers[pattern] = cb; };
    window.npcManager = { getNPC: id => ({ ian: { displayName: 'Ian Shaw' } }[id]) };
    s.listen();
    s._replace('hot_desk', { npcId: 'temp_user', username: 'temp', displayName: 'Temp', via: 'password', remote: true, footholdId: 'f1', host: 'HD-01' });
    const closed = [];
    s.registerDesktop('hot_desk', (m, why) => closed.push([m, why]));
    events.length = 0;
    handlers['npc_sat_at:*']({ npcId: 'ian', objectId: 'hot_desk' });
    await settle();
    assert.deepEqual(calls, []);
    assert.deepEqual(named('pc_signed_out'), []);
    assert.deepEqual(closed, []);
    assert.equal(s.has('hot_desk'), true);
    delete window.eventDispatcher.on;
    delete window.npcManager;
});

test('H-4: a remote session started while the NPC sat there is kept on npc_borrowed_session; none held, nothing sent', async () => {
    const s = setup();
    const handlers = {};
    window.eventDispatcher.on = (pattern, cb) => { handlers[pattern] = cb; };
    s.listen();
    handlers['npc_sat_at:*']({ npcId: 'ian', objectId: 'hot_desk' });
    await settle();
    assert.deepEqual(calls, [], 'no session, no logout');
    s._replace('hot_desk', { npcId: 'sam', username: 'sokafor', displayName: 'Sam Okafor', via: 'password', remote: true, footholdId: 'f1', host: 'HD-01' });
    events.length = 0;
    handlers['npc_borrowed_session:*']({ npcId: 'ian', objectId: 'hot_desk', met: true });
    await settle();
    assert.deepEqual(calls, []);
    assert.deepEqual(named('pc_signed_out'), []);
    assert.equal(s.has('hot_desk'), true);
    delete window.eventDispatcher.on;
});

test('H-4: a keyboard password copy is displaced on npc_borrowed_session: one logout, reason displaced', async () => {
    const s = setup();
    const handlers = {};
    window.eventDispatcher.on = (pattern, cb) => { handlers[pattern] = cb; };
    s.listen();
    s._replace('hot_desk', { npcId: 'sam', username: 'sokafor', displayName: 'Sam Okafor', via: 'password' });
    events.length = 0;
    handlers['npc_borrowed_session:*']({ npcId: 'ian', objectId: 'hot_desk', met: true });
    await settle();
    assert.deepEqual(calls, [['logout', 'hot_desk']]);
    assert.deepEqual(named('pc_signed_out').map(d => d.reason), ['displaced']);
    assert.equal(s.has('hot_desk'), false);
    delete window.eventDispatcher.on;
});

// Review R1 m4: an NPC sat down at the hot desk while the guest claim was in flight
test('R1 m4: a guest claim granted after someone sat down at the PC ends at once, displaced', async () => {
    const s = setup({ answer: GUEST_ANSWER });
    window.npcManager = { getNPC: id => ({ rosa: { displayName: 'Rosa Lane' } }[id]) };
    window.workstationState = { presence: () => ({ ownerId: null, present: null, userId: 'rosa', guestId: null }) };
    try {
        const r = await s.claim('hot_desk', { as: 'guest' });
        assert.equal(r.ok, false);
        assert.equal(r.reason, 'displaced');
        assert.equal(r.message, 'Rosa Lane has signed in at this PC');
        assert.equal(s.has('hot_desk'), false);
        assert.deepEqual(calls.map(c => c[0]), ['login', 'logout']);
        assert.deepEqual(named('pc_signed_out').map(d => d.reason), ['displaced']);
        // nobody at the PC: the claim stands
        window.workstationState = { presence: () => ({ ownerId: null, present: null, userId: null, guestId: 'ian' }) };
        assert.equal((await s.claim('hot_desk', { as: 'guest' })).ok, true);
    } finally {
        delete window.workstationState;
        delete window.npcManager;
    }
});

// q72: a 403 from a switched-off PC carries the server's reason, so the screen can say "off"
test('a 403 sign-in refusal carries the server reason (off at the keyboard, not_responding remotely)', async () => {
    for (const reason of ['off', 'not_responding']) {
        const s = setup({ answer: () => { throw Object.assign(new Error('x'), { status: 403, body: { success: false, message: 'm', reason } }); } });
        const r = await s.signIn('hot_desk', 'sokafor', 'right-sam');
        assert.equal(r.ok, false);
        assert.equal(r.error, true);
        assert.equal(r.status, 403);
        assert.equal(r.serverReason, reason);
        assert.equal(s.has('hot_desk'), false);
    }
    const s = setup({ answer: () => { throw Object.assign(new Error('x'), { status: 500 }); } });
    assert.equal((await s.signIn('hot_desk', 'sokafor', 'right-sam')).serverReason, null);
});

// Review R3 nit 4: a claim refused 403 off carries the server's reason too, as signIn does
test('a 403 claim refusal carries the server reason, owner or guest', async () => {
    for (const as of ['owner', 'guest']) {
        const s = setup({ answer: () => { throw Object.assign(new Error('x'), { status: 403, body: { success: false, message: 'This PC is off.', reason: 'off' } }); } });
        const r = await s.claim('hot_desk', { as });
        assert.equal(r.ok, false);
        assert.equal(r.serverReason, 'off', as);
        assert.equal(s.has('hot_desk'), false);
    }
});

// Review R2 n3 (q44): each sign-out that awaits /logout says pc_signing_out before the request
test('q44: Sign out, a claim ended by the owner and a restored claim say pc_signing_out before POST /logout', async () => {
    const s = setup();
    let release;
    const order = [];
    window.ApiClient.logout = (pcId) => { order.push(['logout', pcId]); return new Promise(r => { release = () => r({ success: true }); }); };
    window.eventDispatcher.emit = (name, data) => { events.push([name, data]); if (!name.includes(':')) order.push([name, data.reason]); };
    await s.signIn('hot_desk', 'sokafor', 'right-sam');
    order.length = 0;
    const out = s.signOut('hot_desk');
    await settle();
    assert.deepEqual(order, [['pc_signing_out', 'sign_out'], ['logout', 'hot_desk']], 'nothing signed out while /logout is slow');
    release();
    await out;
    assert.deepEqual(order.at(-1), ['pc_signed_out', 'sign_out']);

    s._replace('pc_a', { npcId: 'ann', username: 'ann', displayName: 'Ann', via: 'claim' });
    order.length = 0;
    const end = s._endClaim('pc_a', 'owner_returned', 'back');
    await settle();
    assert.deepEqual(order, [['pc_signing_out', 'owner_returned'], ['logout', 'pc_a']]);
    release();
    await end;

    order.length = 0;
    s._endRestoredClaim('pc_b', { npcId: 'ann' });
    await settle();
    assert.deepEqual(order, [['pc_signing_out', 'claim_ended'], ['logout', 'pc_b']]);
    release();
    await settle();
    assert.deepEqual(order.at(-1), ['pc_signed_out', 'claim_ended']);
});

// ── UI slice 6: locking a held session ──────────────────────────────────────────────

test('lockSession posts /lock_session, marks the session locked, closes the desktop, keeps it held', async () => {
    const s = setup();
    window.ApiClient.lockSession = async (pcId) => { calls.push(['lock', pcId]); return { success: true, pcId, locked: true }; };
    await s.signIn('hot_desk', 'sokafor', 'right-sam');
    const closed = [];
    s.registerDesktop('hot_desk', (message, reason) => closed.push([message, reason]));
    calls.length = 0;
    const r = await s.lockSession('hot_desk');
    assert.equal(r.ok, true);
    assert.deepEqual(calls, [['lock', 'hot_desk']]);
    // Still held and signed in, now locked
    assert.equal(s.has('hot_desk'), true);
    assert.equal(s.isLocked('hot_desk'), true);
    assert.equal(s.get('hot_desk').locked, true);
    assert.equal(s.wasSignedIn('hot_desk'), true);
    // The open desktop closed, and one pc_session_locked fired
    assert.deepEqual(closed, [['Locked. Sign in again to continue.', 'locked']]);
    assert.deepEqual(named('pc_session_locked'), [{ pcId: 'hot_desk', npcId: 'sam' }]);
});

// Merge (train 33) interaction: the hot-desk workstation events end claim/guest sessions
// only, so a borrow or guest-leave flow can neither end nor clear a locked password session.
test('a hot-desk owner-return or auto-lock never ends or clears a locked password session', async () => {
    const s = setup();
    window.ApiClient.lockSession = async (pcId) => ({ success: true, pcId, locked: true });
    await s.signIn('hot_desk', 'sokafor', 'right-sam');
    await s.lockSession('hot_desk');
    assert.equal(s.isLocked('hot_desk'), true);
    // A locked session is a password session; both hot-desk handlers guard on via === 'claim'.
    assert.equal(await s.ownerReturned('hot_desk'), false, 'owner return does not touch a password session');
    assert.equal(await s.screenAutoLocked('hot_desk'), false, 'auto lock does not touch a password session');
    assert.equal(s.has('hot_desk'), true, 'the session is still held');
    assert.equal(s.isLocked('hot_desk'), true, 'and still locked');
});

test('lockSession refuses when the player holds no session there, and never sends locked back', async () => {
    const s = setup();
    let posted = false;
    window.ApiClient.lockSession = async () => { posted = true; return { success: true }; };
    const r = await s.lockSession('hot_desk');
    assert.equal(r.ok, false);
    assert.equal(r.reason, 'no_session');
    assert.equal(posted, false, 'no request for a PC with no local session');
    // The client re-sends sessions to no one: a locked session is not part of any sync payload
    await s.signIn('hot_desk', 'sokafor', 'right-sam');
    window.ApiClient.lockSession = async (pcId) => ({ success: true, pcId, locked: true });
    await s.lockSession('hot_desk');
    const sent = JSON.stringify(calls);
    assert.ok(!sent.includes('"locked"'), 'the client never puts locked into an outbound request');
});

test('a server refusal (422) leaves the session unlocked and open', async () => {
    const s = setup();
    window.ApiClient.lockSession = async () => { throw Object.assign(new Error('x'), { status: 422, body: { success: false, message: 'No session is held at this PC' } }); };
    await s.signIn('hot_desk', 'sokafor', 'right-sam');
    const r = await s.lockSession('hot_desk');
    assert.equal(r.ok, false);
    assert.equal(r.reason, 'refused');
    assert.equal(s.isLocked('hot_desk'), false);
});

test('load restores a locked session and the locking capability; a reload keeps the lock', () => {
    const s = setup();
    s.load(
        { sam_pc: { npcId: 'sam', username: 'sokafor', displayName: 'Sam Okafor', via: 'password', locked: true },
          ian_pc: { npcId: 'ian', username: 'ishaw', displayName: 'Ian Shaw', via: 'password' } },
        ['sam_pc', 'ian_pc'],
        { lockingSupported: true }
    );
    assert.equal(s.lockingSupported(), true);
    assert.equal(s.isLocked('sam_pc'), true);
    assert.equal(s.get('sam_pc').locked, true);
    assert.equal(s.isLocked('ian_pc'), false);
    assert.equal(s.get('ian_pc').locked, undefined);
});

test('lockingSupported defaults to false when the scenario answer does not say so', () => {
    const s = setup();
    s.load({}, []);
    assert.equal(s.lockingSupported(), false);
});

test('canLock offers Lock only for a held password session while locking is supported', () => {
    const s = setup();
    s.load(
        { sam_pc: { npcId: 'sam', username: 'sokafor', displayName: 'Sam Okafor', via: 'password' },
          ian_pc: { npcId: 'ian', username: 'ishaw', displayName: 'Ian Shaw', via: 'password', locked: true } },
        ['sam_pc', 'ian_pc'],
        { lockingSupported: true }
    );
    // A claim session is held without a password (set directly: load ends restored claims)
    s.sessions.set('jake_pc', { npcId: 'jake', username: 'jbrooks', displayName: 'Jake Brooks', via: 'claim' });
    assert.equal(s.canLock('sam_pc'), true);
    assert.equal(s.canLock('jake_pc'), false, 'a claim has no password to unlock it');
    assert.equal(s.canLock('ian_pc'), false, 'an already-locked session is not offered Lock again');
    assert.equal(s.canLock('missing_pc'), false);
});

test('K-lock: canLock and lockSession take foothold, from and token credential sessions; never a relay or a routeless one', async () => {
    const s = setup();
    s.load({}, [], { lockingSupported: true });
    const cred = { npcId: 'lena', username: 'lfox', displayName: 'Lena Fox', via: 'credential', kind: 'saved_connection' };
    s.sessions.set('fh_pc', { ...cred, remote: true, footholdId: 'jack_comms_port' });
    s.sessions.set('from_pc', { ...cred, remote: true, fromPcId: 'sam_pc' });
    s.sessions.set('tok_pc', { ...cred, kind: 'token', remote: true, footholdId: 'jack_comms_port' });
    s.sessions.set('relay_pc', { ...cred, kind: 'assist_invite', relay: true });
    s.sessions.set('bare_pc', { ...cred });
    assert.equal(s.canLock('fh_pc'), true);
    assert.equal(s.canLock('from_pc'), true);
    assert.equal(s.canLock('tok_pc'), true);
    assert.equal(s.canLock('relay_pc'), false, 'a relay is the holder\'s screen');
    assert.equal(s.canLock('bare_pc'), false, 'no route back in');
    const posted = [];
    window.ApiClient.lockSession = async (pcId) => { posted.push(pcId); return { success: true, pcId, locked: true }; };
    assert.equal((await s.lockSession('fh_pc')).ok, true);
    assert.equal(s.isLocked('fh_pc'), true);
    assert.equal((await s.lockSession('relay_pc')).reason, 'refused');
    assert.deepEqual(posted, ['fh_pc'], 'only the lockable session is posted');
});

test('K-lock R1 n1: canLock is true for foothold and from sessions loaded in the server\'s own field names', () => {
    const s = setup();
    // The shape login_session_answer gives: remote true exactly when from or foothold is present
    s.load({
        fh_pc: { npcId: 'lena', username: 'lfox', displayName: 'Lena Fox', via: 'credential', kind: 'saved_connection', remote: true, footholdId: 'jack_comms_port', host: 'HB-FIN-02' },
        from_pc: { npcId: 'lena', username: 'lfox', displayName: 'Lena Fox', via: 'credential', kind: 'saved_connection', remote: true, fromPcId: 'sam_pc', fromHost: 'HB-SAM-01', host: 'HB-FIN-02' },
        bare_pc: { npcId: 'lena', username: 'lfox', displayName: 'Lena Fox', via: 'credential', kind: 'saved_connection' }
    }, [], { lockingSupported: true });
    assert.equal(s.canLock('fh_pc'), true);
    assert.equal(s.canLock('from_pc'), true);
    assert.equal(s.canLock('bare_pc'), false);
});

test('K-lock R1 m2: a token session past its expiry is not offered Lock and is never posted', async () => {
    const s = setup();
    s.load({}, [], { lockingSupported: true });
    const tok = { npcId: 'lena', username: 'lfox', displayName: 'Lena Fox', via: 'credential', kind: 'token', label: 'HB-FIN-02 sign-in token', remote: true, footholdId: 'jack_comms_port', host: 'HB-FIN-02' };
    s.sessions.set('live_pc', { ...tok, expiresAt: Date.now() + 60000 });
    s.sessions.set('old_pc', { ...tok, expiresAt: Date.now() - 1 });
    assert.equal(sessionLockable(s.sessions.get('live_pc')), true);
    assert.equal(sessionLockable(s.sessions.get('old_pc')), false);
    assert.equal(s.canLock('live_pc'), true);
    assert.equal(s.canLock('old_pc'), false);
    const posted = [];
    window.ApiClient.lockSession = async (pcId) => { posted.push(pcId); return { success: true, pcId, locked: true }; };
    assert.equal((await s.lockSession('old_pc')).ok, false);
    assert.deepEqual(posted, []);
});

test('K-lock R1 m2: a lock 422 for a token that expired in flight drops the session as token_expired', async () => {
    const s = setup();
    s.load({}, [], { lockingSupported: true });
    const closed = [];
    s.sessions.set('tok_pc', { npcId: 'lena', username: 'lfox', displayName: 'Lena Fox', via: 'credential', kind: 'token', label: 'HB-FIN-02 sign-in token', remote: true, footholdId: 'jack_comms_port', host: 'HB-FIN-02', expiresAt: Date.now() + 5000 });
    s.registerDesktop('tok_pc', (m, r) => closed.push([m, r]));
    window.ApiClient.lockSession = async () => {
        s.sessions.get('tok_pc').expiresAt = Date.now() - 1;
        throw Object.assign(new Error('refused'), { status: 422, body: { message: 'No session is held at this PC' } });
    };
    const r = await s.lockSession('tok_pc');
    assert.equal(r.ok, false);
    assert.equal(r.reason, 'token_expired');
    assert.equal(s.has('tok_pc'), false, 'the copy the server no longer holds is dropped');
    assert.deepEqual(closed, [['HB-FIN-02 sign-in token expired. Your session on HB-FIN-02 ended.', 'token_expired']]);
    assert.equal(named('pc_signed_out').at(-1).reason, 'token_expired');
    // A 422 for a live session stays a refusal with the server's words, and keeps the session
    s.sessions.set('fh_pc', { npcId: 'lena', username: 'lfox', displayName: 'Lena Fox', via: 'credential', kind: 'saved_connection', remote: true, footholdId: 'jack_comms_port' });
    window.ApiClient.lockSession = async () => { throw Object.assign(new Error('refused'), { status: 422, body: { message: 'No session is held at this PC' } }); };
    const r2 = await s.lockSession('fh_pc');
    assert.deepEqual([r2.reason, r2.message], ['refused', 'No session is held at this PC']);
    assert.equal(s.has('fh_pc'), true);
});

test('canLock is false when the server does not support locking', () => {
    const s = setup();
    s.load({ sam_pc: { npcId: 'sam', username: 'sokafor', displayName: 'Sam Okafor', via: 'password' } }, ['sam_pc'], { lockingSupported: false });
    assert.equal(s.canLock('sam_pc'), false);
});

test('lockSession never attempts to lock a password-free claim/guest session', async () => {
    const s = setup();
    let posted = false;
    window.ApiClient.lockSession = async () => { posted = true; return { success: true }; };
    s.load({}, [], { lockingSupported: true });
    s.sessions.set('jake_pc', { npcId: 'jake', username: 'jbrooks', displayName: 'Jake Brooks', via: 'claim' });
    const r = await s.lockSession('jake_pc');
    assert.equal(r.ok, false);
    assert.equal(r.reason, 'refused');
    assert.equal(posted, false, 'no POST /lock_session is sent for a password-free session');
    assert.equal(s.isLocked('jake_pc'), false);
});

test('route_ended: one host, two hosts, an open desktop closed with the line; an unplug keeps its own line', () => {
    const toastsSeen = [];
    window.gameAlert = (m) => toastsSeen.push(m);
    const s = setup();
    s.sessions.set('a_pc', { npcId: 'a', username: 'a', via: 'password', host: 'HB-FIN-02' });
    s.sessions.set('b_pc', { npcId: 'b', username: 'b', via: 'password', host: 'HB-FIN-03' });
    s.sessions.set('c_pc', { npcId: 'c', username: 'c', via: 'password', host: 'HB-FIN-04' });
    const closed = [];
    s.registerDesktop('c_pc', (message, reason) => closed.push([message, reason]));
    assert.deepEqual(s.linkDropped(['a_pc', 'b_pc', 'c_pc'], 'route_ended'), ['a_pc', 'b_pc', 'c_pc']);
    assert.deepEqual(toastsSeen, ['Your sessions on HB-FIN-02 and HB-FIN-03 ended: the sessions they went through were closed.'],
        'one toast names the hosts with no open desktop');
    assert.deepEqual(closed, [['Your session on HB-FIN-04 ended: the session it went through was closed.', 'link_dropped']],
        'the open desktop closes with its own host\'s line');
    assert.equal(named('pc_signed_out').length, 3);
    // One host
    toastsSeen.length = 0;
    s.sessions.set('a_pc', { npcId: 'a', username: 'a', via: 'password', host: 'HB-FIN-02' });
    s.linkDropped(['a_pc'], 'route_ended');
    assert.deepEqual(toastsSeen, ['Your session on HB-FIN-02 ended: the session it went through was closed.']);
    // An unplug keeps its line, at the toast and on an open desktop
    toastsSeen.length = 0;
    closed.length = 0;
    s.sessions.set('a_pc', { npcId: 'a', username: 'a', via: 'password', host: 'HB-FIN-02' });
    s.sessions.set('c_pc', { npcId: 'c', username: 'c', via: 'password', host: 'HB-FIN-04' });
    s.registerDesktop('c_pc', (message, reason) => closed.push([message, reason]));
    s.linkDropped(['a_pc', 'c_pc']);
    assert.deepEqual(toastsSeen, [unplugEndedMessage(['HB-FIN-02'])]);
    assert.match(closed[0][0], /link dropped/i);
    // Unknown ids drop nothing and toast nothing
    toastsSeen.length = 0;
    assert.deepEqual(s.linkDropped(['nope'], 'route_ended'), []);
    assert.deepEqual(toastsSeen, []);
    delete window.gameAlert;
});

// ---- keyring K3c: relay sessions (an assist invite; plan 8.3) ----

const { endedAssistMessage } = await import(dataUrl(readFileSync(join(js, 'utils/remote-host-text.js'), 'utf8')));

const RELAY_BODY = { success: true, npcId: 'ian', username: 'ishaw', displayName: 'Ian Shaw', relay: true, host: 'HB-FIN-02', kind: 'assist_invite' };

/** A sessions mirror whose loginWithCredential answers `body` and records the route it was sent. */
function relaySetup(body = RELAY_BODY) {
    const s = setup();
    window.ApiClient.loginWithCredential = async (pcId, credentialId, route) => { calls.push(['loginWithCredential', pcId, credentialId, route]); return { ...body }; };
    return s;
}

test('the relay ended line is the same text as remote-host-text.js endedAssistMessage', () => {
    for (const name of ['Ian Shaw', '', null, undefined, 'A <b>Name</b>']) {
        assert.equal(relayEndedMessage(name), endedAssistMessage(name));
    }
    assert.equal(relayEndedMessage('Ian Shaw'), 'Ian Shaw ended the remote assist.');
    assert.equal(relayEndedMessage(null), 'The account holder ended the remote assist.');
    assert.equal(setup().relayEndedLine('Ian Shaw'), relayEndedMessage('Ian Shaw'));
});

test('the pc-sessions.js header describes the relay,', () => {
    const src = readFileSync(join(js, 'systems/pc-sessions.js'), 'utf8');
    const header = src.slice(0, src.indexOf('*/'));
    assert.match(header, /Relay sessions/);
    assert.match(header, /relay_ended/);
    assert.match(header, /endedRelayPcIds/);
});

test('a relay sign-in sends route { relay: true } and never relay: false for a foothold or plain one', async () => {
    const s = relaySetup();
    await s.signInWithCredential('fin_pc', 'inv1', { relay: true });
    assert.deepEqual(calls[0][3], { relay: true });
    calls.length = 0;
    await s.signInWithCredential('fin_pc', 'inv1', { relay: true, foothold: 'jack' });
    assert.deepEqual(calls[0][3], { relay: true }, 'relay wins over a foothold');
    calls.length = 0;
    await s.signInWithCredential('fin_pc', 'inv1', { foothold: 'jack' });
    assert.deepEqual(calls[0][3], { foothold: 'jack' });
    calls.length = 0;
    await s.signInWithCredential('fin_pc', 'inv1');
    assert.deepEqual(calls[0][3], {});
    calls.length = 0;
    await s.signInWithCredential('fin_pc', 'inv1', { relay: false });
    assert.deepEqual(calls[0][3], {}, 'relay: false is not sent');
});

test('a relay session is public with relay and host, never remote or footholdId', async () => {
    const s = relaySetup();
    const r = await s.signInWithCredential('fin_pc', 'inv1', { relay: true });
    assert.equal(r.ok, true);
    assert.equal(r.session.relay, true);
    assert.equal(r.session.host, 'HB-FIN-02');
    assert.equal('remote' in r.session, false);
    assert.equal('footholdId' in r.session, false);
    assert.equal(s.isRelay('fin_pc'), true);
    assert.equal(s.isRelay('other'), false);
    assert.equal(s.hasRelay(), true);
    // A plain credential session is not a relay
    const s2 = relaySetup({ ...RELAY_BODY, relay: undefined, host: undefined });
    await s2.signInWithCredential('fin_pc', 'inv1');
    assert.equal(s2.isRelay('fin_pc'), false);
    assert.equal(s2.hasRelay(), false);
});

test('a relay sign-in is not the player\'s sign-in there: no signedIn entry, firstAtPc false, event carries relay', async () => {
    const s = relaySetup();
    await s.signInWithCredential('fin_pc', 'inv1', { relay: true });
    assert.equal(s.wasSignedIn('fin_pc'), false);
    const ev = named('pc_signed_in');
    assert.equal(ev.length, 1);
    assert.equal(ev[0].firstAtPc, false);
    assert.equal(ev[0].relay, true);
    assert.equal(ev[0].kind, 'assist_invite');
    assert.equal('remote' in ev[0], false);
});

test('heldAtKeyboard is false for a relay and true for a keyboard session', async () => {
    const s = relaySetup();
    await s.signInWithCredential('fin_pc', 'inv1', { relay: true });
    assert.equal(s.heldAtKeyboard('fin_pc'), false);
    assert.equal(s.has('fin_pc'), true, 'the session is still held');
    assert.equal(s.heldAtKeyboard('nope'), false);
    const s2 = setup();
    await s2.signIn('hot_desk', 'sokafor', 'right-sam');
    assert.equal(s2.heldAtKeyboard('hot_desk'), true);
});

test('load never holds a relay session the server sent, and arms nothing', () => {
    const s = setup();
    s.load({ fin_pc: { npcId: 'ian', username: 'ishaw', via: 'credential', relay: true, host: 'HB-FIN-02' } }, ['fin_pc']);
    assert.equal(s.has('fin_pc'), false);
    assert.equal(s.hasRelay(), false);
});

test('displaced: the holder sitting down keeps the relay; someone else ends it', async () => {
    const s = relaySetup();
    await s.signInWithCredential('fin_pc', 'inv1', { relay: true });
    assert.equal(await s.displaced('fin_pc', 'Ian Shaw', 'ian'), false);
    assert.equal(s.has('fin_pc'), true);
    assert.equal(named('pc_signed_out').length, 0);
    assert.equal(await s.displaced('fin_pc', 'Dana', 'dana'), true);
    assert.equal(s.has('fin_pc'), false);
    assert.equal(named('pc_signed_out').at(-1).reason, 'displaced');
});

test('displaced: a non-relay session of the same NPC still ends (the holder rule is relay only)', async () => {
    const s = setup();
    await s.signIn('hot_desk', 'sokafor', 'right-sam');
    assert.equal(await s.displaced('hot_desk', 'Sam Okafor', 'sam'), true);
    assert.equal(s.has('hot_desk'), false);
});

test('relayAnswer ends only relay sessions named in endedRelayPcIds', async () => {
    const s = relaySetup();
    await s.signInWithCredential('fin_pc', 'inv1', { relay: true });
    s.sessions.set('kb_pc', { npcId: 'sam', username: 'sokafor', via: 'password' });
    assert.deepEqual(s.relayAnswer({ endedRelayPcIds: ['kb_pc', 'ghost_pc', '', 7] }), [], 'a keyboard session and unknown ids are left alone');
    assert.equal(s.has('kb_pc'), true);
    assert.equal(s.has('fin_pc'), true);
    assert.deepEqual(s.relayAnswer({}), []);
    assert.deepEqual(s.relayAnswer(null), []);
    assert.deepEqual(s.relayAnswer({ endedRelayPcIds: 'fin_pc' }), []);
    assert.deepEqual(s.relayAnswer({ endedRelayPcIds: ['kb_pc', 'fin_pc'] }), ['fin_pc']);
    assert.equal(s.has('fin_pc'), false);
    assert.equal(s.has('kb_pc'), true);
    const out = named('pc_signed_out');
    assert.equal(out.length, 1);
    assert.equal(out[0].reason, 'relay_ended');
    assert.equal(out[0].relay, true);
});

test('relay_ended: an open relay desktop closes with the ended line, and no toast; a closed one toasts it', async () => {
    const toastsSeen = [];
    window.gameAlert = (m, ...rest) => toastsSeen.push([m, rest[3]]);
    const s = relaySetup();
    await s.signInWithCredential('fin_pc', 'inv1', { relay: true });
    const closed = [];
    s.registerDesktop('fin_pc', (message, reason) => closed.push([message, reason]));
    s.relayAnswer({ endedRelayPcIds: ['fin_pc'] });
    assert.deepEqual(closed, [['Ian Shaw ended the remote assist.', 'relay_ended']]);
    assert.deepEqual(toastsSeen, []);
    // No desktop open: the same line is a plain-text toast
    await s.signInWithCredential('fin_pc', 'inv1', { relay: true });
    s.relayAnswer({ endedRelayPcIds: ['fin_pc'] });
    assert.deepEqual(toastsSeen, [['Ian Shaw ended the remote assist.', { plainText: true }]]);
    window.gameAlert = undefined;
});

test('linkDropped with relay_ended sends no logout and does not use the unplug line', async () => {
    const s = relaySetup();
    await s.signInWithCredential('fin_pc', 'inv1', { relay: true });
    const closed = [];
    s.registerDesktop('fin_pc', (message, reason) => closed.push([message, reason]));
    calls.length = 0;
    assert.deepEqual(s.linkDropped(['fin_pc'], 'relay_ended'), ['fin_pc']);
    assert.equal(calls.some(c => c[0] === 'logout'), false);
    assert.notEqual(closed[0][0], 'The link dropped');
    assert.equal(closed[0][1], 'relay_ended');
});

test('hookSyncAnswer registers one answer-only relayEnds part per sync instance and feeds relayAnswer', async () => {
    const parts = [];
    const sync = { registerPart: (name, def) => parts.push([name, def]) };
    window.stateSync = sync;
    const s = relaySetup();
    assert.equal(s.hookSyncAnswer(), true);
    assert.equal(s.hookSyncAnswer(), true);
    assert.equal(parts.length, 1, 'idempotent per instance');
    assert.equal(parts[0][0], 'relayEnds');
    assert.equal(typeof parts[0][1].onAnswer, 'function');
    assert.equal('body' in parts[0][1] || 'collect' in parts[0][1], false, 'answer-only: it sends nothing');
    await s.signInWithCredential('fin_pc', 'inv1', { relay: true });
    parts[0][1].onAnswer({ endedRelayPcIds: ['fin_pc'] });
    assert.equal(s.has('fin_pc'), false);
    // A new sync instance gets its own registration
    window.stateSync = { registerPart: (name, def) => parts.push([name, def]) };
    s.hookSyncAnswer();
    assert.equal(parts.length, 2);
    // No sync, or one without registerPart: no hook
    window.stateSync = undefined;
    assert.equal(relaySetup().hookSyncAnswer(), false);
    window.stateSync = {};
    assert.equal(relaySetup().hookSyncAnswer(), false);
    window.stateSync = undefined;
});

test('settle leaves a relay session untouched', async () => {
    const s = relaySetup();
    await s.signInWithCredential('fin_pc', 'inv1', { relay: true });
    assert.equal(s.settle('fin_pc', { remote: true, footholdId: 'jack' }), true);
    assert.equal(s.isRelay('fin_pc'), true);
    assert.notEqual(s.sessions.get('fin_pc').remote, true, 'no remote fields are merged into a relay');
    assert.notEqual(s.sessions.get('fin_pc').footholdId, 'jack');
});

test('displaced: the logout answer\'s endedPcIds end the onward sessions (K4)', async () => {
    const s = setup();
    await s.signIn('hot_desk', 'sokafor', 'right-sam');
    const dropped = [];
    s.linkDropped = (ids, why) => dropped.push([ids, why]);
    window.ApiClient.logout = async () => ({ success: true, endedPcIds: ['ops_pc', 'hot_desk'] });
    assert.equal(await s.displaced('hot_desk', 'Sam Okafor', 'sam'), true);
    assert.deepEqual(dropped, [[['ops_pc'], 'route_ended']], 'the displaced PC itself is not dropped twice');
});

test('a session answer with fromPcId carries fromPcId and fromHost; a plain remote one does not (K4)', async () => {
    const s = setup();
    window.ApiClient.login = async () => ({ success: true, npcId: 'sam', username: 'sokafor', remote: true, footholdId: null, host: 'OPS-PC', fromPcId: 'lena_pc', fromHost: 'LENA-PC' });
    const r = await s.signIn('ops_pc', 'sokafor', 'right-sam', { from: 'lena_pc' });
    assert.equal(r.session.fromPcId, 'lena_pc');
    assert.equal(r.session.fromHost, 'LENA-PC');
    window.ApiClient.login = async () => ({ success: true, npcId: 'sam', username: 'sokafor', remote: true, footholdId: 'fh1', host: 'OPS-PC' });
    const r2 = await s.signIn('ops_pc', 'sokafor', 'right-sam', { foothold: 'fh1' });
    assert.ok(!('fromPcId' in r2.session));
});

test('openedOrder rises with each open of a desktop session (K4)', async () => {
    const s = setup();
    await s.signIn('hot_desk', 'sokafor', 'right-sam');
    const a = s.openedOrder('hot_desk');
    await s.signIn('fin_pc', 'ishaw', 'right-ian').catch(() => {});
    const b = s.openedOrder('hot_desk');
    assert.ok(typeof a === 'number' && a > 0);
    assert.equal(b, a, 'another PC signing in does not move this one');
    s._markOpened('hot_desk');
    assert.ok(s.openedOrder('hot_desk') > a, 'opening it again raises its order');
});

// ---- keyring K5: token sessions (plan section 10): the timer, the line and the lasting-sign-in rule ----

const { tokenExpiredEndedMessage: tokenEndedText } = await import(dataUrl(readFileSync(join(js, 'utils/remote-host-text.js'), 'utf8')));
const { tokenExpiredEndedMessage: tokenEndedCopy } =
    await import(dataUrl(readFileSync(join(js, 'systems/pc-sessions.js'), 'utf8').split("'../utils/sync-before-fetch.js'").join(`'${dataUrl(readFileSync(join(js, 'utils/sync-before-fetch.js'), 'utf8'))}'`).split("'./mfa-client.js'").join(`'${dataUrl(readFileSync(join(js, 'systems/mfa-client.js'), 'utf8'))}'`).split("'./helpdesk-client.js'").join(`'${dataUrl(readFileSync(join(js, 'systems/helpdesk-client.js'), 'utf8'))}'`)));

const TOKEN_BODY = {
    success: true, npcId: 'lena', username: 'lfox', displayName: 'Lena Fox', via: 'credential', kind: 'token',
    label: 'HB-FIN-02 sign-in token', remote: true, footholdId: 'drop_box', host: 'HB-FIN-02', expiresInS: 600
};
const TOKEN_LINE = 'HB-FIN-02 sign-in token expired. Your session on HB-FIN-02 ended.';

function tokenSetup(body = TOKEN_BODY) {
    const s = setup();
    window.ApiClient.loginWithCredential = async (pcId, credentialId, route) => { calls.push(['loginWithCredential', pcId, credentialId, route]); return { ...body }; };
    return s;
}

test('the token ended line in pc-sessions.js is the same text as remote-host-text.js', () => {
    for (const [label, host] of [['HB-FIN-02 sign-in token', 'HB-FIN-02'], ['', ''], [null, undefined], ['A <b>token</b>', 'H & H']]) {
        assert.equal(tokenEndedCopy(label, host), tokenEndedText(label, host));
    }
    assert.equal(tokenEndedCopy('HB-FIN-02 sign-in token', 'HB-FIN-02'), TOKEN_LINE);
});

test('a token sign-in is no lasting sign-in: not in signedIn, firstAtPc false, and it keeps no expiresAt in the public session', async () => {
    const s = tokenSetup();
    const out = await s.signInWithCredential('fin_pc', 'lena_token', { foothold: 'drop_box' });
    assert.equal(out.ok, true);
    assert.equal(s.wasSignedIn('fin_pc'), false);
    assert.deepEqual(s.signedInPcs(), []);
    assert.equal(named('pc_signed_in')[0].firstAtPc, false);
    assert.equal(named('pc_signed_in')[0].token, true, 'the event says token so objectives ignore it');
    assert.equal('expiresAt' in s.get('fin_pc'), false);
    assert.equal(s.tokenSecondsLeft('fin_pc'), 600);
    // A password session at a PC the token session replaced still records the sign-in
    const pw = setup();
    await pw.signIn('fin_pc', 'sokafor', 'right-sam');
    assert.equal(pw.tokenSecondsLeft('fin_pc'), null);
});

test('load() keeps a token session with its time, off signedIn, and arms its timer', () => {
    mock.timers.enable({ apis: ['setTimeout', 'Date'] });
    try {
        const s = setup();
        const closed = [];
        window.gameAlert = undefined;
        s.load({ fin_pc: { ...TOKEN_BODY, restored: undefined } }, []);
        s.registerDesktop('fin_pc', (m, r) => closed.push([m, r]));
        assert.equal(s.has('fin_pc'), true);
        assert.equal(s.wasSignedIn('fin_pc'), false);
        assert.equal(s.tokenSecondsLeft('fin_pc'), 600);
        mock.timers.tick(599 * 1000);
        assert.deepEqual(closed, []);
        assert.equal(s.tokenSecondsLeft('fin_pc'), 1);
        mock.timers.tick(1000);
        assert.deepEqual(closed, [[TOKEN_LINE, 'token_expired']]);
        assert.equal(s.has('fin_pc'), false);
        assert.equal(named('pc_signed_out').at(-1).reason, 'token_expired', 'the event says why, as the desktop close reason does');
        assert.equal(calls.some(c => c[0] === 'logout'), false);
    } finally { mock.timers.reset(); }
});

test('a token session with no expiresInS has no timer and no figure', () => {
    mock.timers.enable({ apis: ['setTimeout', 'Date'] });
    try {
        const s = setup();
        s.load({ fin_pc: { ...TOKEN_BODY, expiresInS: undefined } }, []);
        assert.equal(s.tokenSecondsLeft('fin_pc'), null);
        mock.timers.tick(86400 * 1000 * 2);
        assert.equal(s.has('fin_pc'), true);
    } finally { mock.timers.reset(); }
});

test('noteTokenExpiry re-times the held token session and its timer; a non-token or absent PC is refused', async () => {
    mock.timers.enable({ apis: ['setTimeout', 'Date'] });
    try {
        const s = tokenSetup();
        await s.signInWithCredential('fin_pc', 'lena_token', { foothold: 'drop_box' });
        const closed = [];
        s.registerDesktop('fin_pc', (m, r) => closed.push([m, r]));
        assert.equal(s.noteTokenExpiry('fin_pc', 30), true);
        assert.equal(s.tokenSecondsLeft('fin_pc'), 30);
        mock.timers.tick(29 * 1000);
        assert.deepEqual(closed, []);
        mock.timers.tick(1000);
        assert.equal(closed.length, 1);
        assert.equal(s.noteTokenExpiry('fin_pc', 30), false);
        assert.equal(s.noteTokenExpiry('nope', 30), false);
        const pw = setup();
        await pw.signIn('hot_desk', 'sokafor', 'right-sam');
        assert.equal(pw.noteTokenExpiry('hot_desk', 30), false);
        // Out-of-range figures are ignored
        const t = tokenSetup();
        await t.signInWithCredential('fin_pc', 'lena_token', { foothold: 'drop_box' });
        for (const bad of [-1, 86401, NaN, '5', null]) assert.equal(t.noteTokenExpiry('fin_pc', bad), false);
        assert.equal(t.tokenSecondsLeft('fin_pc'), 600);
    } finally { mock.timers.reset(); }
});

test('the timer does nothing for a session that was signed out or replaced meanwhile', async () => {
    mock.timers.enable({ apis: ['setTimeout', 'Date'] });
    try {
        const s = tokenSetup();
        await s.signInWithCredential('fin_pc', 'lena_token', { foothold: 'drop_box' });
        await s.signOut('fin_pc');
        mock.timers.tick(700 * 1000);
        assert.equal(named('pc_signed_out').filter(d => d.reason === 'link_dropped' || d.reason === 'token_expired').length, 0);
        // replaced by a password sign-in: the old token timer must not drop the new session
        const t = tokenSetup();
        await t.signInWithCredential('fin_pc', 'lena_token', { foothold: 'drop_box' });
        window.ApiClient.login = async () => ({ success: true, npcId: 'sam', username: 'sokafor', displayName: 'Sam Okafor', via: 'password' });
        await t.signIn('fin_pc', 'sokafor', 'right-sam');
        mock.timers.tick(700 * 1000);
        assert.equal(t.has('fin_pc'), true);
    } finally { mock.timers.reset(); }
});

test('with no desktop open an expiring token toasts its line as plain text', async () => {
    mock.timers.enable({ apis: ['setTimeout', 'Date'] });
    const toastsSeen = [];
    window.gameAlert = (m, ...rest) => toastsSeen.push([m, rest[3]]);
    try {
        const s = tokenSetup();
        await s.signInWithCredential('fin_pc', 'lena_token', { foothold: 'drop_box' });
        mock.timers.tick(600 * 1000);
        assert.deepEqual(toastsSeen, [[TOKEN_LINE, { plainText: true }]]);
        assert.equal(s.takeEndedMessage('fin_pc')?.message, TOKEN_LINE);
    } finally { mock.timers.reset(); delete window.gameAlert; }
});

test('tokenExpired ids in one batch get the token line, the rest the batch reason', async () => {
    const toastsSeen = [];
    window.gameAlert = (m) => toastsSeen.push(m);
    const s = tokenSetup();
    await s.signInWithCredential('fin_pc', 'lena_token', { foothold: 'drop_box' });
    s.load({ ops_pc: { npcId: 'ian', username: 'ishaw', displayName: 'Ian Shaw', via: 'credential', kind: 'saved_connection', label: 'x', remote: true, footholdId: 'drop_box', host: 'HB-OPS-01' } }, []);
    // load() replaced the map: put the token session back
    await s.signInWithCredential('fin_pc', 'lena_token', { foothold: 'drop_box' });
    const closed = [];
    s.registerDesktop('fin_pc', (m) => closed.push(m));
    s.registerDesktop('ops_pc', (m) => closed.push(m));
    assert.deepEqual(s.linkDropped(['fin_pc', 'ops_pc'], 'route_ended', { tokenExpired: ['fin_pc'] }), ['fin_pc', 'ops_pc']);
    assert.equal(closed[0], TOKEN_LINE);
    assert.match(closed[1], /HB-OPS-01 ended/);
    delete window.gameAlert;
    // The same batch with no desktops open: the token line first, then the grouped batch toast
    const t = tokenSetup();
    window.gameAlert = (m) => toastsSeen.push(m);
    toastsSeen.length = 0;
    await t.signInWithCredential('fin_pc', 'lena_token', { foothold: 'drop_box' });
    t.linkDropped(['fin_pc'], 'route_ended', { tokenExpired: ['fin_pc'] });
    assert.deepEqual(toastsSeen, [TOKEN_LINE]);
    delete window.gameAlert;
});

test('a logout or sign-in answer naming tokenExpiredPcIds ends that token session with its line', async () => {
    const s = tokenSetup();
    await s.signInWithCredential('fin_pc', 'lena_token', { foothold: 'drop_box' });
    const closed = [];
    s.registerDesktop('fin_pc', (m, r) => closed.push([m, r]));
    s._dropEnded(['fin_pc', 'other'], 'kb_pc', ['fin_pc']);
    assert.deepEqual(closed, [[TOKEN_LINE, 'token_expired']]);
    // signOut passes the answer's tokenExpiredPcIds along
    const t = tokenSetup();
    await t.signInWithCredential('fin_pc', 'lena_token', { foothold: 'drop_box' });
    t.sessions.set('kb_pc', { npcId: 'sam', username: 'sokafor', displayName: 'Sam', via: 'password', remote: false, footholdId: null, host: null });
    window.ApiClient.logout = async () => ({ success: true, endedPcIds: ['fin_pc'], tokenExpiredPcIds: ['fin_pc'] });
    const closed2 = [];
    t.registerDesktop('fin_pc', (m, r) => closed2.push([m, r]));
    await t.signOut('kb_pc');
    assert.deepEqual(closed2, [[TOKEN_LINE, 'token_expired']]);
});

test('credentialRefusalReason maps expired:true to expired, after the other flags', async () => {
    const { credentialRefusalReason } = await import(dataUrl(readFileSync(join(js, 'systems/pc-sessions.js'), 'utf8').split("'../utils/sync-before-fetch.js'").join(`'${dataUrl(readFileSync(join(js, 'utils/sync-before-fetch.js'), 'utf8'))}'`).split("'./mfa-client.js'").join(`'${dataUrl(readFileSync(join(js, 'systems/mfa-client.js'), 'utf8'))}'`).split("'./helpdesk-client.js'").join(`'${dataUrl(readFileSync(join(js, 'systems/helpdesk-client.js'), 'utf8'))}'`)));
    assert.equal(credentialRefusalReason({ expired: true }), 'expired');
    assert.equal(credentialRefusalReason({ expired: true, wrongPc: true }), 'wrong_pc');
    assert.equal(credentialRefusalReason({}), 'no_longer_works');
});

test('an unplug event naming tokenExpiredPcIds ends that token session with the token line and the rest with the unplug line', async () => {
    const handlers = {};
    window.eventDispatcher = { emit: () => {}, on: (name, fn) => { handlers[name] = fn; } };
    const toastsSeen = [];
    window.gameAlert = (m) => toastsSeen.push(m);
    const s = tokenSetup();
    window.eventDispatcher = { emit: () => {}, on: (name, fn) => { handlers[name] = fn; } };
    await s.signInWithCredential('fin_pc', 'lena_token', { foothold: 'drop_box' });
    s.sessions.set('ops_pc', { npcId: 'ian', username: 'ishaw', via: 'credential', kind: 'saved_connection', host: 'HB-OPS-01' });
    s.listen();
    handlers['network_device_unplugged']({ jackId: 'comms_port', footholdId: 'drop_box', endedPcIds: ['fin_pc', 'ops_pc'], tokenExpiredPcIds: ['fin_pc'] });
    assert.deepEqual(toastsSeen, [TOKEN_LINE, unplugEndedMessage(['HB-OPS-01'])]);
    delete window.gameAlert;
});

// Looking round a signed-in machine: `look` and `looked` are held with the session and read
// with localOf(), never through get() or list().
const LOOK = [{ via: 'sudo', shape: 'sudo_rule', rule: '(root) NOPASSWD: /opt/deskbook/bin/dbctl *' }];
const SAM = { success: true, npcId: 'sam', username: 'sokafor', displayName: 'Sam Okafor', via: 'password' };
const local = { look: LOOK, looked: ['sudo', 'cron'] };

test('look and looked are held from every kind of session answer and kept out of publicSession', async () => {
    const s = setup({ answer: () => ({ ...SAM, ...local, localFindings: [{ id: 'x' }] }) });
    window.ApiClient.loginWithCredential = async () => ({ ...SAM, ...local });
    const plain = { pcId: 'a', npcId: 'sam', username: 'sokafor', displayName: 'Sam Okafor', via: 'password' };
    assert.deepEqual((await s.signIn('a', 'sokafor', 'right-sam')).session, plain);
    assert.deepEqual(s.get('a'), plain);
    assert.deepEqual(s.list(), [plain]);
    assert.deepEqual(s.localOf('a'), local);
    s.completeSecondStep('b', { ...SAM, ...local });
    await s.signInWithCredential('c', 'cred1');
    await s.claim('d');
    s.noteTechniqueSession('e', { ...SAM, ...local });
    for (const id of ['b', 'c', 'd', 'e']) assert.deepEqual(s.localOf(id), local, id);
    s.load({ f: { ...SAM, ...local }, g: SAM });
    assert.deepEqual(s.localOf('f'), local);
    assert.deepEqual(s.localOf('g'), {});
    assert.equal('look' in s.get('f'), false);
    assert.equal(s.localOf('nowhere'), null);
});

test('without look in the answers the held entry has exactly the keys it had', async () => {
    const s = setup({ answer: () => SAM });
    await s.signIn('a', 'sokafor', 'right-sam');
    assert.deepEqual(Object.keys(s.sessions.get('a')), ['remote', 'footholdId', 'host', 'npcId', 'username', 'displayName', 'via', 'restored', 'firstAtPc']);
    s.load({ a: { ...SAM, look: [], looked: [] } });
    assert.equal('look' in s.sessions.get('a'), false);
    assert.equal('looked' in s.sessions.get('a'), false);
});

test('a repeat grant, a container answer and noteLooked all update what is held', () => {
    const s = setup();
    const tech = { ...SAM, via: 'technique' };
    s.noteTechniqueSession('a', tech);
    s.noteTechniqueSession('a', { ...tech, ...local });
    assert.deepEqual(s.localOf('a'), local);
    s.noteTechniqueSession('a', { ...tech, looked: ['sudo', 'cron', 'perms'] }, null, null, true);
    assert.deepEqual(s.localOf('a').looked, ['sudo', 'cron', 'perms']);
    s.settle('a', { ...tech, looked: ['sudo', 'cron', 'perms', 'config'] });
    assert.equal(s.localOf('a').looked.length, 4);
    assert.deepEqual(s.localOf('a').look, LOOK);
    assert.equal(s.noteLooked('a', ['sudo']), true);
    assert.deepEqual(s.localOf('a').looked, ['sudo']);
    assert.equal(s.noteLooked('nowhere', ['sudo']), false);
});
