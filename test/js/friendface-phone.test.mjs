// q35 (docs/achitechture/FRIENDFACE_PHONE_ITEM_PLAN.md): systems/friendface-phone.js. Unread
// counts per held phone, the blip and its bark hold, open asks the server and clears the count,
// restore never blips, and an NPC whose phone is held becomes phone-less on the client.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FriendfacePhones, openFriendfacePhone, phoneKey, startKey, PHONE_TYPE, postTarget, defaultSocialSite, phoneSite, postOpenBlocked, postRunQuiet, installFriendfacePhones, POST_BUSY_TEXT } from '../../public/break_escape/js/systems/friendface-phone.js';
import { SocialFeed, liveDeps } from '../../public/break_escape/js/systems/social-feed.js';

const OWN = { type: PHONE_TYPE, id: 'mine', name: 'Your phone' };
const JAKE = { type: PHONE_TYPE, id: 'jake_phone', name: "Jake's phone", owner: 'jake' };

function harness(items = [], { held = false } = {}) {
    const log = [];
    const state = { held, items, timers: [] };
    const phones = new FriendfacePhones({
        items: () => state.items,
        held: () => state.held,
        play: () => log.push('play'),
        refresh: () => log.push('refresh'),
        every: (fn) => { state.timers.push(fn); return state.timers.length; },
        stop: (h) => { state.timers[h - 1] = null; },
        setNoPhone: (id) => log.push(['noPhone', id])
    });
    return { phones, log, state };
}

test('keys: an NPC phone is keyed by its owner, the player phone by @own; start keys', () => {
    assert.equal(phoneKey(JAKE), 'jake');
    assert.equal(phoneKey(OWN), '@own');
    assert.equal(startKey({ site: 'friendface', person: 'jake' }), 'friendface.jake');
    assert.equal(startKey({ site: 'friendface', person: null }), 'friendface');
    assert.equal(startKey({}), null);
});

test('no phone held: a post does nothing', () => {
    const { phones, log } = harness([]);
    assert.equal(phones.onPosted({ npcId: 'jake' }), false);
    assert.deepEqual(log, []);
});

test('the player phone counts every post; an NPC phone only its owner; one blip per post', () => {
    const { phones, log } = harness([OWN, JAKE, { type: 'notes' }]);
    phones.onPosted({ npcId: 'lena' });
    assert.equal(phones.badgeFor(OWN), 1);
    assert.equal(phones.badgeFor(JAKE), 0);
    phones.onPosted({ npcId: 'jake' });
    assert.equal(phones.badgeFor(OWN), 2);
    assert.equal(phones.badgeFor(JAKE), 1);
    assert.equal(log.filter((e) => e === 'play').length, 2);
    assert.equal(phones.badgeFor({ type: 'notes' }), 0);
});

test('only Jake\'s phone held: a post by someone else neither counts nor blips', () => {
    const { phones, log } = harness([JAKE]);
    assert.equal(phones.onPosted({ npcId: 'lena' }), false);
    assert.equal(phones.badgeFor(JAKE), 0);
    assert.deepEqual(log, []);
});

test('the bark hold: the sound waits, several posts give one sound when the hold ends; the badge counts at once', () => {
    const { phones, log, state } = harness([OWN], { held: true });
    phones.onPosted({ npcId: 'jake' });
    phones.onPosted({ npcId: 'lena' });
    assert.equal(phones.badgeFor(OWN), 2);
    assert.equal(log.filter((e) => e === 'play').length, 0);
    assert.equal(state.timers.length, 1, 'one poll, not one per post');
    assert.equal(phones.releaseHeld(), false, 'still held');
    state.held = false;
    assert.equal(phones.releaseHeld(), true);
    assert.equal(log.filter((e) => e === 'play').length, 1);
    assert.equal(state.timers[0], null, 'the poll stops');
    assert.equal(phones.releaseHeld(), false);
});

test('opening clears that phone\'s count only', () => {
    const { phones } = harness([OWN, JAKE]);
    phones.onPosted({ npcId: 'jake' });
    phones.clear(JAKE);
    assert.equal(phones.badgeFor(JAKE), 0);
    assert.equal(phones.badgeFor(OWN), 1);
});

test('syncOwners makes each held NPC phone\'s owner phone-less', () => {
    const { phones, log } = harness([OWN, JAKE]);
    phones.syncOwners();
    assert.deepEqual(log, [['noPhone', 'jake']]);
});

