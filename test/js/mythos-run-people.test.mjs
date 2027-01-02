// systems/mythos-run.js, Mythos at a person: the role's uses, who can be cast at, the free refusals
// in order, the one question (the same for anyone bar the name and the mail) and the run's interface.
// Run with: node test/js/mythos-run-people.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { imp } from './support/network-view-harness.mjs';

const R = await imp('systems/mythos-run.js');
const M = await imp('minigames/network-view/mythos.js');

function world({ people = true, role = null, tokens = 3200, laptop = 'both', room = [], locked = false, target = {}, contact = true, revealed = true } = {}) {
    const apps = [];
    if (laptop === 'both' || laptop === 'feed') apps.push({ id: 'browser', type: 'osint-browser', laptopApp: { kind: 'osint-browser' } });
    if (laptop === 'both' || laptop === 'mail') apps.push({ id: 'mailapp', type: 'mail', laptopApp: { kind: 'mail' }, minigameData: { accountIds: ['me'] } });
    window.gameScenario = {
        networkView: { assistant: { name: 'Mythos', tokens: 3200, tokensGlobal: 'mythos_tokens', ...(people ? { people: true } : {}) } },
        playerRoles: [{ id: 'social', assistantUses: ['people'] }, { id: 'hacker', assistantUses: ['machines'] }, { id: 'all' }],
        social: {
            people: [{ id: 'p_ruth', forms: { first: 'Ruth', full: 'Ruth Okafor' } }, { id: 'p_sam', name: 'Sam <b>Lee</b>' }, { id: 'p_ann', name: 'Ann Cole' }],
            osint: { sites: [{ id: 'chirp', type: 'social', profiles: ['ruth', 'sam', 'ann'].map(n => (
                { person: `p_${n}`, npc: n, posts: [{ id: `post_${n}`, text: 'A post.', fact: `fact_${n}` }] })) }] },
            mailClient: {
                accounts: [{ id: 'me', kind: 'given', address: 'me@x.test' }],
                contacts: contact ? [
                    { id: 'c_ruth', person: 'p_ruth', targetId: 't_ruth', character: 'ruth_char', ...(revealed ? {} : { revealedBy: 'met_ruth' }) },
                    { id: 'c_sam', person: 'p_sam', targetId: 't_sam' }
                ] : []
            },
            phishTargets: [{ id: 't_ruth', character: 'ruth_char', ...target }, { id: 't_sam', requiredFactors: ['pretextRelevant'] }]
        }
    };
    window.gameState = { globalVariables: { mythos_tokens: tokens, ...(role ? { player_role: role } : {}) } };
    window.inventory = { items: laptop ? [{ scenarioData: { laptopDesktop: true, contents: apps } }] : [] };
    window.currentPlayerRoom = 'office';
    window.rooms = { office: { objects: Object.fromEntries(room.map(o => [o.scenarioData.type, o])) } };
    window.socialInfluence = { isLockedOut: (id, ch) => locked && id === 'ruth_char' && ch === 'email' };
    window.gameConfirm = undefined;
}

test('people off: no uses, nobody glances, today exactly', async () => {
    world({ people: false });
    assert.equal(R.mythosUses(), null);
    assert.equal(R.mythosPersonGlance('ruth'), null);
    assert.equal((await R.mythosPersonReach('ruth')).ok, false);
});

test('uses by the player_role global: people only, machines only, both when the role lists none', () => {
    world({ role: 'social' });
    assert.deepEqual(R.mythosUses(), ['people']);
    world({ role: 'hacker' });
    assert.deepEqual(R.mythosUses(), ['machines']);
    world({ role: 'all' });
    assert.deepEqual(R.mythosUses(), ['machines', 'people']);
    world({});
    assert.deepEqual(R.mythosUses(), ['machines', 'people']);
});

test('glance: a feed profile names them; mail only for a contact shown now; nobody else', () => {
    world({});
    assert.deepEqual(R.mythosPersonGlance('ruth'), { mail: true });
    assert.deepEqual(R.mythosPersonGlance('ann'), { mail: false });
    assert.equal(R.mythosPersonGlance('guard'), null);
    world({ revealed: false });
    assert.deepEqual(R.mythosPersonGlance('ruth'), { mail: false });
});

