// Mythos at a person, the feed half (systems/mythos-people.js): it opens the real OSINT browser at the
// person's profile and reads the posts in page order through selectBlock, charging 100 a post just after
// it is read, marked so it is never charged twice. The real browser, wallet and intel files, in jsdom.
// Run with: node test/js/mythos-people-feed.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, readdirSync, statSync, rmSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'mythos-people-feed-'));
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
const put = (rel, text) => { mkdirSync(dirname(join(dir, rel)), { recursive: true }); writeFileSync(join(dir, rel), text); };
const copy = (rel) => put(rel, readFileSync(join(js, rel), 'utf8'));
const copyFolder = (rel) => {
    for (const name of readdirSync(join(js, rel))) {
        const sub = `${rel}/${name}`;
        if (statSync(join(js, sub)).isDirectory()) copyFolder(sub);
        else if (name.endsWith('.js')) copy(sub);
    }
};
// The copy list: the two minigame folders whole, the runner, and the helpers they import
copyFolder('minigames/network-view');
copyFolder('minigames/osint-browser');
for (const f of ['systems/mythos-people.js', 'systems/mythos-mail-plan.js', 'systems/mythos-mail-options.js', 'minigames/framework/base-minigame.js', 'minigames/framework/social-overlay.js',
    'utils/display-dashes.js', 'utils/escape-html.js', 'utils/author-html.js', 'ui/modal-stack.js', 'systems/global-writer.js',
    'systems/social-intel.js', 'utils/more-below.js', 'utils/scroll-cue.js', 'utils/conditional-text.js', 'utils/parse-literal.js',
    'utils/remote-host-text.js', 'utils/sync-before-fetch.js', 'systems/network-links.js', 'utils/compromise-bolt.js',
    'systems/mythos-run.js', 'utils/desktop-answer.js', 'utils/container-read.js', 'utils/read-action.js',
    'minigames/mail-client/mail-data.js']) copy(f); // mythos-people imports mythos-run, which reads mail contacts

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'https://game.example/break_escape/games/1' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
window.HTMLCanvasElement.prototype.getContext = function () { return { fillStyle: '', fillRect() {} }; };
window.stateSync = { sync: () => {} };
window.addNote = () => {};
window.eventDispatcher = { emit() {}, on() {}, off() {} };
const alerts = [];
window.gameAlert = (text) => { alerts.push(text); };

const imp = (rel) => import(pathToFileURL(join(dir, rel)));
const { OsintBrowserMinigame } = await imp('minigames/osint-browser/osint-browser-minigame.js');
const people = await imp('systems/mythos-people.js');
const { runOnPerson, workOnMail, PEOPLE_PACE, forgetPeopleMemory, postReadByMythos } = people;
const { PEOPLE_COSTS, assistantSettings } = await imp('minigames/network-view/mythos.js');
const { forgetAssistantMemory } = await imp('minigames/network-view/hail-runner.js');

// The browser's starter, as minigame-starters.js: the framework makes the scene and it becomes current
const opened = [];
window.MinigameFramework = {
    currentMinigame: null,
    startMinigame(type, c, params) {
        const container = document.createElement('div');
        document.body.appendChild(container);
        const scene = new OsintBrowserMinigame(container, params);
        scene._sceneType = type;
        this.currentMinigame = scene;
        scene.init();
        scene.start();
        opened.push(scene);
        return scene;
    },
    endMinigame() { const s = this.currentMinigame; this.currentMinigame = null; s?.cleanup?.(); }
};
window.startOsintBrowserMinigame = (sprite) => window.MinigameFramework.startMinigame('osint-browser', null,
    { launcherId: sprite?.scenarioData?.id, siteIds: sprite?.scenarioData?.minigameData?.siteIds });

const HOSTILE = '<img src=x onerror="window.__pwned=1">';
const TOKENS = 'mythos_tokens';