test('open: asks the server with the owner, clears, launches at the profile; merges no posts', async () => {
    const calls = [];
    const body = await openFriendfacePhone(JAKE, {
        request: async (npcId) => { calls.push(['request', npcId]); return { npcId, site: 'friendface', person: 'jake', feedPosts: { jake: {} } }; },
        restore: (fp) => calls.push(['restore', fp]),
        clear: (d) => calls.push(['clear', d.id]),
        launch: (p) => calls.push(['launch', p]),
        refused: (m) => calls.push(['refused', m])
    });
    assert.equal(body.site, 'friendface');
    assert.deepEqual(calls, [
        ['request', 'jake'],
        ['clear', 'jake_phone'],
        ['launch', { siteIds: ['friendface'], start: 'friendface.jake' }]
    ]);
    calls.length = 0;
    await openFriendfacePhone(OWN, {
        request: async (npcId) => { calls.push(['request', npcId]); return { site: 'friendface', person: null, feedPosts: {} }; },
        launch: (p) => calls.push(['launch', p.start])
    });
    assert.deepEqual(calls, [['request', null], ['launch', 'friendface']]);
});

test('review R1 M2: an open answered while a /feed_post is in flight leaves the live post its npc_posted, blip and task', async () => {
    const { phones, log } = harness([OWN]);
    const emitted = [];
    let answer;
    const inFlight = new Promise((resolve) => { answer = resolve; });
    const feed = new SocialFeed({
        send: () => inFlight,
        hasFeed: () => true,
        emit: (name, data) => { emitted.push(name); if (name.startsWith('npc_posted:')) phones.onPosted(data); },
        profileShown: () => false
    });
    const live = { npcId: 'jake', index: 0, site: 'friendface', person: 'jake', done: false, post: { id: 'p1', text: 'one' }, fact: null };
    const use = feed.onUse('jake');
    // The open's answer lands first and carries the same post (the server revealed it already)
    await openFriendfacePhone(OWN, {
        request: async () => ({ site: 'friendface', person: null, feedPosts: { jake: { site: 'friendface', person: 'jake', posts: [{ index: 0, post: live.post }] } } }),
        clear: (d) => phones.clear(d),
        launch: () => {}
    });
    assert.deepEqual(feed.revealed(), {}, 'the open merges nothing');
    answer(live);
    await use;
    assert.deepEqual(emitted, ['npc_posted:jake']);
    assert.equal(phones.badgeFor(OWN), 1);
    assert.equal(log.filter((e) => e === 'play').length, 1);
});

test('open refused by the server: nothing restored, nothing launched, the count stays', async () => {
    const calls = [];
    const err = Object.assign(new Error('no such phone'), { status: 403 });
    const body = await openFriendfacePhone(JAKE, {
        request: async () => { throw err; },
        restore: () => calls.push('restore'),
        clear: () => calls.push('clear'),
        launch: () => calls.push('launch'),
        refused: (m) => calls.push(['refused', m])
    });
    assert.equal(body, null);
    assert.deepEqual(calls, [['refused', 'You do not have that phone.']]);
    assert.equal(await openFriendfacePhone({ type: 'notes' }, {}), null);
});

test('with the real feed: a live post blips, a restore (reload, or an open) never does', () => {
    const { phones, log } = harness([OWN]);
    const feed = new SocialFeed({
        send: () => Promise.resolve(null),
        hasFeed: () => true,
        emit: (name, data) => { if (name.startsWith('npc_posted:')) phones.onPosted(data); },
        profileShown: () => false
    });
    feed.restore({ jake: { site: 'friendface', person: 'jake', posts: [{ index: 0, post: { id: 'p1', text: 'one' } }], done: false } });
    assert.equal(phones.badgeFor(OWN), 0);
    assert.equal(log.filter((e) => e === 'play').length, 0);
    feed.apply('jake', { npcId: 'jake', index: 1, site: 'friendface', person: 'jake', post: { id: 'p2', text: 'two' } });
    assert.equal(phones.badgeFor(OWN), 1);
    assert.equal(log.filter((e) => e === 'play').length, 1);
    // The same post again (an open's restore of a post already listed) adds nothing
    feed.restore({ jake: { site: 'friendface', person: 'jake', posts: [{ index: 1, post: { id: 'p2', text: 'two' } }] } });
    feed.apply('jake', { npcId: 'jake', index: 1, site: 'friendface', person: 'jake', post: { id: 'p2', text: 'two' } });
    assert.equal(phones.badgeFor(OWN), 1);
});