test('nothing new to read: no mail means a free line and no glow; with mail, tries alone are asked about', async () => {
    world({ laptop: 'both' });
    Object.assign(window.gameState.globalVariables, { se_intel_fact_ann: true, se_intel_fact_ruth: true });
    assert.deepEqual(R.mythosPersonGlance('ann'), { mail: false, quiet: true });
    const none = await R.mythosPersonReach('ann');
    assert.equal(none.reason, 'nothing_new');
    assert.equal(none.text, 'Nothing new to read about Ann Cole. Nothing spent.');
    assert.deepEqual(R.mythosPersonGlance('ruth'), { mail: true }, 'somebody with a mail address glows as ever');
    const r = await R.mythosPersonReach('ruth');
    assert.equal(r.ok, true);
    assert.equal(r.run.nothingNew, true);
});

test('nothing new to read with a mail address: a try is what must be afforded', async () => {
    world({ tokens: M.PEOPLE_COSTS.draft - 1 });
    window.gameState.globalVariables.se_intel_fact_ruth = true;
    const r = await R.mythosPersonReach('ruth');
    assert.equal(r.reason, 'no_tokens');
    assert.equal(r.need, M.PEOPLE_COSTS.draft);
});

test('the glow\'s feed check is kept about a second, then looks again', (t) => {
    t.mock.timers.enable({ apis: ['Date'] });
    world({});
    assert.deepEqual(R.mythosPersonGlance('ann'), { mail: false });
    window.gameState.globalVariables.se_intel_fact_ann = true;
    assert.deepEqual(R.mythosPersonGlance('ann'), { mail: false });
    t.mock.timers.tick(1001);
    assert.deepEqual(R.mythosPersonGlance('ann'), { mail: false, quiet: true });
});

test('a reach with a feed and mail on the same laptop: the run names them, target and both sprites', async () => {
    world({});
    const r = await R.mythosPersonReach('ruth');
    assert.equal(r.ok, true);
    assert.equal(r.run.name, 'Ruth Okafor');
    assert.equal(r.run.person, 'p_ruth');
    assert.equal(r.run.targetId, 't_ruth');
    assert.equal(r.run.npcId, 'ruth');
    assert.equal(r.run.feed.objectId, 'laptop_app_browser');
    assert.equal(r.run.mail.objectId, 'laptop_app_mailapp');
    assert.equal(r.run.settings.people, true);
});

test('feed only (no mail contact): targetId and mail are null, the feed is enough', async () => {
    world({ laptop: 'feed' });
    const r = await R.mythosPersonReach('ann');
    assert.equal(r.ok, true);
    assert.equal(r.run.targetId, null);
    assert.equal(r.run.mail, null);
});

test('no laptop: a workstation for the feed and a mail terminal in the player\'s room do', async () => {
    const ws = { active: true, scenarioData: { type: 'osint-workstation', minigameData: { siteIds: ['chirp'] } } };
    const mt = { active: true, scenarioData: { type: 'mail_terminal', minigameData: { accountIds: ['me'] } } };
    world({ laptop: null, room: [ws, mt] });
    const r = await R.mythosPersonReach('ruth');
    assert.equal(r.ok, true);
    assert.equal(r.run.feed, ws);
    assert.equal(r.run.mail, mt);
});

test('a mail app whose accounts are not usable is not a mail launcher', async () => {
    world({});
    window.inventory.items[0].scenarioData.contents[1].minigameData.accountIds = ['nobody'];
    const r = await R.mythosPersonReach('ruth');
    assert.equal(r.ok, false);
    assert.equal(r.reason, 'no_computer');
    assert.equal(r.text, 'You need a computer with their feed and your mail.');
});

test('an email that needs more than words is no free refusal: nothing shows before the question', async () => {
    for (const target of [{ serverJudge: true }, { requiredFactors: ['linkCredible'] }, { factors: [{ id: 'linkCredible' }] }]) {
        world({ target });
        assert.equal((await R.mythosPersonReach('ruth')).ok, true);
    }
});

test('needs more than words: posts still to read get their own question, priced at the posts only', async () => {
    world({ target: { serverJudge: true }, tokens: M.PEOPLE_COSTS.post });
    const asked = [];
    window.gameConfirm = async (text) => { asked.push(text); return true; };
    const r = await R.mythosPersonReach('ruth');
    assert.equal(r.ok, true, 'one post is all that must be afforded');
    assert.equal(r.run.readOnly, true);
    await R.mythosPersonAsk(r);
    assert.equal(asked[0], M.personQuestion({ name: 'Mythos', person: 'Ruth Okafor', left: M.PEOPLE_COSTS.post, mail: true, readOnly: true }).text);
    assert.match(asked[0], /^Mythos can only read about Ruth Okafor, not write to them: an email to them needs more than words\.\n/);
    assert.ok(asked[0].includes(`${M.tokensText(M.peopleMost(false))} at most`), asked[0]);
});

