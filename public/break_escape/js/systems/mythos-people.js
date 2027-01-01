/**
 * Mythos at a person: reads their feed, then works on an email to them.
 * mythos-run.js loads this on demand, after the player has agreed the price.
 *
 * The feed half: the real browser (startOsintBrowserMinigame) opens at the person's profile and Mythos goes
 * through its posts in page order, about one a second, each through the browser's own selectBlock (the code
 * a tap runs): same fact, same Notebook entry, same server check for dealt clues. A feed post stays in view
 * for the browser's read dwell first, so its read mark is written too. Each post read is charged just after
 * it is read and marked, so it is never charged again (after a reload or on a second cast). Posts with
 * nothing to note (no fact, fact already held, clue withdrawn, text not there) are passed over free and do
 * not count towards the cap. The browser is never in answer mode here, so no wrong-answer mark can be given.
 *
 * Stop, closing the browser, or another screen opening ends the run: only finished posts are charged.
 * Skip reads the rest at once, with the same result and price.
 */

import { PEOPLE_COSTS, tokensText } from '../minigames/network-view/mythos.js';
import { assistantWallet } from '../minigames/network-view/hail-runner.js';
import { listSites, visiblePages, isHeld, feedFactOf, feedFactRead, feedFactWithdrawn } from '../minigames/osint-browser/osint-model.js';

/** The run's pace (tests set these to 0). postMs: a post with no read dwell; dwellMs: a feed post not read yet
 *  (FEED_READ_DWELL_MS plus the tracker's 250 ms tick and a margin); loadMs: the longest wait for a post's text. */
export const PEOPLE_PACE = { postMs: 1000, dwellMs: 2000, loadMs: 6000, sliceMs: 100 };

const NOT_SELECTABLE = new Set(['h', 'heading', 'link', 'image', 'list']);

// Posts read by Mythos in this game, in memory and (with a game id) in this browser's storage. The key starts
// like hail-runner.js paidKey, `mythos-looked:<gameId>:`, so a Restart forgets these too (session-restart-confirm.js).
const READ = new Set();
const gameId = () => (typeof window !== 'undefined' && window.breakEscapeConfig?.gameId) || '';
const stored = () => (typeof window !== 'undefined' && window.breakEscapeConfig?.gameId ? window.localStorage : null);
const readKey = (settings, person, blockId) => `mythos-looked:${gameId()}:${settings.name}:person:${person}:read:${blockId}`;

/** Has Mythos read (and been paid for) this post in this game? */
export function postReadByMythos(settings, person, blockId) {
    const k = readKey(settings, person, blockId);
    try { return READ.has(k) || stored()?.getItem(k) === '1'; } catch (e) { return READ.has(k); }
}

function markReadByMythos(settings, person, blockId) {
    const k = readKey(settings, person, blockId);
    READ.add(k);
    try { stored()?.setItem(k, '1'); } catch (e) { /* storage full or blocked: this page still knows */ }
}

/** Tests: forget the in-memory marks, as a reload does. */
export function forgetPeopleMemory() { READ.clear(); }

const globalsNow = () => (typeof window !== 'undefined' ? window.gameState?.globalVariables : null) || {};
const cleanName = (v) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, 60) : 'They');
const postsWord = (n) => (n === 1 ? '1 post' : `${n} posts`);

/** The person's profile among the sites this launcher opens: `{ key }` ('site.person') or null. */
function findProfile(sites, person, globals) {
    for (const site of sites || []) {
        if (site?.type !== 'social') continue;
        const page = visiblePages(site, globals).find((p) => p.id === person);
        if (page) return { key: `${site.id}.${page.id}` };
    }
    return null;
}

/** The sites the launcher would open, worked out before opening (startOsintBrowserMinigame reads the same data). */
function sitesFor(sprite) {
    const social = (typeof window !== 'undefined' ? window.gameScenario?.social : null) || {};
    const osint = social.osint || {};
    const data = sprite?.scenarioData?.minigameData || {};
    return listSites(osint, { siteIds: data.siteIds, profile: osint.profile || null });
}

function reducedMotion() {
    try { return !!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches; } catch (e) { return false; }
}