function social({ feedPosts = [] } = {}) {
    return {
        people: [{ id: 'ruth', forms: { full: 'Ruth Dale' } }, { id: 'sam', forms: { full: 'Sam Okoro' } }, { id: 'quiet', forms: { full: 'Quiet Person' } }],
        intelFacts: {
            ruth_10k: { text: 'Ruth runs the charity 10k.', subject: 'ruth' },
            ruth_dog: { text: 'Ruth has a dog called Biscuit.', subject: 'ruth' },
            ruth_held: { text: 'Ruth works in Finance.', subject: 'ruth' },
            ruth_boss: { text: `Ruth reports to ${HOSTILE}.`, subject: 'ruth' },
            ruth_feed: { text: 'Ruth is off to Leeds on Friday.', subject: 'ruth' },
            ruth_gone: { text: 'A withdrawn clue.', subject: 'ruth' },
            ...Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`sam_${i}`, { text: `Sam fact ${i}.`, subject: 'sam' }]))
        },
        osint: {
            sites: [
                { id: 'company', type: 'company-site', url: 'co.example', name: 'Company', pages: [{ id: 'home', title: 'Home', blocks: [{ id: 'c1', kind: 'p', text: 'Welcome' }] }] },
                { id: 'ff', type: 'social', url: 'friendface.example', name: 'friendface', profiles: [
                    { person: 'ruth', handle: '@ruth', posts: [
                        { id: 'p_10k', text: 'Training for the charity 10k!', fact: 'ruth_10k' },
                        { id: 'p_plain', text: 'Lovely weather today.' },
                        { id: 'p_held', text: 'Another day in Finance.', fact: 'ruth_held' },
                        { id: 'p_dog', text: 'Biscuit stole my sandwich.', fact: 'ruth_dog' },
                        { id: 'p_boss', text: `Meeting with ${HOSTILE}`, fact: 'ruth_boss' }
                    ] },
                    { person: 'sam', posts: Array.from({ length: 12 }, (_, i) => ({ id: `s_${i}`, text: `Sam post ${i}`, fact: `sam_${i}` })) },
                    { person: 'quiet', posts: [{ id: 'q1', text: 'Nothing much here.' }] }
                ] }
            ]
        },
        feedPosts
    };
}

function setup({ tokens = 6400, held = ['ruth_held'], feedPosts = [], globals = {} } = {}) {
    forgetAssistantMemory();
    forgetPeopleMemory();
    window.localStorage.clear();
    const s = social({ feedPosts });
    window.gameScenario = { social: s };
    window.socialFeed = { postsFor: (site, person) => (site === 'ff' && person === 'ruth' ? feedPosts : []), repliesFor: () => [], reactionsFor: () => [] };
    window.gameState = { globalVariables: { [TOKENS]: tokens, ...Object.fromEntries(held.map((f) => [`se_intel_${f}`, true])), ...globals } };
    window.breakEscapeConfig = { gameId: 'g1' };
    window.MinigameFramework.currentMinigame = null;
    Object.assign(PEOPLE_PACE, { postMs: 0, dwellMs: 0, loadMs: 50, sliceMs: 1, notedMs: 0, partMs: 0, resultMs: 0, charMs: 0, quickTryMs: 0, tryMs: 0 });
    alerts.length = 0;
}

const settings = assistantSettings({ tokens: 6400, tokensGlobal: TOKENS });
const laptop = { objectId: 'laptop_app_osint', scenarioData: { id: 'laptop_app_osint', minigameData: {} } };
const runFor = (person, name, extra = {}) => ({ settings, npcId: person, person, name, targetId: null, feed: laptop, mail: null, ...extra });
const g = () => window.gameState.globalVariables;
const held = (f) => g()[`se_intel_${f}`] === true;
const strip = () => window.MinigameFramework.currentMinigame?.container?.querySelector('[data-mythos-strip]');
const until = async (fn, ms = 2000) => { const end = Date.now() + ms; while (!fn() && Date.now() < end) await new Promise((r) => setTimeout(r, 2)); };
const close = () => window.MinigameFramework.endMinigame();