test('needs more than words and nothing new to read: said at once, free, after the other free answers', async () => {
    world({ target: { serverJudge: true }, tokens: 0 });
    window.gameState.globalVariables.se_intel_fact_ruth = true;
    const r = await R.mythosPersonReach('ruth');
    assert.equal(r.reason, 'needs_more');
    assert.equal(r.text, "Mythos only writes words, and an email to Ruth Okafor needs more: a page, or a check Mythos can't do. You can still do it yourself. Nothing sent.");
    world({ target: { requiredFactors: ['linkCredible'] } });
    window.gameState.globalVariables.se_intel_fact_ruth = true;
    assert.equal((await R.mythosPersonReach('ruth')).reason, 'needs_more');
    world({ target: { serverJudge: true }, locked: true });
    window.gameState.globalVariables.se_intel_fact_ruth = true;
    assert.equal((await R.mythosPersonReach('ruth')).reason, 'locked_out');
});

test('free refusals, in order: locked out, no computer, tokens', async () => {
    world({ target: { factors: [{ id: 'linkCredible', mode: 'advisory' }] }, locked: true, laptop: null, tokens: 0 });
    const lock = await R.mythosPersonReach('ruth');
    assert.equal(lock.reason, 'locked_out');
    assert.equal(lock.text, 'Ruth Okafor will not read your mail right now.');
    world({ laptop: null, tokens: 0 });
    assert.equal((await R.mythosPersonReach('ruth')).text, 'You need a computer with their feed and your mail.');
    assert.equal((await R.mythosPersonReach('ann')).text, 'You need a computer with their feed.');
    world({ tokens: 99 });
    const few = await R.mythosPersonReach('ruth');
    assert.equal(few.reason, 'no_tokens');
    assert.equal(few.text, 'Not enough Mythos tokens for this: 99 left, 100 needed. You can still work on them yourself.');
    world({ tokens: 100 });
    assert.equal((await R.mythosPersonReach('ruth')).ok, true);
});

test('a refusal never depends on how they would take an email: two people with different targets get the same lines', async () => {
    // Ruth's and Sam's targets differ in everything but what the refusals read
    for (const opts of [{ laptop: null }, { tokens: 0 }]) {
        world(opts);
        const a = await R.mythosPersonReach('ruth');
        const b = await R.mythosPersonReach('sam');
        assert.equal(a.reason, b.reason);
        assert.equal(a.text.replace('Ruth Okafor', 'X'), b.text.replace('Sam <b>Lee</b>', 'X'));
    }
});

test('the question is the same for every person bar the name and whether there is mail', async () => {
    world({});
    const asked = [];
    window.gameConfirm = async (text, yes, no) => { asked.push({ text, yes, no }); return true; };
    const ruth = await R.mythosPersonReach('ruth');
    const sam = await R.mythosPersonReach('sam');
    assert.equal(await R.mythosPersonAsk(ruth), true);
    assert.equal(await R.mythosPersonAsk(sam), true);
    assert.equal(asked[0].text.replace('Ruth Okafor', 'X'), asked[1].text.replace('Sam <b>Lee</b>', 'X'));
    assert.equal(asked[0].text, M.personQuestion({ name: 'Mythos', person: 'Ruth Okafor', left: 3200, mail: true }).text);
    const ann = await R.mythosPersonReach('ann');
    await R.mythosPersonAsk(ann);
    assert.equal(asked[2].text, M.personQuestion({ name: 'Mythos', person: 'Ann Cole', left: 3200, mail: false }).text);
    window.gameConfirm = async () => false;
    assert.equal(await R.mythosPersonAsk(ruth), false);
});

test('lines about a person: the role lines fill the assistant name', () => {
    world({});
    assert.equal(R.mythosPersonLine('onlyPeople'), 'Your Mythos only works on people. You can still hack it yourself.');
    assert.equal(R.mythosPersonLine('onlyMachines', { npcId: 'ruth' }), 'Your Mythos only hacks machines. You can still write to them yourself.');
    assert.equal(R.mythosPersonLine('notPerson', { npcId: 'guard' }), 'Nothing there for Mythos to work on.');
});

test('open loads mythos-people.js and hands the run over unchanged', async () => {
    world({});
    const r = await R.mythosPersonReach('ruth');
    const out = await R.mythosPersonOpen(r.run);
    // The world has no feed and no mail program: the feed half ends 'no-feed', the mail half 'no-mail', nothing spent.
    assert.equal(out.ended, 'no-mail');
    assert.equal(out.spent, 0);
    assert.equal(await R.mythosPersonOpen(null), null);
});

