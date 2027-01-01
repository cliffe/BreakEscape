// A keypad closed while the server was still answering: a late yes opens the lock and says so
// (nothing pops open); a late no says nothing. The real pad, unlock-system.js and ApiClient.
// Run with: bin/test-js test/js/late-pad-unlock.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildStack, makeNetwork, settle, quickTimers, bootPage, payloads, deep } from './helpers/lock-step-real-stack.mjs';

for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};

const S = await buildStack();
const net = makeNetwork();
quickTimers();

const CONTENTS = [{ id: 'locker_note', type: 'notes', name: 'Note' }];
const PADS = {
    pin: { said: 'Correct PIN! The item is now unlocked.', enter: pad => { for (const d of '4821') pad.handleNumberInput(d); } },
    password: { said: 'Correct password! The item is now unlocked.', enter: pad => { pad.passwordField.value = 'opal'; pad.submitPassword(); } },
    combination: { said: 'Correct combination! The item is now unlocked.', enter: pad => { pad._handleUnlock(); } },
    cryptex: { said: 'Cryptex Unlocked! The end cap slides free.', enter: pad => { pad._handleSubmit(); } }
};
const OPEN = { name: 'open_object', patch: b => Object.assign(b, { hasContents: true, contents: deep(CONTENTS) }) };

function page(lockType, answers) {
    const log = bootPage(S);
    net.reset({ '/unlock': answers });
    // unlock-system.js reaches these two as page globals
    globalThis.startCombinationMinigame = window.startCombinationMinigame;
    globalThis.startCryptexMinigame = window.startCryptexMinigame;
    const data = deep(payloads.startRoom.objects.find(o => o.id === 'moira_locker'));
    delete data.secondStep;
    data.lockType = lockType;
    return { log, locker: { scenarioData: data, objectId: data.id, layer: 'L' } };
}

// Holds every request until released
function holdNetwork() {
    const answerNow = globalThis.fetch;
    const waiting = [];
    globalThis.fetch = async (...a) => { await new Promise(r => waiting.push(r)); return answerNow(...a); };
    return { release: i => waiting[i](), done: () => { globalThis.fetch = answerNow; } };
}

async function openAndEnter(lockType, locker) {
    window.handleUnlock(locker, 'item');
    await settle();
    const pad = window.MinigameFramework.currentMinigame;
    PADS[lockType].enter(pad);
    await settle(10);
    return pad;
}

const close = () => window.MinigameFramework.currentMinigame.closeByPlayer();   // the X
const unlockEvents = log => log.events.filter(e => e[0] === 'item_unlocked');

async function lateAnswer(lockType, answer) {
    const { log, locker } = page(lockType, [answer]);
    const net_ = holdNetwork();
    await openAndEnter(lockType, locker);
    close();
    net_.release(0);
    await settle(30);
    net_.done();
    return { log, locker };
}

for (const [lockType, p] of Object.entries(PADS)) {
    test(`${lockType}: late yes after the pad closed: unlocked, one item_unlocked, contents kept, nothing opens on top`, async () => {
        const { log, locker } = await lateAnswer(lockType, OPEN);
        assert.equal(locker.scenarioData.locked, false);
        assert.deepEqual(locker.scenarioData.contents, CONTENTS);
        assert.equal(locker.scenarioData.isUnlockedButNotCollected, true);
        assert.equal(unlockEvents(log).length, 1);
        assert.deepEqual(log.toasts.map(t => t[0]), [p.said]);
        assert.equal(window.MinigameFramework.currentMinigame, null);
        assert.equal(window.MinigameFramework.started.length, 1);
    });

    test(`${lockType}: pad reopened before the late yes: the open pad succeeds, and it unlocks once`, async () => {
        const { log, locker } = page(lockType, [OPEN]);
        const held = holdNetwork();
        await openAndEnter(lockType, locker);
        close();
        const second = await openAndEnter(lockType, locker);   // its own answer still out
        assert.equal(window.MinigameFramework.currentMinigame, second);
        held.release(0);
        await settle(10);
        assert.equal(second.gameResult?.success, true);
        await settle(30);
        held.release(1);
        await settle(30);
        held.done();
        assert.equal(window.MinigameFramework.currentMinigame, null);
        assert.equal(window.MinigameFramework.ended.at(-1).success, true);
        assert.equal(locker.scenarioData.locked, false);
        assert.deepEqual(locker.scenarioData.contents, CONTENTS);
        assert.equal(unlockEvents(log).length, 1);
    });
}

test('late refusal after the pad closed: stays locked, nothing said', async () => {
    const { log, locker } = await lateAnswer('pin', 'gate_code');
    assert.equal(locker.scenarioData.locked, true);
    assert.deepEqual(log.toasts, []);
    assert.deepEqual(unlockEvents(log), []);
});