// ---- Open from the post toast (docs/achitechture/FRIENDFACE_PHONE_ITEM_PLAN.md) ----

const OSINT = { sites: [{ id: 'blog', type: 'web' }, { id: 'friendface', type: 'social', profiles: [{ person: 'jake' }, { person: 'kim' }, { person: 'ivy' }] }] };
const KIM = { type: PHONE_TYPE, id: 'kim_phone', owner: 'kim' };
const POST = { npcId: 'jake', postId: 'p1', site: 'friendface', person: 'jake' };

function targetHarness(items, shown = () => true) {
    const state = { items };
    const phones = new FriendfacePhones({ items: () => state.items, shown, osint: () => OSINT });
    return { phones, state };
}

test('postTarget: a post opens the poster; a reply the thread poster when shown, else the replier; missing ids null', () => {
    assert.equal(postTarget(POST), 'friendface.jake');
    const reply = { npcId: 'kim', site: 'friendface', person: 'kim', replyTo: 'p1', replyToNpc: 'jake', replyToPerson: 'jake' };
    assert.equal(postTarget(reply), 'friendface.jake');
    assert.equal(postTarget(reply, (site, person) => person !== 'jake'), 'friendface.kim');
    assert.equal(postTarget({ npcId: 'jake', person: 'jake' }), null);
    assert.equal(postTarget({ npcId: 'jake', site: 'friendface' }), null);
    assert.equal(postTarget(null), null);
});

test('defaultSocialSite / phoneSite: the first social site; an item site wins; an empty one falls back', () => {
    assert.equal(defaultSocialSite(OSINT), 'friendface');
    assert.equal(defaultSocialSite({ sites: [{ id: 'blog', type: 'web' }] }), null);
    assert.equal(defaultSocialSite({}), null);
    assert.equal(phoneSite({ site: 'other' }, OSINT), 'other');
    assert.equal(phoneSite({ site: '' }, OSINT), 'friendface');
    assert.equal(phoneSite({}, OSINT), 'friendface');
});

test('targetFor: none held, own, the poster\'s phone first, own on another site skipped, thread poster, a third NPC', () => {
    const none = targetHarness([{ type: 'notes' }]);
    assert.equal(none.phones.targetFor(POST), null);
    const own = targetHarness([OWN]);
    assert.deepEqual(own.phones.targetFor(POST), { phone: OWN, start: 'friendface.jake' });
    const both = targetHarness([OWN, JAKE]);
    assert.equal(both.phones.targetFor(POST).phone, JAKE, 'the poster\'s NPC phone beats the own phone');
    const elsewhere = targetHarness([{ ...OWN, site: 'blog' }]);
    assert.equal(elsewhere.phones.targetFor(POST), null, 'own phone on another site is skipped');
    const reply = { npcId: 'ivy', site: 'friendface', person: 'ivy', replyTo: 'p1', replyToNpc: 'jake', replyToPerson: 'jake' };
    const thread = targetHarness([JAKE]);
    assert.deepEqual(thread.phones.targetFor(reply), { phone: JAKE, start: 'friendface.jake' });
    const third = targetHarness([KIM]);
    assert.equal(third.phones.targetFor(POST), null, 'a third NPC\'s phone does not concern the post');
    assert.equal(third.phones.targetFor({ site: 'friendface', person: 'jake' }), null, 'no npc id');
});

test('openedSince: only an open at the post\'s profile or the poster\'s phone counts; a bag open at the home does not', () => {
    const { phones } = targetHarness([OWN, JAKE, KIM]);
    const mark = phones.openMark();
    phones.clear(OWN, 'friendface');
    assert.equal(phones.openedSince(mark, POST), false, 'own phone opened at the site home');
    phones.clear(OWN, 'friendface.kim');
    assert.equal(phones.openedSince(mark, POST), false, 'another profile');
    assert.equal(phones.openedSince(mark, { ...POST, npcId: 'kim', person: 'kim' }), true, 'Kim\'s own profile');
    phones.clear(OWN, 'friendface.jake');
    assert.equal(phones.openedSince(mark, POST), true);
    const later = phones.openMark();
    phones.post = null;
    phones.onPosted({ npcId: 'jake' });
    assert.equal(phones.openedSince(later, POST), false, 'a later post does not undo or redo anything');
    assert.equal(phones.openedSince(mark, POST), true, 'and stays true after a later post');
    const m2 = phones.openMark();
    phones.clear(JAKE, null);
    assert.equal(phones.openedSince(m2, POST), true, 'the poster\'s NPC phone');
});