/** The strip at the foot of the browser: every line goes in by textContent. */
function buildStrip(doc, settings, { onStop, onSkip }) {
    const el = (tag, cls, text) => {
        const n = doc.createElement(tag);
        if (cls) n.className = cls;
        if (text !== undefined) n.textContent = text;
        return n;
    };
    const root = el('div', 'ob-mythos');
    root.setAttribute('data-mythos-strip', '');
    root.setAttribute('aria-label', settings.name);
    const who = el('p', 'ob-mythos-who', settings.name);
    const line = el('p', 'ob-mythos-line', '');
    line.setAttribute('role', 'status');
    line.setAttribute('aria-live', 'polite');
    const tokens = el('p', 'ob-mythos-tokens', '');
    const buttons = el('div', 'ob-mythos-buttons');
    const skip = el('button', 'minigame-button ob-mythos-skip', 'Skip');
    skip.type = 'button';
    skip.setAttribute('aria-label', 'Skip, read the rest now');
    const stop = el('button', 'minigame-button ob-mythos-stop', 'Stop');
    stop.type = 'button';
    skip.addEventListener('click', (e) => { e.preventDefault?.(); onSkip(); });
    stop.addEventListener('click', (e) => { e.preventDefault?.(); onStop(); });
    buttons.append(skip, stop);
    root.append(who, line, tokens, buttons);
    return {
        root,
        say(text) { line.textContent = text; },
        money(spent, left) { tokens.textContent = `Spent ${tokensText(spent)}. ${tokensText(left)} left.`; },
        done() { skip.hidden = true; stop.hidden = true; }
    };
}

/**
 * @param {object} run
 * @param {object} run.settings   the mission's assistant settings (assistantSettings)
 * @param {string} run.npcId      the character that was tapped
 * @param {string} run.person     their id in social.people
 * @param {string} run.name       the name shown to the player
 * @param {string|null} run.targetId  their phishTargets id, or null when they have no mail
 * @param {object|null} run.feed  the sprite to open the feed from (a carried laptop app or a reached workstation)
 * @param {object|null} run.mail  the sprite to open the mail program from
 * @returns {Promise<{ posts: number, drafts: number, spent: number, ended: string }>}
 */
export async function runOnPerson(run) {
    const state = { posts: 0, drafts: 0, spent: 0, ended: '', line: '' };
    const settings = run?.settings;
    if (!settings) { state.ended = 'no-assistant'; return state; }
    await readFeed(run, state);
    if (['done', 'cap', 'all-read', 'no-feed'].includes(state.ended)) await workOnMail(run, state);
    return state;
}

/**
 * THE MAIL HALF (not built yet): opens the mail program on the person and tries drafts, one part at a time.
 * Called after the feed half ends on its own (not after Stop, a close or running out of tokens).
 */
export async function workOnMail(run, state) { // eslint-disable-line no-unused-vars
}