test('lines use the person\'s authored pronouns, else them; never guessed', async () => {
    const pronounsFor = (id, pronouns) => { window.gameScenario.social.people.find((p) => p.id === id).pronouns = pronouns; };
    world({ laptop: null, tokens: 0 });
    pronounsFor('p_ruth', 'she/her');
    pronounsFor('p_ann', 'xe/xem/xyr');
    assert.equal((await R.mythosPersonReach('ruth')).text, 'You need a computer with her feed and your mail.');
    assert.equal((await R.mythosPersonReach('ann')).text, 'You need a computer with xyr feed.');
    world({ tokens: 99 });
    pronounsFor('p_ruth', ['he', 'him', 'his']);
    assert.equal((await R.mythosPersonReach('ruth')).text, 'Not enough Mythos tokens for this: 99 left, 100 needed. You can still work on him yourself.');
    world({});
    pronounsFor('p_ruth', 'she/her');
    assert.equal(R.mythosPersonLine('onlyMachines', { npcId: 'ruth' }), 'Your Mythos only hacks machines. You can still write to her yourself.');
    assert.equal(R.mythosPersonLine('onlyMachinesTalk', { npcId: 'ann' }), 'Your Mythos only hacks machines. You can still talk to them yourself.', 'none authored: them');
});

test('pronounWords: authored forms only', () => {
    assert.deepEqual(M.pronounWords('She/Her'), { theyd: "she'd", them: 'her', their: 'her' });
    assert.deepEqual(M.pronounWords('he'), { theyd: "he'd", them: 'him', their: 'his' });
    assert.deepEqual(M.pronounWords(undefined), { theyd: "they'd", them: 'them', their: 'their' });
    assert.deepEqual(M.pronounWords('<b>/x'), { theyd: "they'd", them: 'them', their: 'their' }, 'nothing but letters');
    const they = { theyd: "they'd", them: 'them', their: 'their' };
    for (const mixed of ['she/they', 'they/she', 'He/They', 'they/he', ['she', 'they']]) assert.deepEqual(M.pronounWords(mixed), they, `mixed: ${mixed}`);
    assert.equal(M.fillLine('onlyMachines', M.pronounWords('she/they')).includes(' they '), false, 'never "to they"');
    assert.deepEqual(M.pronounWords('they/them'), they);
});

// ---- a run a reload cut off ----

const MARK = 'mythos-looked:g9:Mythos:mail-running';

function reloaded() {
    world();
    const kept = new Map(); // the harness page has no storage of its own
    Object.defineProperty(window, 'localStorage', { configurable: true, value: {
        getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: (k) => kept.delete(k) } });
    window.breakEscapeConfig = { gameId: 'g9' };
    const said = [];
    window.gameAlert = (text, type, title) => said.push({ text, type, title });
    return said;
}

test('after a reload the run is said to have been cut off once, when nothing is over the game, and the mark goes', (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const said = reloaded();
    const pace = R.INTERRUPTED_PACE.everyMs;
    R.markRunning({ name: 'Mythos' }, 'person', 'Ruth');
    R.forgetDraftMarks(); // what a reload leaves: storage only
    window.breakEscapeSessionOverlayShowing = true;
    R.sayInterrupted();
    assert.equal(window.localStorage.getItem(MARK), null, 'cleared at once');
    for (let i = 0; i < 4; i++) t.mock.timers.tick(pace);
    assert.deepEqual(said, [], 'not behind the Resume dialog');
    window.breakEscapeSessionOverlayShowing = false;
    window.MinigameFramework = { currentMinigame: {}, isOpen: () => false };
    for (let i = 0; i < 4; i++) t.mock.timers.tick(pace);
    assert.deepEqual(said, [], 'not over a minigame');
    window.MinigameFramework.currentMinigame = null;
    for (let i = 0; i < 6; i++) t.mock.timers.tick(pace);
    assert.deepEqual(said, [{ text: 'Mythos was interrupted while working on Ruth. Anything you paid for is kept.', type: 'info', title: 'Mythos' }]);
    R.sayInterrupted(); // the next load
    for (let i = 0; i < 4; i++) t.mock.timers.tick(pace);
    assert.equal(said.length, 1);
    delete window.breakEscapeConfig;
    delete window.MinigameFramework;
});

test('a run that ended leaves nothing to say', (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const said = reloaded();
    R.markRunning({ name: 'Mythos' }, 'mailbox', 'PC-1');
    R.clearRunning({ name: 'Mythos' });
    R.sayInterrupted();
    for (let i = 0; i < 4; i++) t.mock.timers.tick(R.INTERRUPTED_PACE.everyMs);
    assert.deepEqual(said, []);
    delete window.breakEscapeConfig;
});