test('openFriendfacePhone: start override only when the server site matches; unchanged without it', async () => {
    const run = async (extra) => {
        const calls = [];
        await openFriendfacePhone(JAKE, {
            request: async () => ({ site: 'friendface', person: 'jake' }),
            clear: (d, start) => calls.push(['clear', start]),
            launch: (p) => calls.push(['launch', p]),
            ...extra
        });
        return calls;
    };
    assert.deepEqual(await run({ start: 'friendface.kim', site: 'friendface' }), [['clear', 'friendface.kim'], ['launch', { siteIds: ['friendface'], start: 'friendface.kim' }]]);
    assert.deepEqual((await run({ start: 'friendface.kim', site: 'blog' }))[1][1].start, 'friendface.jake');
    assert.deepEqual((await run({}))[1][1], { siteIds: ['friendface'], start: 'friendface.jake' });
});

test('postOpenBlocked: each busy screen, the quiet ones, and what does not block', () => {
    const doc = (ids = [], confirm = false, styles = {}) => ({
        querySelector: (sel) => (confirm && sel === '.game-confirm-overlay' ? {} : null),
        getElementById: (id) => (ids.includes(id) ? { style: { display: styles[id] ?? 'block' } } : null)
    });
    const w = (extra = {}) => ({ document: doc(), ...extra });
    assert.equal(postOpenBlocked(w()), null);
    assert.equal(postOpenBlocked(w({ MinigameFramework: { currentMinigame: { _ending: false } } })), 'busy');
    assert.equal(postOpenBlocked(w({ MinigameFramework: { currentMinigame: { _ending: true } } })), null, 'a dying minigame does not count');
    assert.equal(postOpenBlocked(w({ currentConversationMinigameType: 'person-chat' })), 'busy');
    assert.equal(postOpenBlocked({ document: doc(['laptop-popup']) }), 'busy');
    assert.equal(postOpenBlocked({ document: doc(['lab-popup']) }), 'busy');
    assert.equal(postOpenBlocked({ document: doc(['lab-popup'], false, { 'lab-popup': 'none' }) }), null);
    assert.equal(postOpenBlocked({ document: doc(['laptop-popup'], false, { 'laptop-popup': '' }) }), null);
    assert.equal(postOpenBlocked(w({ npcManager: { scriptedConversationActive: () => true } })), 'busy');
    assert.equal(postOpenBlocked(w({ phoneRinger: { callActive: () => true } })), 'busy');
    assert.equal(postOpenBlocked(w({ phoneRinger: { callActive: () => false, current: () => ({ id: 'c1' }) } })), 'busy', 'a ringing, unanswered call');
    assert.equal(postOpenBlocked(w({ phoneRinger: { callActive: () => false, current: () => null } })), null);
    const phoneChat = (extra) => w({ MinigameFramework: { currentMinigame: { _ending: false, _sceneType: 'phone-chat', ...extra } } });
    assert.equal(postOpenBlocked(phoneChat({ currentNPCId: null, ui: { getCurrentView: () => 'contact-list' } })), null, 'phone contact list');
    assert.equal(postOpenBlocked(phoneChat({ currentNPCId: null, gameState: { isActive: false } })), null, 'phone list not built yet');
    assert.equal(postOpenBlocked(phoneChat({ currentNPCId: 'jake', ui: { getCurrentView: () => 'conversation' } })), 'busy', 'conversation open');
    assert.equal(postOpenBlocked(phoneChat({ currentNPCId: null, ui: { getCurrentView: () => 'conversation' } })), 'busy', 'not the list view');
    assert.equal(postOpenBlocked({ document: doc([], true) }), 'quiet', 'confirm overlay');
    assert.equal(postOpenBlocked({ document: doc(['ending-check-overlay']) }), 'quiet', 'ending check');
    assert.equal(postOpenBlocked(w({ playerIsKnockedOut: () => true })), 'quiet');
    assert.equal(postOpenBlocked(w({ endingCheck: { isCa: () => true, caEnded: () => true } })), 'quiet');
    assert.equal(postOpenBlocked(w({ endingCheck: { isCa: () => true, caEnded: () => false } })), null);
    assert.equal(postOpenBlocked(w({ closeInteractionMenu() {}, interactionMenuOpen: true })), null, 'the interaction menu does not block');
});