/** The feed half. Fills `state` ({ posts, spent, ended, line }); never throws. */
async function readFeed(run, state) {
    const settings = run.settings;
    const name = cleanName(run.name);
    const person = typeof run.person === 'string' ? run.person : '';
    const win = typeof window !== 'undefined' ? window : null;
    const noFeed = () => {
        state.ended = 'no-feed';
        state.line = `${name} has no public feed.`;
        win?.gameAlert?.(state.line, 'info', settings.name, 4000);
    };
    if (!person || !run.feed || typeof win?.startOsintBrowserMinigame !== 'function') { noFeed(); return; }
    if (!findProfile(sitesFor(run.feed), person, globalsNow())) { noFeed(); return; }

    win.startOsintBrowserMinigame(run.feed);
    const fw = win.MinigameFramework;
    const mg = fw?.currentMinigame;
    if (!mg || typeof mg.selectBlock !== 'function' || typeof mg.drawnBlocks !== 'function' || mg._answerSpec?.()) {
        state.ended = 'no-browser';
        return;
    }
    const where = findProfile(mg._sites, person, globalsNow());
    if (!where) { noFeed(); return; }
    mg.go(where.key);

    const wallet = assistantWallet(settings);
    let stopped = false;
    let skipping = false;
    const over = () => stopped || mg._gone === true || fw.currentMinigame !== mg;
    const strip = buildStrip(mg.container?.ownerDocument || document, settings, {
        onStop: () => { stopped = true; },
        onSkip: () => { skipping = true; }
    });
    mg.mountFoot(strip.root);
    const show = (text) => { state.line = text; strip.say(text); strip.money(state.spent, wallet.left()); };
    show(`Reading ${name}'s feed.`);

    // Waits in short slices, so Stop, Skip, a close or another screen is seen at once
    const wait = async (ms) => {
        const until = Date.now() + ms;
        while (!over() && !skipping && Date.now() < until) {
            await new Promise((r) => setTimeout(r, Math.min(PEOPLE_PACE.sliceMs, Math.max(0, until - Date.now()))));
        }
    };
    // Until the dealt texts have come back, a dealt post only says "Loading"
    const loadedBy = Date.now() + PEOPLE_PACE.loadMs;
    const waitForText = async (block) => {
        while (!over() && mg._dealtWaitLine?.(block) && mg._dealtState !== 'failed' && mg._dealtState !== 'undealt' && Date.now() < loadedBy) {
            await new Promise((r) => setTimeout(r, PEOPLE_PACE.sliceMs));
        }
    };
    const fresh = (id) => mg.drawnBlocks().find((b) => b.id === id) || null;
    // Worth reading: a fact not held, not withdrawn
    const worth = (b) => !!b?.fact && !NOT_SELECTABLE.has(b.kind) && !isHeld(globalsNow(), b.fact)
        && !feedFactWithdrawn(globalsNow(), feedFactOf(b));

    const ids = mg.drawnBlocks().filter(worth).map((b) => b.id);
    if (!ids.length) {
        state.ended = mg.drawnBlocks().some((b) => !NOT_SELECTABLE.has(b.kind)) ? 'all-read' : 'no-feed';
        show(state.ended === 'all-read' ? `Nothing new to note on ${name}'s feed: every post is read. Nothing spent.` : `${name} has no public feed.`);
        strip.done();
        return;
    }

    let passed = 0;
    for (const id of ids) {
        if (over()) break;
        let block = fresh(id);
        if (!worth(block)) continue; // noted meanwhile (another post gave the same fact)
        if (mg._dealtWaitLine?.(block)) { await waitForText(block); block = fresh(id); }
        if (over()) break;
        if (!block || mg._dealtWaitLine?.(block)) { passed += 1; continue; } // its text never came: nothing to read, nothing spent
        const paid = postReadByMythos(settings, person, id);
        if (!paid && state.posts >= PEOPLE_COSTS.maxPosts) {
            state.ended = 'cap';
            show(`Read ${postsWord(state.posts)}, the most for one cast. Cast again to read on.`);
            strip.done();
            return;
        }
        if (!paid && wallet.left() < PEOPLE_COSTS.post) {
            state.ended = 'tokens';
            show(`Not enough tokens for the next post (${tokensText(PEOPLE_COSTS.post)}). Stopped after ${postsWord(state.posts)}.`);
            strip.done();
            return;
        }
        const feedFact = feedFactOf(block);
        const needsDwell = !!feedFact && !feedFactRead(globalsNow(), feedFact);
        if (!skipping) {
            const el = [...(mg.main?.querySelectorAll?.('[data-id]') || [])].find((n) => n.getAttribute('data-id') === id);
            el?.scrollIntoView?.({ block: 'center', behavior: reducedMotion() ? 'auto' : 'smooth' });
            await wait(needsDwell ? PEOPLE_PACE.dwellMs : PEOPLE_PACE.postMs);
            if (over()) break; // not read: not charged
        }
        // Skip, or a dwell the tracker had no time to see: the same read mark the dwell writes
        if (needsDwell && !feedFactRead(globalsNow(), feedFact)) mg.markFeedRead?.(feedFact);
        const picked = mg.selectBlock(fresh(id) || block);
        if (!picked) { passed += 1; continue; }
        if (!paid) {
            markReadByMythos(settings, person, id);
            wallet.charge(PEOPLE_COSTS.post);
            state.spent += PEOPLE_COSTS.post;
            state.posts += 1;
        }
        show(picked.outcome === 'noted' && typeof mg._liveText === 'string' && mg._liveText ? mg._liveText : 'Nothing to note in that post.');
    }
    if (over()) {
        state.ended = stopped ? 'stopped' : 'closed';
        if (!mg._gone) show(`Stopped. Read ${postsWord(state.posts)}.`);
        strip.done();
        return;
    }
    state.ended = 'done';
    const tail = passed ? ` ${postsWord(passed)} would not load: nothing spent on ${passed === 1 ? 'it' : 'them'}.` : '';
    show(`Done: read ${postsWord(state.posts)} on ${name}'s feed.${tail}`);
    strip.done();
}