test('reads the posts in page order, through the tap path, and charges each one read', async () => {
    setup();
    const order = [];
    const scenes = opened.length;
    const real = OsintBrowserMinigame.prototype.selectBlock;
    OsintBrowserMinigame.prototype.selectBlock = function (b) { order.push(b.id); return real.call(this, b); };
    try {
        const out = await runOnPerson(runFor('ruth', 'Ruth'));
        assert.equal(opened.length, scenes + 1, 'the real browser opened');
        assert.equal(opened.at(-1).getTestState().osint.location, 'ff.ruth', 'at the profile');
        assert.deepEqual(order, ['p_10k', 'p_dog', 'p_boss'], 'page order; empty and held posts passed over');
        assert.equal(out.ended, 'done');
        assert.equal(out.posts, 3);
        assert.equal(out.spent, 3 * PEOPLE_COSTS.post);
        assert.equal(g()[TOKENS], 6400 - 300);
        for (const f of ['ruth_10k', 'ruth_dog', 'ruth_boss']) assert.ok(held(f), f);
        const last = opened.at(-1).getTestState().osint.last;
        assert.equal(last.outcome, 'noted', 'the same Noted outcome a tap gives');
    } finally { OsintBrowserMinigame.prototype.selectBlock = real; close(); }
});

test('the strip: what it found, tokens spent and left, role=status, own place at the foot', async () => {
    setup();
    await runOnPerson(runFor('ruth', 'Ruth'));
    const s = strip();
    assert.ok(s, 'strip mounted');
    const mg = window.MinigameFramework.currentMinigame;
    assert.equal(s.parentNode, mg.root, 'inside the browser layout');
    assert.equal(s.previousElementSibling, mg.main, 'after the posts, not over them');
    assert.equal(s.querySelector('.ob-mythos-line').getAttribute('role'), 'status');
    assert.match(s.textContent, /Done: read 3 posts on Ruth's feed\./);
    assert.match(s.textContent, /Spent 300\. 6,100 left\./);
    assert.ok(s.querySelector('.ob-mythos-stop').hidden && s.querySelector('.ob-mythos-skip').hidden, 'no Stop or Skip once done');
    close();
});

test('CSS: 2 px borders, no radius, 44 px buttons, reduced motion', () => {
    const css = readFileSync(join(here, '../../public/break_escape/css/osint-browser-minigame.css'), 'utf8');
    const block = css.slice(css.indexOf('.ob-mythos {'));
    assert.match(block, /flex: 0 0 auto/);
    assert.match(block, /border-top: 2px solid/);
    assert.match(block, /min-height: 44px/);
    assert.match(block, /border-radius: 0/);
    assert.match(block, /prefers-reduced-motion: reduce/);
    assert.ok(!/border-radius: [1-9]/.test(block));
});

test('at most maxPosts charged posts a cast; the second cast reads on', async () => {
    setup();
    const first = await runOnPerson(runFor('sam', 'Sam'));
    assert.equal(first.ended, 'cap');
    assert.equal(first.posts, PEOPLE_COSTS.maxPosts);
    assert.equal(first.spent, PEOPLE_COSTS.maxPosts * PEOPLE_COSTS.post);
    assert.match(strip().textContent, /the most for one cast/);
    close();
    const second = await runOnPerson(runFor('sam', 'Sam'));
    assert.equal(second.posts, 4, 'the four left');
    assert.equal(second.ended, 'done');
    assert.equal(g()[TOKENS], 6400 - 1200);
    close();
});

test('second cast with nothing new: says so, charges nothing', async () => {
    setup();
    await runOnPerson(runFor('ruth', 'Ruth'));
    close();
    const before = g()[TOKENS];
    const again = await runOnPerson(runFor('ruth', 'Ruth'));
    assert.equal(again.ended, 'all-read');
    assert.equal(again.spent, 0);
    assert.equal(g()[TOKENS], before);
    assert.match(strip().textContent, /Nothing new to note on Ruth's feed: every post is read\. Nothing spent\./);
    close();
});

test('reload: a post Mythos read is never charged again, even if its fact did not stick', async () => {
    setup();
    await runOnPerson(runFor('ruth', 'Ruth'));
    close();
    assert.ok(postReadByMythos(settings, 'ruth', 'p_dog'));
    forgetPeopleMemory(); // a reload: the page's memory goes, the browser's storage stays
    delete g()['se_intel_ruth_dog']; // say the fact was lost with the reload
    const before = g()[TOKENS];
    const again = await runOnPerson(runFor('ruth', 'Ruth'));
    assert.ok(held('ruth_dog'), 'read again');
    assert.equal(again.spent, 0, 'free: already paid for');
    assert.equal(g()[TOKENS], before);
    close();
});

test('the marks are per game and start like the paid key, so a Restart clears them', async () => {
    setup();
    await runOnPerson(runFor('ruth', 'Ruth'));
    close();
    const keys = Object.keys(window.localStorage).filter((k) => k.includes(':person:ruth:read:'));
    assert.equal(keys.length, 3);
    for (const k of keys) assert.ok(k.startsWith(`mythos-looked:g1:${settings.name}:`), k);
});

test('Stop partway: only the posts read are charged, nothing runs afterwards', async () => {
    setup();
    Object.assign(PEOPLE_PACE, { postMs: 40 });
    const p = runOnPerson(runFor('ruth', 'Ruth'));
    await until(() => held('ruth_10k'));
    strip().querySelector('.ob-mythos-stop').click();
    const out = await p;
    assert.equal(out.ended, 'stopped');
    assert.equal(out.posts, 1);
    assert.equal(g()[TOKENS], 6400 - 100);
    await new Promise((r) => setTimeout(r, 120));
    assert.ok(!held('ruth_dog') && !held('ruth_boss'), 'nothing read after Stop');
    assert.match(strip().textContent, /Stopped\. Read 1 post\./);
    close();
});

test('closing the browser partway ends the run the same way', async () => {
    setup();
    Object.assign(PEOPLE_PACE, { postMs: 40 });
    const p = runOnPerson(runFor('ruth', 'Ruth'));
    await until(() => held('ruth_10k'));
    close();
    const out = await p;
    assert.equal(out.ended, 'closed');
    assert.equal(out.spent, 100);
    await new Promise((r) => setTimeout(r, 120));
    assert.ok(!held('ruth_dog'));
    assert.equal(g()[TOKENS], 6300);
});

test('another screen opening ends the run', async () => {
    setup();
    Object.assign(PEOPLE_PACE, { postMs: 40 });
    const p = runOnPerson(runFor('ruth', 'Ruth'));
    await until(() => held('ruth_10k'));
    const mg = window.MinigameFramework.currentMinigame;
    window.MinigameFramework.currentMinigame = { other: true };
    const out = await p;
    assert.equal(out.ended, 'closed');
    assert.equal(out.posts, 1);
    window.MinigameFramework.currentMinigame = mg;
    close();
});

test('Skip reads the rest at once, with the same result and price', async () => {
    setup();
    Object.assign(PEOPLE_PACE, { postMs: 60000 });
    const p = runOnPerson(runFor('ruth', 'Ruth'));
    await until(() => !!strip());
    const t0 = Date.now();
    strip().querySelector('.ob-mythos-skip').click();
    const out = await p;
    assert.ok(Date.now() - t0 < 2000, 'no waiting');
    assert.equal(out.ended, 'done');
    assert.equal(out.posts, 3);
    assert.equal(out.spent, 300);
    for (const f of ['ruth_10k', 'ruth_dog', 'ruth_boss']) assert.ok(held(f));
    close();
});

test('the balance running out: stops before the post it cannot pay for, and says so', async () => {
    setup({ tokens: 250 });
    const out = await runOnPerson(runFor('ruth', 'Ruth'));
    assert.equal(out.ended, 'tokens');
    assert.equal(out.posts, 2);
    assert.equal(g()[TOKENS], 50);
    assert.ok(!held('ruth_boss'), 'the third was not read');
    assert.match(strip().textContent, /Not enough tokens for the next post \(100\)\. Stopped after 2 posts\./);
    close();
});

test('no feed: says so, opens nothing, charges nothing', async () => {
    setup();
    const scenes = opened.length;
    const none = await runOnPerson(runFor('nobody', 'Nobody'));
    assert.equal(none.ended, 'no-feed');
    assert.equal(none.spent, 0);
    assert.equal(opened.length, scenes, 'no window for a person with no profile');
    assert.deepEqual(alerts, ['Nobody has no public feed.']);
    const noLauncher = await runOnPerson(runFor('ruth', 'Ruth', { feed: null }));
    assert.equal(noLauncher.ended, 'no-feed');
    assert.equal(g()[TOKENS], 6400);
});

test('a profile whose posts hold nothing to note charges nothing', async () => {
    setup();
    const out = await runOnPerson(runFor('quiet', 'Quiet'));
    assert.equal(out.ended, 'all-read');
    assert.equal(out.spent, 0);
    close();
});

test('hostile names and post text go in as text, never as markup', async () => {
    setup();
    window.__pwned = 0;
    const out = await runOnPerson(runFor('ruth', HOSTILE));
    const s = strip();
    assert.equal(s.querySelector('img'), null);
    assert.ok(s.textContent.includes(HOSTILE), 'the name shown as typed');
    assert.equal(window.__pwned, 0);
    assert.equal(out.posts, 3);
    close();
});

test('a feed post: kept in view for the read dwell, and gets the read mark as well as the note', async () => {
    setup({ feedPosts: [{ id: 'fp1', text: 'Off to Leeds on Friday', fact: 'ruth_feed' }] });
    const out = await runOnPerson(runFor('ruth', 'Ruth'));
    assert.equal(out.posts, 4, 'the feed post first (newest first), then the rest');
    assert.equal(g()['se_feed_read_ruth_feed'], true);
    assert.ok(held('ruth_feed'));
    close();
});

test('Skip on a feed post writes the same read mark the dwell does', async () => {
    setup({ feedPosts: [{ id: 'fp1', text: 'Off to Leeds on Friday', fact: 'ruth_feed' }] });
    Object.assign(PEOPLE_PACE, { dwellMs: 60000, postMs: 60000 });
    const p = runOnPerson(runFor('ruth', 'Ruth'));
    await until(() => !!strip());
    strip().querySelector('.ob-mythos-skip').click();
    await p;
    assert.equal(g()['se_feed_read_ruth_feed'], true);
    close();
});

test('a withdrawn clue and a post still waiting for its text are passed over free', async () => {
    setup({ feedPosts: [{ id: 'fp_gone', text: 'gone', fact: 'ruth_gone' }], globals: { deduction_faded_ruth_gone: true } });
    const s = social();
    s.osint.sites[1].profiles[0].posts.unshift({ id: 'p_dealt', text: '', dealtText: true, fact: 'ruth_feed' });
    window.gameScenario = { social: s };
    window.ApiClient = { get: () => new Promise(() => {}) }; // never answers
    const out = await runOnPerson(runFor('ruth', 'Ruth'));
    delete window.ApiClient;
    assert.ok(!held('ruth_gone') && !held('ruth_feed'));
    assert.equal(out.posts, 3, 'only the three real posts charged');
    assert.equal(out.spent, 300);
    assert.match(strip().textContent, /1 post would not load: nothing spent on it\./);
    close();
});

test('a post taken down (hideIf) while Mythos reads is not read and not charged, and the line says so', async () => {
    setup();
    const posts = window.gameScenario.social.osint.sites[1].profiles[0].posts;
    posts.find((p) => p.id === 'p_dog').hideIf = 'dog_post_down';
    posts.find((p) => p.id === 'p_boss').hideIf = ['dog_post_down', 'never_set'];
    const real = OsintBrowserMinigame.prototype.selectBlock;
    // It goes while the first post is being read: the page is not redrawn for it until the next note
    OsintBrowserMinigame.prototype.selectBlock = function (b) { const out = real.call(this, b); g().dog_post_down = true; return out; };
    let res;
    try { res = await runOnPerson(runFor('ruth', 'Ruth')); } finally { OsintBrowserMinigame.prototype.selectBlock = real; }
    assert.equal(held('ruth_10k'), true);
    assert.equal(held('ruth_dog'), false, 'a post that is gone gives nothing');
    assert.equal(held('ruth_boss'), true, 'a hideIf list hides only when every name holds');
    assert.equal(res.posts, 2);
    assert.equal(res.spent, 200);
    assert.equal(postReadByMythos(settings, 'ruth', 'p_dog'), false);
    close();
});

test('a post taken down during its own wait is not read or charged, page redrawn or not', async () => {
    for (const redraw of [false, true]) {
        setup();
        const posts = window.gameScenario.social.osint.sites[1].profiles[0].posts;
        posts.find((p) => p.id === 'p_10k').hideIf = 'down';
        PEOPLE_PACE.postMs = 40;
        const run = runOnPerson(runFor('ruth', 'Ruth'));
        await until(() => !!strip());
        g().down = true;
        if (redraw) window.MinigameFramework.currentMinigame._renderMain();
        const res = await run;
        assert.equal(held('ruth_10k'), false, `redraw ${redraw}`);
        assert.equal(res.posts, 2, `redraw ${redraw}`);
        assert.equal(res.spent, 200);
        close();
    }
});

test('the whole profile taken down partway: nothing more is read or charged', async () => {
    setup();
    window.gameScenario.social.osint.sites[1].profiles[0].hideIf = 'ruth_gone_dark';
    const real = OsintBrowserMinigame.prototype.selectBlock;
    OsintBrowserMinigame.prototype.selectBlock = function (b) { const out = real.call(this, b); g().ruth_gone_dark = true; return out; };
    let res;
    try { res = await runOnPerson(runFor('ruth', 'Ruth')); } finally { OsintBrowserMinigame.prototype.selectBlock = real; }
    assert.equal(res.posts, 1);
    assert.equal(res.spent, 100);
    assert.match(strip()?.textContent || res.line || '', /taken down first: nothing spent on them/);
    close();
    // and a run on a profile already hidden opens nothing
    const scenes = opened.length;
    const again = await runOnPerson(runFor('ruth', 'Ruth'));
    assert.equal(again.ended, 'no-feed');
    assert.equal(again.spent, 0);
    assert.equal(opened.length, scenes);
});

test('never in answer mode, so no wrong-answer mark; the mail half is a stub that does nothing', async () => {
    setup();
    await runOnPerson(runFor('ruth', 'Ruth'));
    const mg = window.MinigameFramework.currentMinigame;
    assert.equal(mg._answerSpec(), null);
    assert.equal([...mg._feedback.values()].some((f) => f.wrongAnswer), false);
    close();
    assert.equal(await workOnMail({}, {}), undefined);
});

// ── pacing (BRIEF_PEOPLE_PACE) ──

test('a post with something noted stays in view for notedMs with its clue marked; Skip ends that wait too', async () => {
    setup();
    PEOPLE_PACE.notedMs = 40;
    const t0 = Date.now();
    const out = await runOnPerson(runFor('ruth', 'Ruth'));
    assert.equal(out.posts, 3);
    assert.ok(Date.now() - t0 >= 3 * 40 - 5, 'three noted posts, each held');
    close();
    setup();
    PEOPLE_PACE.notedMs = 60000;
    const p = runOnPerson(runFor('ruth', 'Ruth'));
    await until(() => /Noted|noted/.test(strip()?.querySelector('.ob-mythos-line')?.textContent || ''));
    const t1 = Date.now();
    strip().querySelector('.ob-mythos-skip').click();
    const out2 = await p;
    assert.ok(Date.now() - t1 < 2000, 'no waiting');
    assert.equal(out2.posts, 3, 'same result');
    assert.equal(out2.spent, 300, 'same price');
    close();
});

test('a person Mythos can read but has no mail address for: the last line says so', async () => {
    setup();
    const out = await runOnPerson(runFor('ruth', 'Ruth'));
    assert.match(out.line, / You have no mail address for Ruth\.$/);
    close();
    setup();
    const withMail = await runOnPerson(runFor('ruth', 'Ruth', { targetId: 'ruth' }));
    assert.doesNotMatch(withMail.line || '', /no mail address/);
    close();
});