// Install cases: a fresh window each (installFriendfacePhones returns an existing w.friendfacePhones)
async function withInstall(opts, fn) {
    const alerts = [];
    const requests = [];
    const started = [];
    const win = {
        inventory: { items: (opts.items || []).map((scenarioData) => ({ scenarioData })) },
        gameScenario: { social: { osint: OSINT } },
        gameState: { globalVariables: {} },
        document: { querySelector: () => null, getElementById: () => null },
        gameAlert: (...a) => alerts.push(a),
        MinigameFramework: { mainGameScene: {}, currentMinigame: null, startMinigame: (...a) => { started.push(a); return opts.startResult === undefined ? {} : opts.startResult; } },
        ...(opts.win || {})
    };
    globalThis.window = win;
    try {
        const api = { post: async (path, body) => { requests.push([path, body]); if (opts.reject) throw Object.assign(new Error('x'), { status: 403 }); return { site: 'friendface', person: body.npc_id ? 'kim' : null }; } };
        const phones = installFriendfacePhones(api, {});
        await fn({ win, phones, alerts, requests, started });
    } finally { delete globalThis.window; }
}

test('openFriendfacePost: knocked out opens nothing and says nothing', async () => {
    await withInstall({ items: [OWN], win: { playerIsKnockedOut: () => true } }, async ({ win, alerts, requests, started }) => {
        await win.openFriendfacePost(POST);
        assert.deepEqual([alerts, requests, started], [[], [], []]);
    });
});

test('openFriendfacePost: busy gives one warning and no request; a confirm overlay is silent', async () => {
    const busy = { MinigameFramework: { currentMinigame: { _ending: false }, startMinigame() { throw new Error('no'); } } };
    await withInstall({ items: [OWN], win: busy }, async ({ win, alerts, requests }) => {
        await win.openFriendfacePost(POST);
        assert.deepEqual(alerts, [[POST_BUSY_TEXT, 'warning', 'Phone', 3000, { immediate: true, answersTap: true }]], 'answered at once, not the over-panel wait');
        assert.equal(requests.length, 0);
    });
    await withInstall({ items: [OWN], win: { document: { querySelector: () => ({}), getElementById: () => null } } }, async ({ win, alerts, requests }) => {
        await win.openFriendfacePost(POST);
        assert.deepEqual([alerts, requests], [[], []]);
    });
});

test('openFriendfacePost: no target shows the 403 text and asks nothing', async () => {
    await withInstall({ items: [] }, async ({ win, alerts, requests }) => {
        await win.openFriendfacePost(POST);
        assert.deepEqual(alerts, [['You do not have that phone.', 'warning', 'Phone', 3000, { immediate: true, answersTap: true }]]);
        assert.equal(requests.length, 0);
    });
});

test('openFriendfacePost: the poster\'s phone is gone, the own phone is used (npc_id null) at the post\'s profile', async () => {
    await withInstall({ items: [JAKE, OWN] }, async ({ win, requests, started }) => {
        win.inventory.items = win.inventory.items.filter((i) => i.scenarioData !== JAKE);
        await win.openFriendfacePost(POST);
        assert.deepEqual(requests, [['/friendface_phone', { npc_id: null }]]);
        assert.equal(started.length, 1);
        assert.equal(started[0][2].start, 'friendface.jake');
    });
});

test('press Open: another held toast for the same profile goes stale, one for another poster does not; a bag open drops nothing', async () => {
    await withInstall({ items: [OWN] }, async ({ win }) => {
        const d = liveDeps({}, win);
        const toasts = [];
        win.gameAlert = (msg, type, title, ms, opts) => { toasts.push(opts); return {}; };
        d.toast('Jake posted', 'Friendface', POST);
        d.toast('Jake posted again', 'Friendface', { ...POST, postId: 'p2' });
        d.toast('Kim posted', 'Friendface', { npcId: 'kim', postId: 'p3', site: 'friendface', person: 'kim' });
        assert.ok(toasts.every((o) => o.action && o.staleIf), 'all three carry Open and staleIf');
        const [jakeA, jakeB, kim] = toasts;
        assert.deepEqual([jakeA.staleIf(), jakeB.staleIf(), kim.staleIf()], [false, false, false]);
        await win.startFriendfacePhone(OWN);
        assert.deepEqual([jakeA.staleIf(), jakeB.staleIf(), kim.staleIf()], [false, false, false], 'a bag open of the own phone drops nothing');
        await win.openFriendfacePost(POST);
        assert.deepEqual([jakeA.staleIf(), jakeB.staleIf(), kim.staleIf()], [true, true, false]);
    });
});

test('openFriendfacePost: normal open starts the browser at the profile and clears that phone\'s badge only', async () => {
    await withInstall({ items: [OWN, JAKE] }, async ({ win, phones, requests, started }) => {
        phones.onPosted({ npcId: 'jake' });
        assert.equal(phones.badgeFor(JAKE), 1);
        assert.equal(phones.badgeFor(OWN), 1);
        await win.openFriendfacePost(POST);
        assert.equal(requests.length, 1);
        assert.deepEqual(requests[0][1], { npc_id: 'jake' });
        assert.equal(started.length, 1);
        assert.equal(started[0][0], 'osint-browser');
        assert.equal(started[0][2].start, 'friendface.jake', 'the post\'s profile, not the server\'s answer');
        assert.equal(phones.badgeFor(JAKE), 0);
        assert.equal(phones.badgeFor(OWN), 1, 'the own phone\'s badge is untouched');
    });
});

test('openFriendfacePost: busy turns true during the request, or the browser does not open: nothing starts or clears', async () => {
    const win = { MinigameFramework: { mainGameScene: {}, currentMinigame: null, startMinigame() { throw new Error('must not start'); } } };
    await withInstall({ items: [OWN], win }, async ({ win: w, phones, alerts }) => {
        phones.onPosted({ npcId: 'jake' });
        // The request resolves, then a minigame has opened by launch time
        const p = w.openFriendfacePost(POST);
        w.MinigameFramework.currentMinigame = { _ending: false };
        await p;
        assert.equal(phones.badgeFor(OWN), 1, 'badge kept');
        assert.equal(alerts.filter((a) => a[0] === POST_BUSY_TEXT).length, 1, 'a busy refusal inside launch warns');
    });
    // startMinigame refuses (null, a KO in flight): badge kept, no alert
    await withInstall({ items: [OWN], startResult: null }, async ({ win: w, phones, alerts }) => {
        phones.onPosted({ npcId: 'jake' });
        await w.openFriendfacePost(POST);
        assert.equal(phones.badgeFor(OWN), 1);
        assert.deepEqual(alerts, []);
    });
});

test('postRunQuiet: true in a fight, a knockout, the ending check, a concluded mission or an ended CA game', () => {
    const page = (extra = {}, ids = []) => ({ document: { getElementById: (id) => (ids.includes(id) ? {} : null) }, ...extra });
    assert.equal(postRunQuiet(page()), false);
    assert.equal(postRunQuiet({}), false, 'a bare window');
    assert.equal(postRunQuiet(page({ playerInFight: () => false, playerIsKnockedOut: () => false })), false);
    assert.equal(postRunQuiet(page({ playerInFight: () => true })), true, 'fight');
    assert.equal(postRunQuiet(page({ playerIsKnockedOut: () => true })), true, 'knockout');
    assert.equal(postRunQuiet(page({}, ['ending-check-overlay'])), true, 'ending check');
    assert.equal(postRunQuiet(page({ objectivesManager: { _conclusionHandled: true } })), true, 'concluded');
    assert.equal(postRunQuiet(page({ endingCheck: { isCa: () => true, caEnded: () => true } })), true, 'CA ended');
    assert.equal(postRunQuiet(page({ endingCheck: { isCa: () => true, caEnded: () => false } })), false, 'CA running');
    assert.equal(postRunQuiet(page({ playerInFight: () => { throw new Error('x'); } })), false, 'a broken check never hides a post');
});

test('with the real feed: a post hidden on arrival (or a reply to one) neither counts on the badge nor vibrates', () => {
    const { phones, log } = harness([OWN]);
    const w = { gameState: { globalVariables: { gone: true } } };
    const live = liveDeps({}, w);
    const feed = new SocialFeed({
        send: () => Promise.resolve(null), hasFeed: () => true, profileShown: () => false, postShown: live.postShown,
        emit: (name, data) => { if (name.startsWith('npc_posted:')) phones.onPosted(data); }
    });
    const post = (index, id, extra) => feed.apply('jake', { index, site: 'friendface', person: 'jake', post: { id, text: id, ...extra } });
    post(0, 'p1', { hideIf: 'gone' });
    post(1, 'p2', { replyTo: 'p1' });
    assert.equal(phones.badgeFor(OWN), 0);
    assert.equal(log.filter((e) => e === 'play').length, 0);
    post(2, 'p3', { hideIf: ['gone', 'never'] });
    assert.equal(phones.badgeFor(OWN), 1);
    assert.equal(log.filter((e) => e === 'play').length, 1);
});
