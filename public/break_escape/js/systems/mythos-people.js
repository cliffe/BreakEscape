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

import { PEOPLE_COSTS, tokensText, pronounWords, possessive } from '../minigames/network-view/mythos.js';
import { assistantWallet, closeFinishedMail } from '../minigames/network-view/hail-runner.js';
import { createMailPlan, verdictOf, STEPS } from './mythos-mail-plan.js';
import { buildMailOptions, noReasonFits } from './mythos-mail-options.js';
import { MORE_BELOW_TEXT } from '../utils/more-below.js';
import { personMailStatus, PERSON_RUN_LINES, sameDraft, leftDraft, markLeftDraft, blankDrafts, forgetDraftMarks, markRunning, clearRunning } from './mythos-run.js';
import { listSites, visiblePages, entryShown, isHeld, feedFactOf, feedFactRead, feedFactWithdrawn, FEED_READ_PREFIX, cellOfBlock, MYTHOS_FACT_PREFIX, MYTHOS_READ, postMarkedRead, markPostRead, NOT_SELECTABLE, worthReading } from '../minigames/osint-browser/osint-model.js';

/** The run's pace (tests set these to 0). postMs: a post with no read dwell; dwellMs: a feed post not read yet
 *  (FEED_READ_DWELL_MS plus the tracker's 250 ms tick and a margin); loadMs: the longest wait for a post's text;
 *  notedMs: a post with something noted stays in view with its clue marked. The mail: partMs between the parts
 *  of a try as they go in; a result line stays resultMs plus charMs a character, at most resultMaxMs; once one
 *  part has failed on quickFrom tries, only the changed part and the result show, quickTryMs a try (the landing
 *  try keeps its full time; 1.2 s is about the least a line with new words can be read in); tryMs is the least
 *  any result stays. Skip, Stop or a close ends every wait at once. */
export const PEOPLE_PACE = {
    postMs: 1000, dwellMs: 2000, loadMs: 6000, sliceMs: 100, notedMs: 1800,
    partMs: 400, resultMs: 1200, charMs: 25, resultMaxMs: 3500, quickFrom: 2, quickTryMs: 1200, tryMs: 0,
    replyWaitMs: 45000, teachMs: 6000,
    answerMs: 6000 // the longest wait for a hearsay note, as long as for a post's text
};

/** Said once a game, after the first hearsay note Mythos files. */
export const HEARSAY_TEACH = "Mythos read this, not you, so treat it as hearsay. Check it another way before you rely on it.";

/** How long a result line stays: long enough to read it. */
export function readMs(text) {
    const len = typeof text === 'string' ? text.length : 0;
    return Math.max(PEOPLE_PACE.tryMs, Math.min(PEOPLE_PACE.resultMaxMs, PEOPLE_PACE.resultMs + PEOPLE_PACE.charMs * len));
}


const MARKS = new Map(); // mail marks by storage key, for a game with no id (and as this page's copy)
const gameId = () => (typeof window !== 'undefined' && window.breakEscapeConfig?.gameId) || '';
const stored = () => (typeof window !== 'undefined' && window.breakEscapeConfig?.gameId ? window.localStorage : null);

/** Has Mythos read (and been paid for) this post in this game? */
export function postReadByMythos(settings, person, blockId) {
    return postMarkedRead(settings.name, person, blockId);
}

const TAUGHT = new Set(); // games whose player has seen HEARSAY_TEACH, as this page's copy
const taughtKey = (settings) => `mythos-looked:${gameId()}:${settings.name}:hearsay-taught`;
export function hearsayTaught(settings) {
    const k = taughtKey(settings);
    try { return TAUGHT.has(k) || stored()?.getItem(k) === '1'; } catch (e) { return TAUGHT.has(k); }
}
export function markHearsayTaught(settings) {
    const k = taughtKey(settings);
    TAUGHT.add(k);
    try { stored()?.setItem(k, '1'); } catch (e) { /* storage full or blocked: this page still knows */ }
}

/** Tests: forget the in-memory marks, as a reload does. */
export function forgetPeopleMemory() { MYTHOS_READ.clear(); MARKS.clear(); TAUGHT.clear(); forgetDraftMarks(); }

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
export function buildStrip(doc, settings, { onStop, onSkip, skipLabel = 'Skip, read the rest now', withParts = false, fold = null }) {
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
    skip.setAttribute('aria-label', skipLabel);
    const stop = el('button', 'minigame-button ob-mythos-stop', 'Stop');
    stop.type = 'button';
    // The S key skips too, unless the player is typing
    let onKey = null;
    if (typeof onSkip === 'function') {
        skip.addEventListener('click', (e) => { e.preventDefault?.(); onSkip(); });
        skip.setAttribute('aria-keyshortcuts', 'S');
        onKey = (e) => {
            if (e.key !== 's' && e.key !== 'S') return;
            if (e.ctrlKey || e.metaKey || e.altKey || skip.hidden || !root.isConnected) return;
            const t = e.target;
            if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || ''))) return;
            e.preventDefault?.();
            onSkip();
        };
        doc.addEventListener?.('keydown', onKey);
    } else skip.hidden = true;
    stop.addEventListener('click', (e) => { e.preventDefault?.(); onStop(); });
    buttons.append(skip, stop);
    root.append(who, line, tokens, buttons);
    // fold: { host, onFold, onRunning }. On a screen up to 500px high the strip is folded while the run is on,
    // and "Details" opens and closes it at any time. A player who pressed Details keeps their choice; else it
    // opens when the run ends and folds again at their first touch or focus in host outside it. The line
    // keeps its full text (the cut is CSS only). A taller screen has no Details and never folds.
    let folded = false;
    let choice = null; // folded or not, as the player last set it with Details
    let syncMore = () => {}; // set below, for a strip with the parts of an email
    const setRunning = (r) => {
        root.classList.toggle('ob-mythos--running', r);
        try { fold?.onRunning?.(r); } catch (e) { /* the run goes on */ }
    };
    let ended = false;
    let details = null;
    let armed = null;
    let mq = null;
    const setFolded = (f) => {
        folded = f;
        root.classList.toggle('ob-mythos--folded', f);
        details?.setAttribute('aria-expanded', String(!f));
        try { fold?.onFold?.(f); } catch (e) { /* the strip still folds */ }
        syncMore();
    };
    const disarm = () => {
        if (!armed) return;
        fold.host?.removeEventListener?.('pointerdown', armed, true);
        fold.host?.removeEventListener?.('focusin', armed, true);
        armed = null;
    };
    const short = () => { try { return !!mq?.matches; } catch (e) { return false; } };
    const syncFold = () => {
        if (!root.isConnected && ended) { disarm(); mq?.removeEventListener?.('change', syncFold); return; }
        if (!details) return;
        const s = short();
        setRunning(s && !ended);
        if (!s) { disarm(); details.hidden = true; if (folded) setFolded(false); return; }
        details.hidden = false;
        const want = choice ?? (ended ? folded : true);
        if (want !== folded) setFolded(want);
        if (!ended || choice !== null || folded || armed || !fold.host?.addEventListener) return;
        const h = (e) => {
            if (root.contains(e.target)) return;
            disarm();
            setFolded(true);
        };
        armed = h;
        // From the next task: a focus the ending itself moves is not the player's
        (doc.defaultView?.setTimeout || setTimeout)(() => {
            if (armed !== h) return;
            fold.host.addEventListener('pointerdown', h, true);
            fold.host.addEventListener('focusin', h, true);
        }, 0);
    };
    if (fold) {
        details = el('button', 'minigame-button ob-mythos-details', 'Details');
        details.type = 'button';
        details.hidden = true;
        details.setAttribute('aria-expanded', 'true');
        details.addEventListener('click', (e) => { e.preventDefault?.(); disarm(); choice = !folded; setFolded(choice); });
        buttons.append(details);
        try { mq = doc.defaultView?.matchMedia?.('(max-height: 500px)') || null; } catch (e) { mq = null; }
        mq?.addEventListener?.('change', syncFold);
        syncFold();
    }
    // The mail half: the parts of the email, one row each, so the wording judged is on screen with the result
    let partsBox = null;
    let partsTitle = null;
    let partsList = null;
    let more = null; // "More below", while rows of the list are out of sight under its foot
    if (withParts) {
        partsBox = el('div', 'ob-mythos-parts');
        partsBox.hidden = true;
        partsTitle = el('p', 'ob-mythos-parts-title', '');
        partsList = el('ul', 'ob-mythos-parts-list');
        partsBox.append(partsTitle, partsList);
        more = el('span', 'ob-mythos-more', MORE_BELOW_TEXT);
        more.setAttribute('aria-hidden', 'true');
        more.hidden = true;
        root.append(partsBox, more);
        // While the run is on, the parts scroll in their own box. Once it is over and the strip is open, the
        // mail window's strip scrolls as a whole, and --cut keeps the mark's height free under the last row.
        syncMore = () => {
            const whole = ended && !folded && doc.defaultView?.getComputedStyle?.(root).overflowY === 'auto';
            if (!whole) {
                root.classList.remove('ob-mythos--cut');
                more.hidden = partsBox.hidden || partsBox.scrollHeight - partsBox.clientHeight - partsBox.scrollTop <= 4;
                return;
            }
            root.classList.remove('ob-mythos--cut');
            const cut = root.scrollHeight - root.clientHeight > 4;
            root.classList.toggle('ob-mythos--cut', cut);
            more.hidden = !cut || root.scrollHeight - root.clientHeight - root.scrollTop <= 4;
        };
        const onScroll = () => syncMore();
        partsBox.addEventListener('scroll', onScroll, { passive: true });
        root.addEventListener('scroll', onScroll, { passive: true });
        const Watch = doc.defaultView?.ResizeObserver;
        if (typeof Watch === 'function') {
            const watch = new Watch(onScroll);
            for (const n of [root, line, partsBox]) watch.observe(n);
        }
    }
    return {
        root,
        say(text) { line.textContent = text; syncMore(); },
        /** rows: [{ label, text, now }] ("From", "Tom Reid, named in ..."); the row just set is marked. */
        parts(title, rows) {
            if (!partsBox) return;
            partsTitle.textContent = title;
            partsList.replaceChildren();
            for (const r of rows) {
                const li = el('li', `ob-mythos-part${r.now ? ' ob-mythos-part--now' : ''}`);
                if (r.now) li.setAttribute('aria-current', 'true');
                li.append(el('span', 'ob-mythos-part-label', `${r.label}: `), el('span', 'ob-mythos-part-text', r.text));
                partsList.append(li);
            }
            partsBox.hidden = false;
            // The rows scroll inside their own box: bring the row just set into view there only (its own
            // scrollTop; scrollIntoView would move the page too). No row just set: the summary, from the top.
            const now = partsList.querySelector('[aria-current]');
            if (!now) partsBox.scrollTop = 0;
            else if (partsBox.scrollHeight > partsBox.clientHeight) {
                const top = now.getBoundingClientRect().top - partsBox.getBoundingClientRect().top + partsBox.scrollTop;
                const bottom = top + now.getBoundingClientRect().height;
                let to = null;
                if (top < partsBox.scrollTop) to = top;
                else if (bottom > partsBox.scrollTop + partsBox.clientHeight) to = bottom - partsBox.clientHeight;
                if (to !== null) {
                    if (!reducedMotion() && typeof partsBox.scrollTo === 'function') partsBox.scrollTo({ top: to, behavior: 'smooth' });
                    else partsBox.scrollTop = to;
                }
            }
            syncMore();
        },
        money(spent, left) { tokens.textContent = `Spent ${tokensText(spent)}. ${tokensText(left)} left.`; },
        done() {
            skip.hidden = true;
            stop.hidden = true;
            if (onKey) { doc.removeEventListener?.('keydown', onKey); onKey = null; }
            ended = true;
            root.classList.add('ob-mythos--over');
            if (details && choice === null && folded) setFolded(false);
            syncFold();
            root.scrollTop = 0;
            syncMore();
        }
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
    const state = { posts: 0, drafts: 0, spent: 0, ended: '', line: '', sent: false, skipped: false };
    const settings = run?.settings;
    if (!settings) { state.ended = 'no-assistant'; return state; }
    // An email to them has already worked, or its reply isn't in yet: no feed, no try, no send, nothing spent
    const status = mailStatusOf(run);
    if (status !== 'open') {
        state.ended = status === 'landed' ? 'already-sent' : 'reply-pending';
        state.line = statusLine(run, status);
        if (typeof window !== 'undefined') window.gameAlert?.(state.line, 'info', settings.name, 4000);
        return state;
    }
    closeFinishedMail();
    markRunning(settings, 'person', run.name);
    try {
        await readFeed(run, state);
        // Nothing on the feed is left for another cast (for a person Mythos has given up on, givenUpLine)
        state.feedRead = ['all-read', 'no-feed'].includes(state.ended) || (state.ended === 'done' && !state.passed);
        if (['done', 'cap', 'all-read', 'no-feed'].includes(state.ended)) await workOnMail(run, state);
    } finally {
        clearRunning(settings);
    }
    return state;
}

/**
 * Where an email to this person stands in this game, by Mythos or by hand (personMailStatus): 'landed' once it
 * has truly worked, 'waiting' between a send and its reply, else 'open'. Mythos's own send mark counts as
 * waiting only while no record of that send is there yet.
 */
export function mailStatusOf(run) {
    const targetId = typeof run?.targetId === 'string' ? run.targetId : '';
    if (!targetId || !run.settings) return 'open';
    const w = typeof window !== 'undefined' ? window : null;
    const target = arr(w?.gameScenario?.social?.phishTargets).find((t) => t && t.id === targetId);
    if (!target) return 'open';
    const at = typeof run.person === 'string' ? readMarks(run.settings, run.person)._sent : null;
    // A mark is only for the moments before the send's record is there. One with no time has expired.
    const sentMark = typeof at === 'number' && Date.now() - at < SENT_MARK_MS;
    return personMailStatus(target, { sentMark });
}

const statusLine = (run, status) => (status === 'landed' ? PERSON_RUN_LINES.alreadyLanded : PERSON_RUN_LINES.replyPending)
    .replace('{person}', cleanName(run?.name));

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
        onSkip: () => { skipping = true; state.skipped = true; }
    });
    mg.mountFoot(strip.root);
    // A person Mythos can read but not write to: the last line says so
    const noMail = typeof run.targetId === 'string' && run.targetId ? '' : ` You have no mail address for ${name}.`;
    const show = (text) => { state.line = text; strip.say(text); strip.money(state.spent, wallet.left()); };
    show(`Reading ${possessive(name)} feed.`);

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
    // A post with a case-board clue is never read through the browser: Mythos asks the server for a hearsay note
    const cellOf = (b) => cellOfBlock(b, win.gameScenario?.social);
    const worth = (b) => worthReading(b, globalsNow(), win.gameScenario?.social); // also the free check before a cast

    // Taken down while Mythos reads (a hideIf on the post, its thread's post or the profile): the page may not have
    // redrawn yet, and a post nobody can open any more is neither read nor charged
    const takenDown = (b) => {
        const globals = globalsNow();
        const parent = typeof b?.replyTo === 'string' ? win.socialFeed?.postById?.(b.replyTo) : null;
        return !entryShown(b, globals) || (!!parent && !entryShown(parent, globals)) || !findProfile(mg._sites, person, globals);
    };

    // Asked with "nothing new to read", a post that came in meanwhile waits for the next cast: it was not in the price
    const ids = mg.drawnBlocks().filter((b) => worth(b) && (run.nothingNew !== true || postReadByMythos(settings, person, b.id))).map((b) => b.id);
    if (!ids.length) {
        state.ended = mg.drawnBlocks().some((b) => !NOT_SELECTABLE.has(b.kind)) ? 'all-read' : 'no-feed';
        // A live clue post passed over is still unread, so don't say every post is read
        const left = mg.drawnBlocks().some((b) => b.fromFeed === true && cellOf(b) && !isHeld(globalsNow(), cellOf(b)));
        const none = left ? `Nothing for Mythos to note on ${possessive(name)} feed.` : `Nothing new to note on ${possessive(name)} feed: every post is read.`;
        show(state.ended === 'all-read' ? `${none} Nothing spent.${noMail}` : `${name} has no public feed.`);
        strip.done();
        return;
    }

    let passed = 0;
    let gone = 0; // taken down before Mythos reached them
    let refused = 0; // of those passed: clue posts Mythos got no note from
    let teach = false; // HEARSAY_TEACH is owed and has not yet stayed on screen
    let unshown = ''; // a note that arrived after Stop, for the closing line
    const end = (ended, text) => {
        state.ended = ended;
        if (!mg._gone) {
            show(teach ? `${text} ${HEARSAY_TEACH}` : text);
            if (teach) markHearsayTaught(settings);
        }
        strip.done();
    };
    const charge = (id) => {
        markPostRead(settings.name, person, id);
        wallet.charge(PEOPLE_COSTS.post);
        state.spent += PEOPLE_COSTS.post;
        state.posts += 1;
    };
    // Clue posts on this profile stay folded while the run is on, however it ends
    mg.mythosFold?.(true);
    try {
        for (const id of ids) {
            if (over()) break;
            let block = fresh(id);
            if (!block || takenDown(block)) { gone += 1; continue; }
            if (!worth(block)) continue; // noted meanwhile (another post gave the same fact)
            if (mg._dealtWaitLine?.(block)) { await waitForText(block); block = fresh(id); }
            if (over()) break;
            if (!block || takenDown(block)) { gone += 1; continue; }
            if (mg._dealtWaitLine?.(block)) { passed += 1; continue; } // its text never came: nothing to read, nothing spent
            const paid = postReadByMythos(settings, person, id);
            if (!paid && state.posts >= PEOPLE_COSTS.maxPosts) {
                end('cap', `Read ${postsWord(state.posts)}, the most in one go. Use ${settings.name} again to read on.${noMail}`);
                return;
            }
            if (!paid && wallet.left() < PEOPLE_COSTS.post) {
                end('tokens', `Not enough tokens for the next post (${tokensText(PEOPLE_COSTS.post)}). Stopped after ${postsWord(state.posts)}.`);
                return;
            }
            const cell = cellOf(block);
            const feedFact = feedFactOf(block);
            const needsDwell = !!feedFact && !feedFactRead(globalsNow(), feedFact);
            if (!skipping) {
                const el = [...(mg.main?.querySelectorAll?.('[data-id]') || [])].find((n) => n.getAttribute('data-id') === id);
                el?.scrollIntoView?.({ block: 'center', behavior: reducedMotion() ? 'auto' : 'smooth' });
                await wait(needsDwell ? PEOPLE_PACE.dwellMs : PEOPLE_PACE.postMs);
                if (over()) break; // not read: not charged
                block = fresh(id);
                if (!block || takenDown(block)) { gone += 1; continue; }
            }
            if (cell) {
                const note = await fileHearsay(win, person, id, mg.params?.launcherId);
                if (!note) { passed += 1; refused += 1; continue; }
                // The note has been given, so it is charged even if Stop or a close came while it was on its way
                if (!paid) charge(id);
                if (!hearsayTaught(settings)) teach = true;
                mg.mythosFold?.(true); // the post now offers to be opened
                if (over()) { unshown = `${note} `; break; }
                if (teach && !skipping) {
                    show(`${note} ${HEARSAY_TEACH}`);
                    await wait(PEOPLE_PACE.teachMs);
                    if (!over() && !skipping) { markHearsayTaught(settings); teach = false; }
                } else {
                    show(note);
                    if (!skipping) await wait(PEOPLE_PACE.notedMs);
                }
                continue;
            }
            // Skip, or a dwell the tracker had no time to see: the same read mark the dwell writes
            if (needsDwell && !feedFactRead(globalsNow(), feedFact)) mg.markFeedRead?.(feedFact);
            const picked = mg.selectBlock(block);
            if (!picked) { passed += 1; continue; }
            if (!paid) charge(id);
            const noted = picked.outcome === 'noted' && typeof mg._liveText === 'string' && mg._liveText;
            show(noted ? mg._liveText : 'Nothing to note in that post.');
            // Something noted: the post stays in view with its clue marked, long enough to see it
            if (noted && !skipping) await wait(PEOPLE_PACE.notedMs);
        }
        if (over()) {
            // A note that arrived as Stop was pressed is still shown
            end(stopped ? 'stopped' : 'closed', `${unshown}Stopped. Read ${postsWord(state.posts)}.`);
            return;
        }
        const them = passed === 1 ? 'it' : 'them';
        const tail = !passed ? '' : refused
            ? ` Mythos got nothing from ${postsWord(passed)}: nothing spent on ${them}.`
            : ` ${postsWord(passed)} would not load: nothing spent on ${them}.`;
        const down = gone ? ` ${postsWord(gone)} ${gone === 1 ? 'was' : 'were'} taken down first: nothing spent on ${gone === 1 ? 'it' : 'them'}.` : '';
        state.passed = passed;
        end('done', `Done: read ${postsWord(state.posts)} on ${possessive(name)} feed.${tail}${down}${noMail}`);
    } finally {
        mg.mythosFold?.(false);
    }
}

/**
 * Asks for the hearsay note on one clue post and files it: the note's text, or '' when none was given (refused,
 * failed, too slow, or an answer that doesn't fit). One request, never retried here. The server keeps its note, so
 * a lost answer is asked again on the next cast, and only a note that is filed is charged.
 */
async function fileHearsay(win, person, postId, launcher) {
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    let timer = null;
    try {
        const late = new Promise((resolve) => {
            timer = setTimeout(() => { controller?.abort(); resolve(null); }, PEOPLE_PACE.answerMs);
        });
        const ask = (win.ApiClient || win.APIClient).mythosClue(person, postId, launcher, { signal: controller?.signal });
        const res = await Promise.race([ask, late]);
        if (res?.granted !== true) return '';
        return await fileHearsayFacts(win, res.facts);
    } catch (e) {
        console.warn('Mythos: no note for that post', e);
        return '';
    } finally {
        clearTimeout(timer);
    }
}

/**
 * Files a hearsay answer's `facts` the way a feed clue is filed: the notes' text joined, or '' when there is
 * nothing to file (no entries, one without text, or no applyActions). A grant that throws part-way may still have
 * filed some: the ones held are shown like any other. Shared by the feed run and the mailbox run.
 */
export async function fileHearsayFacts(win, facts) {
    if (!isObj(facts) || typeof win?.applyActions !== 'function') return '';
    const entries = Object.entries(facts);
    if (!entries.length || !entries.every(([, e]) => isObj(e) && typeof e.text === 'string' && e.text)) return '';
    try {
        await win.applyActions(entries.map(([fact, entry]) => ({ type: 'grant_fact', fact, entry, heard: true })), { source: 'mythos' });
    } catch (e) {
        console.warn('Mythos: filing a note failed', e);
        return entries.filter(([fact]) => isHeld(globalsNow(), fact)).map(([, e]) => e.text).join(' ');
    }
    return entries.map(([, e]) => e.text).join(' ');
}

// ── the mail half ─────────────────────────────────────────────────────────────

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const arr = (v) => (Array.isArray(v) ? v : []);
const NUMBER_WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];
const numberWord = (n) => NUMBER_WORDS[n] || String(n);
const PART_LABEL = { sender: 'From', greeting: 'Greeting', pretext: 'Reason', ask: 'Request' };
const STEP_WORD = { sender: 'sender', greeting: 'greeting', pretext: 'reason', ask: 'request' };
const STEP_PLURAL = { sender: 'senders', greeting: 'greetings', pretext: 'reasons', ask: 'requests' };
const OWNER = { senderTrust: 'sender', senderAuth: 'sender', addressedTo: 'greeting', pretextRelevant: 'pretext',
    attachmentPlausible: 'ask', urgencyCalibrated: 'ask', linkCredible: 'ask' };
const andList = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
const upper = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);

// Marks of tries Mythos has made and been paid for, one JSON per person: { [comboKey]: { keys, verdict } },
// plus `_sent` (when it sent one), `_s7` (the one paid try on a person it can't work on) and `_gaveUp`
// ({ line, posts }: nobody's words would win this person, see givenUpLine). The key starts like
// hail-runner.js paidKey, so a Restart forgets these too.
const SENT_MARK_MS = 60000;
const mailKey = (settings, person) => `mythos-looked:${gameId()}:${settings.name}:person:${person}:mail`;
function readMarks(settings, person) {
    const k = mailKey(settings, person);
    let v = null;
    try { const raw = stored()?.getItem(k); if (raw) v = JSON.parse(raw); } catch (e) { v = null; }
    if (!isObj(v)) v = MARKS.get(k) || null;
    return isObj(v) ? { ...v } : {};
}
function writeMarks(settings, person, marks) {
    const k = mailKey(settings, person);
    MARKS.set(k, { ...marks });
    try { stored()?.setItem(k, JSON.stringify(marks)); } catch (e) { /* this page still knows */ }
}

// At somebody no email can win (noReasonFits), Mythos makes this many paid tries in all, then says so
const GIVE_UP_TRIES = 3;

/** The person's posts on show now, each by its id (its text without one). */
function postsShown(person) {
    const w = typeof window !== 'undefined' ? window : null;
    const globals = globalsNow();
    const out = new Set();
    for (const site of arr(w?.gameScenario?.social?.osint?.sites)) {
        if (!isObj(site) || site.type !== 'social') continue;
        let live = [];
        try { live = arr(w?.socialFeed?.postsFor?.(site.id, person)); } catch (e) { live = []; }
        for (const prof of arr(site.profiles)) {
            if (!isObj(prof) || prof.person !== person || !entryShown(prof, globals)) continue;
            for (const p of [...arr(prof.posts), ...live]) if (isObj(p) && entryShown(p, globals)) out.add(String(p.id || p.text || ''));
        }
    }
    return [...out];
}

/**
 * What Mythos said when it gave up on this person, or '' when it hasn't, when their feed wasn't read to the end,
 * or when they have posted since. While it holds, another cast says it again, free (mythos-run.js).
 */
export function givenUpLine(settings, person) {
    if (!settings || typeof person !== 'string' || !person) return '';
    const m = readMarks(settings, person)._gaveUp;
    if (!isObj(m) || typeof m.line !== 'string' || !m.line || !Array.isArray(m.posts)) return '';
    return postsShown(person).every((id) => m.posts.includes(id)) ? m.line : '';
}

const pronounsOf = (person) => pronounWords(person?.pronouns);

/** "Chris's", "Accounts'": the strip's one way of writing a possessive. */
export { possessive };

/** ` "Tom has put the..."`: a post's first five words. It goes on screen by textContent only. */
function openingOf(text) {
    const words = (typeof text === 'string' ? text : '').replace(/["\u0000-\u001f\u007f]/g, ' ').trim().split(/\s+/).filter(Boolean);
    if (!words.length) return '';
    return ` "${words.slice(0, 5).join(' ').slice(0, 60)}${words.length > 5 ? '...' : ''}"`;
}

/**
 * Every post that carries the fact, authored and the feed's revealed ones: [{ feed, text }], text as the strip
 * names it ("Priya's post of 3 May": the poster's first name where the people data has one, the date as the post
 * shows it; null when the poster has no name). `feed`: a feed post, whose read the game records. `person`: who
 * posted it.
 */
function postsCarrying(factId) {
    const w = typeof window !== 'undefined' ? window : null;
    const social = w?.gameScenario?.social || {};
    const bare = (f) => (typeof f === 'string' && f.startsWith('se_intel_') ? f.slice(9) : f);
    const want = bare(factId);
    const out = [];
    for (const site of arr(social.osint?.sites)) {
        if (!isObj(site) || site.type !== 'social') continue;
        for (const prof of arr(site.profiles)) {
            if (!isObj(prof) || typeof prof.person !== 'string') continue;
            let live = [];
            try { live = arr(w?.socialFeed?.postsFor?.(site.id, prof.person)); } catch (e) { live = []; }
            const who = arr(social.people).find((p) => p && p.id === prof.person)?.forms || {};
            const name = [who.first, who.short, who.full].find((x) => typeof x === 'string' && x.trim());
            const tagged = [...arr(prof.posts).map((p) => [p, isObj(p) && p.fromFeed === true]), ...live.map((p) => [p, true])];
            const several = new Set(tagged.map(([p]) => p?.id || p?.text)).size > 1;
            for (const [post, feed] of tagged) {
                if (!isObj(post) || typeof post.fact !== 'string' || bare(post.fact) !== want) continue;
                const date = typeof post.date === 'string' && post.date.trim() && post.date.length <= 24 ? ` of ${post.date.trim()}` : '';
                const text = name ? `${possessive(name.trim().slice(0, 60))} post${date}` : null;
                // `full`: which post, where this person has several and it shows no date
                out.push({ feed, person: prof.person, text, full: text && !date && several ? `${text}${openingOf(post.text)}` : text });
            }
        }
    }
    return out;
}

/**
 * Where a held clue came from, when that is a post the player has seen: "Priya's post of 3 May". Null
 * otherwise: then the strip says nothing about a post. See clueSourceOf for the rule.
 */
export function postSourceOf(factId) {
    const src = sourceOf(factId);
    return src && src.kind === 'post' ? src.text : null;
}

/** Every object the scenario places or hands out, contents included: [{ id, name }]. */
function scenarioObjects(scenario) {
    const out = [];
    const walk = (list) => {
        for (const o of arr(list)) {
            if (!isObj(o)) continue;
            if (typeof o.id === 'string' && typeof o.name === 'string') out.push(o);
            walk(o.contents);
            walk(o.items);
        }
    };
    for (const room of Object.values(isObj(scenario?.rooms) ? scenario.rooms : {})) walk(room?.objects);
    walk(scenario?.startItemsInInventory);
    for (const role of arr(scenario?.playerRoles)) walk(role?.items);
    return out;
}

/** "Note taped to the printer" -> "the note taped to the printer"; "Priya's letter" and "The rota" kept as they read. */
function itemPhrase(name, people) {
    const nm = name.trim().slice(0, 60);
    const first = nm.split(/\s+/)[0] || '';
    if (/^(the|a|an|your)$/i.test(first)) return nm[0].toLowerCase() + nm.slice(1);
    const bare = first.replace(/'s?$/i, '');
    const isName = /'s?$/.test(first) || arr(people).some((p) => Object.values(isObj(p?.forms) ? p.forms : {})
        .some((f) => typeof f === 'string' && f.split(/\s+/).includes(bare)));
    if (isName) return nm;
    return /^[A-Z][a-z]*$/.test(first) ? `the ${nm[0].toLowerCase()}${nm.slice(1)}` : `the ${nm}`;
}

/**
 * Where a held clue came from, for the strip, named only where the player has really seen it or noted the clue
 * from it. A feed post's read is recorded (se_feed_read_<fact>): then that post, when only one feed post carries
 * the fact. Otherwise the one possible origin among the authored posts that carry it and the item the fact names
 * as its `source`; with more than one possible, none is named. With none at all, the Notebook entry grantFact
 * wrote for it (its title, as the Notebook shows it). Null when nothing can be named: then nothing is said.
 * With `person` (who is being mailed), where any of the posts carrying the fact are theirs, only those count.
 */
export function clueSourceOf(factId, person = null) {
    const src = sourceOf(factId, person);
    return src ? src.text : null;
}

/** clueSourceOf with what kind of origin it is; `own`: a post by `person`. */
function sourceOf(factId, person = null) {
    if (typeof factId !== 'string' || !factId) return null;
    const w = typeof window !== 'undefined' ? window : null;
    const scenario = w?.gameScenario || {};
    const social = scenario.social || {};
    const bare = factId.startsWith('se_intel_') ? factId.slice(9) : factId;
    const posts = postsCarrying(bare);
    const one = (list) => {
        const names = [...new Set(list.map((x) => x.text))];
        if (names.length !== 1 || !names[0]) return null;
        const full = [...new Set(list.map((x) => x.full))];
        const own = !!person && list.every((x) => x.person === person);
        return { kind: 'post', text: full.length === 1 ? full[0] : names[0], own };
    };
    // Their own posts before anybody else's
    const narrow = (list) => {
        const theirs = person ? list.filter((p) => p.person === person) : [];
        return theirs.length ? theirs : list;
    };
    if (globalsNow()[FEED_READ_PREFIX + bare] === true) {
        const feed = posts.filter((p) => p.feed);
        if (feed.length) return one(narrow(feed));
    }
    const fact = isObj(social.intelFacts) ? social.intelFacts[bare] : null;
    const authored = narrow(posts.filter((p) => !p.feed));
    let item = null;
    if (isObj(fact) && typeof fact.source === 'string' && fact.source) {
        const o = scenarioObjects(scenario).find((x) => x.id === fact.source && x.name.trim());
        if (o) item = itemPhrase(o.name, social.people);
    }
    const possible = new Set([...authored.map((p) => `p:${p.text}`), ...(item ? [`i:${item}`] : [])]);
    if (possible.size > 1) return null;
    if (authored.length) return one(authored);
    if (item) return { kind: 'item', text: item };
    if (!isObj(fact)) return null;
    // No post or item: the Notebook entry grantFact wrote for it. Only one the player holds: a clue set by a
    // conversation writes no entry, and then nothing is said.
    const body = typeof fact.noteText === 'string' ? fact.noteText : fact.text;
    if (typeof body !== 'string' || !body) return null;
    const note = arr(w?.gameState?.notes).find((n) => isObj(n) && n.text === body && typeof n.title === 'string' && n.title.trim());
    return note ? { kind: 'note', text: `your note "${note.title.trim().slice(0, 60)}"` } : null;
}

/** Plain lines for one person, taken in turn where there are two wordings. */
function mailLines(name, P) {
    const turns = new Map();
    const turn = (key, list) => { const n = turns.get(key) || 0; turns.set(key, n + 1); return list[n % list.length]; };
    const fail = (f) => {
        if (!f) return `${name} wouldn't open it`;
        switch (f.id) {
        case 'senderTrust':
            if (f.detail === 'address') return "the address doesn't match the name";
            if (f.detail === 'name') return "the name doesn't match the address";
            return turn('s-', [`not someone ${name} knows`, `${name} doesn't know this sender`]);
        case 'senderAuth': return 'the sender checks would fail';
        case 'addressedTo': return turn('g-', [`doesn't use ${possessive(name)} name`, `not addressed to ${name} by name`]);
        case 'pretextRelevant': return turn('p-', [`not something ${name} is expecting`, `no reason for ${name} to read on`]);
        case 'urgencyCalibrated': return turn('u-', [`too pushy for ${name}`, `too rushed for ${name}`]);
        case 'linkCredible': return "the link doesn't look right";
        case 'attachmentPlausible':
            if (f.state === 'missing') return "it mentions a file that isn't attached";
            if (f.state === 'pretext-mismatch') return 'nothing in it explains running a program';
            return 'the wrong kind of file for the story';
        default: return `it doesn't convince ${name}`;
        }
    };
    const pass = (step, v) => {
        if (step === 'sender') {
            return v.sender === 'strong'
                ? turn('s+', [`someone ${name} knows. ${upper(P.theyd)} open this`, `a name ${name} trusts. ${upper(P.theyd)} open it`])
                : `not someone ${name} knows, so the subject has to get it opened`;
        }
        if (step === 'greeting') return turn('g+', [`uses ${possessive(name)} name`, `addressed to ${name}`]);
        if (step === 'pretext') return turn('p+', [`a reason that fits ${name}`, `something ${name} would expect`]);
        return turn('a+', ['a fair request', 'nothing odd in the request']);
    };
    return { fail, pass };
}

function labelOf(step, opt) {
    const text = typeof opt?.label === 'string' ? opt.label : '';
    if (step === 'sender') return `From ${text || 'this account'}`;
    const word = { greeting: 'Greeting', pretext: 'Reason', ask: 'Request' }[step];
    return text ? `${word} "${text}"` : word;
}

/**
 * The mail half: opens the mail program on the person and tries drafts, one part at a time, then sends the
 * one that fits. Called after the feed half ends on its own (not after Stop, a close or running out of tokens).
 * Fills `state` ({ drafts, spent, ended, line, sent }); never throws out.
 */
export async function workOnMail(run, state) {
    const settings = run?.settings;
    if (!settings || typeof run.targetId !== 'string' || !run.targetId) return; // a feed-only person
    try { await mailRun(run, state); } catch (err) {
        console.error('Mythos mail run failed:', err);
        window.MinigameFramework?.currentMinigame?.root?.classList?.remove('mail-client--mythos-running');
        state.ended = state.ended || 'failed';
    }
}

async function mailRun(run, state) {
    const settings = run.settings;
    const win = window;
    const name = cleanName(run.name);
    const person = typeof run.person === 'string' ? run.person : '';
    const social = win.gameScenario?.social || {};
    const target = arr(social.phishTargets).find((t) => t && t.id === run.targetId) || null;
    const say = (ended, line) => { state.ended = ended; state.line = line; win.gameAlert?.(line, 'info', settings.name, 4000); };
    if (!target || !run.mail || typeof win.startMailClientMinigame !== 'function') { say('no-mail', `You need a computer with ${pronounsOf(arr(social.people).find((p) => p && p.id === person)).their} feed and your mail.`); return; }
    const marks = readMarks(settings, person);
    const status = mailStatusOf(run);
    if (status !== 'open') { say(status === 'landed' ? 'already-sent' : 'reply-pending', statusLine(run, status)); return; }

    const fw = win.MinigameFramework;
    win.startMailClientMinigame(run.mail);
    const client = fw?.currentMinigame;
    if (!client || typeof client.judgeDraft !== 'function' || typeof client.contacts !== 'function') { state.ended = 'no-mail'; return; }

    const P = pronounsOf(arr(social.people).find((p) => p && p.id === person));
    const L = mailLines(name, P);
    const wallet = assistantWallet(settings);
    let stopped = false;
    let skipping = state.skipped === true; // Skip on the feed goes straight to the finished email too
    let opened = false;
    let sent = false;
    let plan = null;
    let replyWait = false; // waiting for the reply to Mythos's send: a Skip now ends that wait
    let skipWait = false;
    const strip = buildStrip(client.root?.ownerDocument || document, settings, {
        onStop: () => { stopped = true; },
        onSkip: () => { if (replyWait) skipWait = true; else { skipping = true; state.skipped = true; } },
        skipLabel: 'Skip, show the finished email',
        withParts: true,
        fold: {
            host: client.root,
            onFold: (f) => client.root?.classList?.toggle('mail-client--mythos-folded', f),
            // The composer's Back and Send bar give the form their room (css); Stop is the way out
            onRunning: (r) => client.root?.classList?.toggle('mail-client--mythos-running', r)
        }
    });
    client.mountFoot?.(strip.root);
    const show = (text) => { state.line = text; strip.say(text); strip.money(state.spent, wallet.left()); };
    // The player picking someone else in "To" ends the run as Stop does. Only a person's own pick fires
    // 'change' (Mythos sets the recipient through the composer). Heard before the composer acts on it, so
    // what is on screen is still the draft to the person cast at.
    let moved = null; // { contactId, draft }: who they picked, and the draft as it stood
    const onPick = (e) => {
        const el = e.target;
        if (sent || !client.composer || !el?.classList?.contains('mail-compose-to') || el.value === client.composer.contactId) return;
        moved = { contactId: el.value, draft: moved ? moved.draft : client.composer.draft() };
        // Mythos's filled-in draft is not the player's: the composer must not keep it for this person
        client.composer.edited = false;
        client.composer.filled = false;
        client.composer._draftRestored = false;
        client.composer.carriedFrom = null;
    };
    client.root?.addEventListener('change', onPick, true);
    // Any mail the player sends by hand, to anyone, ends the run (byHand, below): Mythos never tries on after it
    const over = () => stopped || !!moved || client._gone === true || fw.currentMinigame !== client || (opened && !client.composeOpen) || byHand();
    const wait = async (ms) => {
        const until = Date.now() + ms;
        while (!over() && !skipping && Date.now() < until) {
            await new Promise((r) => setTimeout(r, Math.min(PEOPLE_PACE.sliceMs, Math.max(0, until - Date.now()))));
        }
    };

    // The player's own drafts: Mythos's tries are never saved over them (saving is off during the run, so a
    // reload partway finds theirs), and this copy puts them back on every ending, a send included.
    const origAccount = client.account?.id || null;
    const savedDrafts = JSON.parse(JSON.stringify(client.mailState?.drafts || {}));
    // A draft Mythos left on an earlier cast is not the player's own, nor is a form with nothing written in it
    const left = leftDraft(settings);
    const blanks = blankDrafts(settings);
    const owned = Object.values(savedDrafts).filter((d) => isObj(d) && !blanks.some((b) => sameDraft(b, d)));
    const hadOwn = owned.length > 0;
    const mythosLeft = hadOwn && !!left?.draft && owned.every((d) => sameDraft(d, left.draft));
    // A draft to someone else is kept for them, and the form stays on the person cast at
    const elsewhere = (d, c) => !!(c && d?.contactId && d.contactId !== c.id);
    const startContact = client.contacts().find((c) => c && c.targetId === target.id) || null;
    const shown = owned.includes(savedDrafts[origAccount]) ? savedDrafts[origAccount] : owned[0];
    const back = elsewhere(shown, startContact) ? 'kept' : 'back';
    // and the line names them, so it never reads as a draft to the person cast at
    const keptFor = back === 'kept' ? client.contacts().find((c) => c && c.id === shown.contactId)?.name : null;
    const forWhom = typeof keptFor === 'string' && keptFor ? ` to ${keptFor}` : '';
    const theDraft = `${mythosLeft ? `${settings.name}'s draft` : 'Your own draft'}${forWhom}`;
    const backLine = hadOwn ? `${theDraft} is ${back}.` : '';
    client._mythosRunning = true;
    let keepTry = false; // section 7: leave Mythos's filled-in draft for the player to carry on by hand
    const sentCount = () => client.mailState?.metrics?.[target.id]?.sent || 0;
    const sentAtStart = sentCount();
    client._onDraftChange = () => {};
    // A send by the player's own hand during the run: every send is recorded by the client (composer and
    // suggested replies alike); handSent adds which account, and whether it was their stored draft
    let handSends = 0;
    let sending = false; // Mythos's own send is on its way
    let handSent = null;
    const ownRecord = Object.prototype.hasOwnProperty.call(client, 'recordSend');
    const record = client.recordSend;
    if (typeof record === 'function') {
        client.recordSend = (...a) => { if (!sending) handSends += 1; return record.apply(client, a); };
    }
    const runHook = client.params?.onSend;
    if (client.params) {
        client.params.onSend = (...a) => {
            const account = client.account?.id || null;
            let d = null;
            try { d = a[1]?.draft?.() || null; } catch (e) { d = null; }
            handSent = { account, own: !!(account && savedDrafts[account] && sameDraft(savedDrafts[account], d)) };
            return typeof runHook === 'function' ? runHook(...a) : undefined;
        };
    }
    // What the note on the left draft may say: "didn't convince" only of the very draft a try was shown failing
    // with. Stopped while the next parts go in, the form holds one nobody has judged
    let failedDraft = null;
    const draftMark = (draft) => ({ account: client.account?.id || null, draft, to: name, failed: gaveUp || (!keepTry && !!failedDraft && sameDraft(failedDraft, draft)) });
    const putBackStored = (skip = null) => {
        const ids = new Set([...Object.keys(savedDrafts), ...Object.keys(client.mailState?.drafts || {})]);
        for (const id of ids) {
            if (id === skip) continue;
            const d = savedDrafts[id] ? JSON.parse(JSON.stringify(savedDrafts[id])) : null;
            if (client.scheduler?.setDraft) client.scheduler.setDraft(id, d);
            else if (client.mailState) {
                const ds = client.mailState.drafts || (client.mailState.drafts = {});
                if (d) ds[id] = d; else delete ds[id];
            }
        }
    };
    // They picked someone else: their own drafts are stored as before and also kept by recipient, and the
    // composer stays on the person picked. With no draft of their own, a settled part is kept as Stop keeps it.
    const leaveOnPicked = (keepMine) => {
        const kept = client.keptDrafts?.();
        putBackStored();
        for (const d of Object.values(savedDrafts)) if (!mythosLeft && d?.contactId) kept?.set(d.contactId, d);
        if (client._gone === true || fw.currentMinigame !== client) return;
        const mine = keepMine ? moved.draft : null;
        if (mine?.contactId) {
            if (!kept?.has(mine.contactId)) kept?.set(mine.contactId, mine);
            client._onDraftChange(mine);
            markLeftDraft(settings, draftMark(mine));
        }
        if (client.composeOpen) client.closeCompose(false);
        if (origAccount && client.account?.id !== origAccount
            && client.accounts?.some((a) => a?.id === origAccount)) client.switchAccount(origAccount);
        client.openCompose({ presetContactId: moved.contactId });
        const c = client.composer;
        if (c?._takeKept(moved.contactId)) c.render();
    };
    const restoreOwn = () => {
        putBackStored();
        if (!opened || client._gone === true || fw.currentMinigame !== client) return;
        if (client.composeOpen) client.closeCompose(false);
        if (origAccount && client.account?.id !== origAccount) client.switchAccount(origAccount);
        // Their own draft on this account comes back; with none, the composer stays on the person cast at
        // or whose stored draft is to someone else
        const own = savedDrafts[client.account?.id];
        const at = contactOn();
        const c = own && !elsewhere(own, at) ? null : at;
        const kept = client.keptDrafts?.();
        if (c && own && !(mythosLeft && kept?.has(own.contactId))) kept?.set(own.contactId, JSON.parse(JSON.stringify(own)));
        client.openCompose(c ? { presetContactId: c.id } : undefined);
        if (c && own && client.composer?._takeKept(c.id)) client.composer.render();
    };
    // The one place drafts are settled, once: at a send (before any wait for the reply) or at end().
    // With a draft of the player's own: theirs comes back unchanged, whatever the ending. With none: a send
    // leaves nothing behind, and a settled part (or section 7's paid try) stays in the composer to carry on.
    // What Mythos settled is kept in the marks either way, so a recast isn't charged for it again.
    let draftsSettled = false;
    let draftStays = false; // Mythos's own draft is still in the form at the end
    const byHand = () => handSends > 0 && !sent;
    const ownSent = () => !!(handSent && handSent.own);
    const settleDrafts = () => {
        if (draftsSettled) return;
        draftsSettled = true;
        delete client._mythosRunning;
        delete client._onDraftChange;
        client.root?.removeEventListener('change', onPick, true);
        if (ownRecord) client.recordSend = record; else delete client.recordSend;
        if (client.params) client.params.onSend = runHook;
        if (sent) { if (hadOwn) putBackStored(); return; }
        // The player sent one themselves meanwhile: their own stored drafts come back, bar the one they sent
        if (byHand()) { if (hadOwn) putBackStored(ownSent() ? handSent.account : null); return; }
        const settled = plan ? plan.settled() : [];
        if (moved) { leaveOnPicked(!hadOwn && (keepTry || settled.length > 0)); return; }
        if (!hadOwn && (keepTry || settled.length) && client.composeOpen && client.composer) {
            const d = client.composer.draft();
            client._onDraftChange(d);
            markLeftDraft(settings, draftMark(d));
            client.composer.edited = false; // Mythos's words: changing "To" never puts them over a kept draft
            client.composer.filled = true; // but keeps them where there is none
            client.composer.carriedFrom = null; // "Send as" never takes them to another account's drafts
            window.mythosDraftNote?.(client);
            draftStays = true;
        } else restoreOwn();
    };
    // Each part a try has shown passing, by step (the ending's list). Only what the tries already showed.
    const good = {};
    const failed = new Set(); // the steps a try has been shown failing on
    const judged = new Set(); // the steps that were in a draft judged this run
    let gaveUp = false; // stopped for good: nothing Mythos could write would win them
    let listed = false; // the list shows once Mythos has worked out what it could try
    const end = (ended, line) => {
        state.ended = ended;
        settleDrafts();
        if (line) show(line);
        if (listed) {
            strip.parts('What passed:', passedRows());
        }
        strip.done();
        // Nothing sent by Mythos: once the player sends one by hand, its last line ("Stopped after ...") goes
        if (!sent && client.params) {
            const hook = client.params.onSend;
            client.params.onSend = (...a) => {
                client.params.onSend = hook;
                strip.root.remove?.();
                client.root?.classList?.remove('mail-client--mythos', 'mail-client--mythos-folded');
                return typeof hook === 'function' ? hook(...a) : undefined;
            };
        }
    };
    const cost = PEOPLE_COSTS.draft;

    const can = typeof client.canSend === 'function' ? client.canSend({ targetId: target.id }) : { ok: true };
    if (!can.ok) { end('refused', `${can.why || 'No mail can be sent from here.'} Nothing spent.`); return; }
    const contactOn = () => client.contacts().find((c) => c && c.targetId === target.id) || null;
    const contact = contactOn();
    if (!contact) { end('no-contact', `${name} isn't in this mail program's contacts. Nothing spent.`); return; }
    if (client.composeOpen) client.closeCompose(false);
    client.openCompose({ presetContactId: contact.id });
    let composer = client.composer;
    if (!client.composeOpen || !composer) { end('no-compose', 'The mail program has no room for a new message. Nothing spent.'); return; }
    opened = true;
    if (!composer.useJudgedForm()) { end('ink', `${name} only answers plain replies: write to ${P.them} yourself. Nothing spent.`); return; }

    const intel = isObj(social.intelFacts) ? social.intelFacts : {};
    const options = buildMailOptions({
        target,
        templates: social.templates,
        accounts: [client.account, ...arr(client.accounts).filter((a) => a && a.id !== client.account?.id)].filter((a) => a && !composer.isBurned(a)),
        optionsFor: (slot) => composer.optionsFor(slot),
        heldIds: composer.heldIds,
        payloadKit: client.config?.payloadKit,
        aboutValue
    });

    // Fill one combination into the real composer. False when its sender can't write to this person.
    const apply = (parts) => {
        const s = parts.sender || {};
        if (s.account && client.account?.id !== s.account) {
            const r = client.switchAccount(s.account);
            composer = client.composer;
            if (!r || !composer || !client.composeOpen) return false;
        }
        const c = contactOn();
        if (!c) return false;
        if (composer.contactId !== c.id) composer.selectContact(c.id);
        if (!composer.useJudgedForm()) return false;
        const fromId = s.from || composer.templateSet('from')[0];
        if (fromId) composer.chooseTemplate('from', fromId);
        for (const st of ['greeting', 'pretext', 'ask']) if (parts[st]?.template) composer.chooseTemplate(st, parts[st].template);
        // Blanks after every wording, since choosing a wording drops the blanks of the one it replaced
        for (const st of STEPS) for (const [id, v] of Object.entries(parts[st]?.slots || {})) composer.setSlot(id, v);
        if (parts.pretext?.subject) composer.setSubject(parts.pretext.subject);
        composer.setAttachment(parts.ask?.attachment || null);
        return true;
    };
    // The parts in the draft now, with the one just set marked (item 18: the wording judged stays in view)
    const showDraft = (parts, now) => {
        strip.parts('In the draft:', STEPS.map((st) => ({
            label: PART_LABEL[st], text: parts?.[st] ? partText(st, parts[st]) : '...', now: st === now
        })));
        if (now) revealRow(shownRow = now);
    };
    let shownRow = null;
    // The row of the form a part went into, brought into view inside the composer's own scroll box only
    function revealRow(st) {
        const box = client.composer?.root;
        if (!box?.querySelector || !st) return;
        const all = (sel) => [...box.querySelectorAll(`:scope > ${sel}`)];
        let main = all(`[data-part="${st === 'sender' ? 'from' : st}"]`);
        if (st === 'sender') main = [...all('.mail-compose-part:not([data-part])'), ...main];
        const extra = st === 'sender' ? all('.mail-compose-sendas')
            : st === 'pretext' ? [box.querySelector('.mail-compose-subject, .mail-compose-subject-fixed')?.closest('.mail-compose-row')].filter(Boolean) : [];
        if (!main.length) main = extra;
        if (!main.length) return;
        const view = box.getBoundingClientRect();
        const foot = box.querySelector('.mail-compose-foot')?.offsetHeight ? box.querySelector('.mail-compose-foot') : box.querySelector('.mail-compose-send-bar');
        // A pinned foot (and "More below" on its top edge) lies over the bottom of the box
        const height = box.clientHeight - (foot?.offsetHeight ? foot.offsetHeight + (foot.querySelector('.mail-more:not([hidden])')?.offsetHeight || 0) : 0);
        const span = (nodes) => {
            const rects = nodes.map((n) => n.getBoundingClientRect());
            const at = (y) => y - view.top + box.scrollTop;
            return { top: at(Math.min(...rects.map((r) => r.top))), bottom: at(Math.max(...rects.map((r) => r.bottom))) };
        };
        let { top, bottom } = span([...main, ...extra]);
        if (bottom - top > height) ({ top, bottom } = span(main));
        let to = null;
        if (top < box.scrollTop) to = top;
        else if (bottom > box.scrollTop + height) to = Math.min(top, bottom - height);
        if (to === null) return;
        if (!reducedMotion() && typeof box.scrollTo === 'function') box.scrollTo({ top: to, behavior: 'smooth' });
        else box.scrollTop = to;
    }
    const keysOf = (parts) => Object.fromEntries(STEPS.map((s) => [s, parts[s]?.key]).filter(([, k]) => typeof k === 'string'));

    const stoppedLine = () => {
        const after = !state.drafts ? 'before the first try' : state.drafts === 1 ? 'after 1 try' : `after ${state.drafts} tries`;
        if (byHand()) {
            const yours = !hadOwn ? '' : ownSent() ? ` ${theDraft} went with it.` : ` ${backLine}`;
            return `Stopped ${after}: you sent one yourself. Mythos sent nothing.${yours}`;
        }
        if (moved) {
            const draft = !hadOwn ? (plan.settled().length ? ' The draft is kept.' : '') : ` ${theDraft} is ${mythosLeft ? back : 'kept'}.`;
            return `Stopped ${after}: you picked someone else. Nothing sent.${draft}`;
        }
        const kept = plan.settled().length && !hadOwn ? 'The draft is kept.' : backLine;
        return `Stopped ${after}. Nothing sent. ${kept}`.trim();
    };
    // A person whose mail needs a page or the server's own check (MYTHOS_PEOPLE.md section 7): one paid try, then stop
    const needsMore = target.serverJudge === true || !!target.expectedLink || arr(target.requiredFactors).includes('linkCredible');
    // A sign-in page that failed for a cause only the page decides (PAGE_CAUSES): the same words for everyone
    const pageLine = `The sign-in page needs work, and Mythos can't change a page. You can change it yourself and try again. Nothing sent.`;
    // The page attached now: its link and what the saved page holds, so a page changed since reads as a new one
    const pageNow = () => {
        const c = client.composer;
        const id = c && typeof c.link === 'string' ? c.link : '';
        if (!id) return '';
        const kit = arr(client.config?.payloadKit).find((k) => k && k.id === id);
        const pages = (c.globals && typeof c.globals === 'object' ? c.globals : globalsNow()).se_landing_pages;
        const rec = kit && typeof kit.landingPageId === 'string' && isObj(pages) ? pages[kit.landingPageId] : null;
        const norm = (x) => (Array.isArray(x) ? x.map(norm) : isObj(x) ? Object.keys(x).sort().reduce((o, k) => { o[k] = norm(x[k]); return o; }, {}) : x);
        return `${id}|${JSON.stringify(norm(isObj(rec) ? { choices: rec.choices, credibility: rec.credibility, meetsThreshold: rec.meetsThreshold } : null))}`;
    };
    if (needsMore) {
        let pageNeedsWork = false;
        const line7 = `Mythos only writes words, and an email to ${name} needs more: a page, or a check Mythos can't do. You can still do it yourself. Nothing sent.`;
        plan = createMailPlan(options, { maxTries: 1 });
        listed = true;
        const step = plan.next();
        const paid = marks._s7 === true;
        if (step.kind !== 'try') { end('needs-more', line7); return; }
        if (!paid && wallet.left() < cost) { end('tokens', `Out of tokens. Nothing sent.`); return; }
        if (!apply(step.parts)) { end('needs-more', line7); return; }
        showDraft(step.parts, null);
        if (!paid) {
            writeMarks(settings, person, { ...readMarks(settings, person), _s7: true });
            wallet.charge(cost);
            state.spent += cost;
            state.drafts += 1;
        }
        if (target.serverJudge === true) show(`Filled in a draft to ${name}. Mythos can't test this one.`);
        else {
            const r = client.judgeDraft(composer.buildMessage());
            pageNeedsWork = !!verdictOf(r)?.linkCause;
            if (verdictOf(r)) for (const st of STEPS) if (step.parts[st]) judged.add(st);
            const f = arr(r?.factors).find((x) => x && x.mode === 'required' && !x.pass);
            if (f && OWNER[f.id]) failed.add(OWNER[f.id]);
            show(f ? `Tried a draft to ${name}: ${L.fail(f)}.` : `Tried a draft to ${name}.`);
        }
        await wait(readMs(state.line));
        if (byHand()) { end('by-hand', stoppedLine()); return; }
        if (moved) { keepTry = !hadOwn; end('stopped', stoppedLine()); return; }
        // With no draft of their own, the player carries on from Mythos's; with one, theirs comes back
        keepTry = !hadOwn;
        if (pageNeedsWork) { end('page', pageLine); return; }
        end('needs-more', line7);
        return;
    }

    const known = Object.entries(marks).filter(([k, v]) => k.startsWith('[') && isObj(v) && isObj(v.keys))
        .map(([, v]) => ({ keys: v.keys, verdict: v.verdict, tried: true }));
    // Somebody no email can win: a few tries over every cast, whose lines show what Mythos ran into, then it stops
    const hopeless = noReasonFits(target, social.templates);
    plan = createMailPlan(options, { known, maxTries: hopeless ? Math.max(0, GIVE_UP_TRIES - known.length) : PEOPLE_COSTS.maxDrafts });
    listed = true;
    // What earlier casts' tries showed passing counts too
    const optOf = (st, key) => arr(options[st]).find((o) => o && o.key === key) || null;
    for (const k of known) {
        const v = isObj(k.verdict) ? k.verdict : {};
        for (const st of STEPS) {
            const o = optOf(st, k.keys[st]);
            if (o && (v.landed || (st === 'sender' && v.sender === 'strong'))) good[st] = o;
        }
    }
    const bad = { sender: new Set(), greeting: new Set(), pretext: new Set() };
    const announced = new Set();
    const lastFail = {}; // by step: the last failing factor a try met, for the ending
    const isBad = { sender: (v) => v.sender === 'bad' || (v.sender === 'weak' && !v.opened), greeting: (v) => v.greeting === false, pretext: (v) => v.pretext === false };
    const noneIs = { sender: `is someone ${name} knows`, greeting: `uses ${possessive(name)} name`, pretext: `gives ${name} a reason to read on` };
    const stopLine = (why, settled, part = null) => {
        if (why === 'page') return pageLine;
        if (why === 'unopened-subject') {
            failed.add('pretext');
            return `None of the subjects tried would get ${name} to open it, and none of your senders is someone they trust. Find out what they care about. Nothing sent.`;
        }
        if (why === 'cap') {
            const found = settled.map((s) => STEP_WORD[s]);
            const next = STEP_WORD[STEPS[Math.min(settled.length, 3)]];
            const mid = found.length ? `${upper(andList(found))} found; the ${next} still isn't right.` : `The ${next} still isn't right.`;
            return `${numberWord(PEOPLE_COSTS.maxDrafts)} tries used. ${mid} Use ${settings.name} on ${P.them} again to carry on.`;
        }
        // Nothing left: the part that failed and where to look, the same words for everyone, then the
        // person's own authored answer to it (the lesson). Never whether anything would work, never the clue.
        const at = part || (why === 'unopened' ? 'sender' : STEPS[Math.min(settled.length, 3)]);
        failed.add(at);
        const look = {
            sender: `None of the senders you hold is someone ${name} trusts. Someone they deal with might do better, but some people check every mail.`,
            greeting: `None of the greetings you hold is how ${name} expects to be addressed. Find out what they are called.`,
            pretext: `None of the reasons you hold is something ${name} is expecting. Find out what is going on in their work.`,
            ask: `None of the requests you hold is something ${name} would do. Find out what they are usually asked for.`
        }[at];
        const f = lastFail[at];
        const said = f && isObj(target.factorStrings?.[f.id]) && typeof f.reply === 'string' && f.reply ? ` ${name}: "${f.reply}"` : '';
        return `${look}${said} Nothing sent.`;
    };
    // The end of it for somebody no email can win: the mission's own words for why, or their answer to a reason
    const giveUpLine = () => {
        const own = isObj(target.factorStrings?.pretextRelevant) ? target.factorStrings.pretextRelevant : {};
        const str = (v) => (typeof v === 'string' ? v.trim() : '');
        const why = str(own.fail) ? ` ${upper(str(own.fail)).replace(/([^.!?"'])$/, '$1.')}` : str(own.reply) ? ` ${name}: "${str(own.reply)}"` : '';
        return `Nothing I could write would get past ${name}.${why} Nothing sent.`;
    };
    show(`Writing to ${name}.`);
    let prev = null;
    const failsOn = {}; // by step: how many tries failed on it (the quick pace starts at PEOPLE_PACE.quickFrom)
    const seenLines = new Set(); // no two try lines the same

    for (;;) {
        if (over()) { end(byHand() ? 'by-hand' : stopped || moved ? 'stopped' : 'closed', stoppedLine()); return; }
        if (client.composeOpen && client.composer) plan.page(pageNow());
        const step = plan.next();
        // Only after a paid try: an unpaid stop must not tell who can't be won
        if (step.kind === 'stop' && hopeless && known.length + state.drafts > 0) {
            gaveUp = true;
            const line = giveUpLine();
            writeMarks(settings, person, { ...readMarks(settings, person), _gaveUp: state.feedRead ? { line, posts: postsShown(person) } : null });
            end('given-up', line);
            return;
        }
        if (step.kind === 'stop') {
            const fresh = !plan.tries && known.length && step.why !== 'cap';
            const why = step.subjectFault ? 'unopened-subject' : step.why;
            end(step.why, fresh ? `Nothing new to try on ${name}. ${stopLine(why, step.settled, step.at)}` : stopLine(why, step.settled, step.at));
            return;
        }
        if (step.kind === 'send') { await sendIt(step.parts); return; }
        if (wallet.left() < cost) {
            end('tokens', plan.settled().length && !hadOwn ? 'Out of tokens. The draft is kept.' : `Out of tokens. ${backLine}`);
            return;
        }
        // Put together in view, one changed part at a time; Stop meanwhile costs nothing for this try
        const quick = skipping || Object.values(failsOn).some((n) => n >= PEOPLE_PACE.quickFrom);
        const built = await putTogether(step.parts, quick);
        if (over()) continue; // before apply: a draft of the player's is left as it is
        if (!built || !apply(step.parts)) {
            plan.record({ sender: step.parts.sender }, { sender: 'bad' }, { paid: false });
            continue;
        }
        revealRow(shownRow); // the apply above redrew the form
        // The page this request goes out with already needs work: not paid for again (the plan stops or moves on)
        if (plan.page(pageNow(), step.parts.ask)) continue;
        if (over()) continue;
        // Judged, marked and charged once, with the whole draft standing
        const result = client.judgeDraft(composer.buildMessage());
        const v = verdictOf(result);
        if (!v) { end('failed', 'The mail program could not judge this draft. Nothing sent.'); return; }
        if (v.linkCause) v.page = pageNow();
        // Marked first, then charged: a reload between the two never charges this try twice
        const m = readMarks(settings, person);
        m[step.key] = { keys: keysOf(step.parts), verdict: v };
        writeMarks(settings, person, m);
        wallet.charge(cost);
        state.spent += cost;
        state.drafts += 1;
        for (const st of STEPS) if (step.parts[st]) judged.add(st);
        plan.record(step.parts, v);
        if (v.sender === 'strong') good.sender = step.parts.sender;
        if (v.landed) for (const st of STEPS) good[st] = step.parts[st];
        for (const f of arr(result.factors)) if (f && f.mode === 'required' && !f.pass && OWNER[f.id]) lastFail[OWNER[f.id]] = f;
        if (!v.landed) {
            const f0 = arr(result.factors).find((f) => f && f.mode === 'required' && !f.pass && OWNER[f.id]);
            const at = !v.opened ? 'sender' : f0 ? OWNER[f0.id] : 'ask';
            failsOn[at] = (failsOn[at] || 0) + 1;
        }
        show(tryLine(step.parts, result, v));
        prev = step.parts;
        // Long enough to read; from the fourth try on a short beat, but the landing try always gets its time
        await wait(quick && !v.landed ? Math.max(PEOPLE_PACE.tryMs, PEOPLE_PACE.quickTryMs) : readMs(state.line));
    }

    // Each part that changed since the last try goes in on its own, the strip naming it and what it was built from.
    // False when the sender can't write to this person. The caller applies the whole draft after.
    async function putTogether(parts, quick) {
        const changed = STEPS.filter((st) => !prev || prev[st]?.key !== parts[st]?.key);
        if (quick || !changed.length) {
            const ok = apply(parts);
            if (ok) showDraft(parts, changed[0] || null);
            return ok;
        }
        const inNow = new Set();
        for (const st of changed) {
            inNow.add(st);
            const part = {};
            for (const t of STEPS) part[t] = (inNow.has(t) || !changed.includes(t)) ? parts[t] : prev?.[t];
            if (!apply(part)) return false;
            if (skipping) { showDraft(parts, null); return true; }
            show(partLine(st, parts[st])); // first: a longer headline leaves the list less room to scroll into
            showDraft(part, st);
            await wait(PEOPLE_PACE.partMs);
            if (over()) return true;
        }
        return true;
    }

    // The ending's list: a row for each part that passed or failed, and one row, naming them, for the parts that
    // share "the email failed before ..." or "not tried yet"
    function passedRows() {
        const rows = [];
        const shared = new Map(); // by kind: its row
        const share = (kind, st, text) => {
            const row = shared.get(kind);
            if (row) { row.label = `${row.label}, ${PART_LABEL[st]}`; row.text = text(true); return; }
            rows.push(shared.set(kind, { label: PART_LABEL[st], text: text(false) }).get(kind));
        };
        for (const st of STEPS) {
            const own = good[st] ? partText(st, good[st]) : gaveUp ? gaveUpText(st) : failed.has(st) ? failedText(st) : null;
            if (own !== null) rows.push({ label: PART_LABEL[st], text: own });
            else if (judged.has(st)) share('judged', st, (many) => `${draftStays ? 'in the draft, but ' : ''}the email failed before ${many ? 'these' : 'this'} counted`);
            else share('untried', st, () => 'not tried yet');
        }
        return rows;
    }

    // The list's words once Mythos has given up: nothing here hints that a better one exists
    function gaveUpText(st) {
        if (st === 'pretext') return `nothing that would get past ${name}`;
        if (st === 'sender' && failed.has(st)) return `not someone ${name} trusts`;
        return judged.has(st) ? 'made no difference' : 'not tried';
    }

    // The list's words for a step a try has been shown failing on
    function failedText(st) {
        if (st === 'sender') return draftStays ? `in the draft, but not someone ${name} trusts` : `no one ${name} trusts yet`;
        return draftStays ? "in the draft, but it doesn't fit yet" : 'none that fit yet';
    }

    function aboutValue(v) {
        return arr(composer?.entries).some((e) => e && e.value === v && intel[e.factId]?.subject === person);
    }

    // Where a value came from, when several held clues give it: their own post, then a clue about them, then as held
    function sourceForValue(val) {
        const found = arr(composer?.entries).filter((e) => e && e.value === val)
            .map((e) => ({ src: sourceOf(e.factId, person), aboutThem: intel[e.factId]?.subject === person }))
            .filter((x) => x.src);
        return (found.find((x) => x.src.own) || found.find((x) => x.aboutThem) || found[0])?.src || null;
    }

    // "From: Tom Reid, named in Priya's post of 3 May"; "Reason: the new rota, from Priya's post of 3 May".
    // A source is named only for a clue the player holds that came from a post.
    function partLine(st, opt) { return `${PART_LABEL[st]}: ${partText(st, opt)}`; }

    function partText(st, opt) {
        const values = Object.values(isObj(opt?.slots) ? opt.slots : {});
        const entryOf = (val) => arr(composer?.entries).find((e) => e && e.value === val) || null;
        const sources = values.map(sourceForValue).filter(Boolean);
        const src = (sources.find((x) => x.own) || sources[0])?.text || null;
        const text = typeof opt?.label === 'string' ? opt.label : '';
        if (st === 'sender') return `${text || 'this account'}${src ? `, named in ${src}` : ''}.`;
        const from = src ? `, from ${src}` : '';
        if (st === 'pretext') {
            const named = values.map((val) => entryOf(val)?.label).filter((x) => typeof x === 'string' && x);
            const subj = arr(target.subjects).find((x) => x && x.id === opt?.subject)?.text;
            const what = named.length ? andList(named) : `"${text}"`;
            const subjLine = typeof subj === 'string' && subj ? ` Subject: "${subj}"` : '';
            return `${what}${from}${named.length || from ? '.' : ''}${subjLine}`;
        }
        if (st === 'greeting') return `"${text}"${from}`;
        const file = opt?.attachment ? arr(client.config?.payloadKit).find((k) => k && k.id === opt.attachment)?.label : null;
        return `"${text}"${typeof file === 'string' && file ? `, with ${file} attached` : ''}${from}`;
    }

    function tryLine(parts, result, v) {
        failedDraft = result.landed === true ? null : client.composer?.draft?.() || null;
        // A sender is one name, whatever address it went with (mythos-mail-options.js `who`)
        const idOf = (s, o) => (s === 'sender' && typeof o.who === 'string' ? o.who : o.key);
        for (const s of Object.keys(bad)) {
            if (parts[s] && isBad[s](v)) bad[s].add(idOf(s, parts[s]));
            const n = new Set(arr(options[s]).map((o) => idOf(s, o))).size;
            if (n > 1 && bad[s].size >= n && !announced.has(s)) {
                announced.add(s);
                failed.add(s);
                return `${numberWord(n)} ${STEP_PLURAL[s]} tried: none ${noneIs[s]}.`;
            }
        }
        const focus = STEPS.find((s) => !prev || prev[s]?.key !== parts[s]?.key) || 'ask';
        const fails = arr(result.factors).filter((f) => f && f.mode === 'required' && !f.pass);
        const quote = (f) => (f && isObj(target.factorStrings?.[f.id]) && typeof f.reply === 'string' && f.reply ? ` "${f.reply}"` : '');
        let own = fails.find((f) => OWNER[f.id] === focus) || null;
        if (!own && focus === 'sender' && !v.opened && v.sender !== 'weak') own = fails.find((f) => OWNER[f.id] === 'sender') || { id: 'senderTrust' };
        if (!own && focus === 'pretext' && !v.opened) own = { id: '_open' };
        let text;
        if (own) failed.add(focus);
        if (own && own.id === '_open') text = `that subject wouldn't get ${name} to open it.`;
        else if (own) text = `${L.fail(own)}.${quote(own)}`;
        else {
            text = `${L.pass(focus, v)}.`;
            if (focus !== 'sender' || v.sender === 'strong') good[focus] = parts[focus];
            if (v.landed) text += ` That would convince ${name}.`;
            else {
                const other = fails[0] || (!v.opened ? null : undefined);
                if (other && OWNER[other.id]) failed.add(OWNER[other.id]);
                if (other !== undefined) text += ` Not yet: ${L.fail(other)}.${quote(other)}`;
            }
        }
        // The part that changed since the last try, then what came of it, in one of three wordings by try number
        const label = labelOf(focus, parts[focus]);
        const low = label[0].toLowerCase() + label.slice(1);
        const n = state.drafts;
        let line = n % 3 === 2 ? `Try ${n}, ${low}: ${text}`
            : n % 3 === 0 ? `Now ${focus === 'sender' ? '' : 'with '}${low}: ${text}` : `${label}: ${text}`;
        if (seenLines.has(line)) line = `${line} (try ${n})`;
        seenLines.add(line);
        return line;
    }

    async function sendIt(parts) {
        if (byHand()) { end('by-hand', stoppedLine()); return; }
        if (!apply(parts)) { end('unconvincing', stopLine('unconvincing', [])); return; }
        const message = composer.buildMessage();
        const result = client.judgeDraft(message);
        const gate = composer.evaluateGate();
        const ok = typeof client.canSend === 'function' ? client.canSend(message) : { ok: true };
        showDraft(parts, null);
        if (!gate.ok || !result || result.landed !== true) { end('changed', `Something changed: the draft no longer convinces ${name}. Nothing sent.`); return; }
        for (const st of STEPS) good[st] = parts[st];
        if (!ok.ok) { end('refused', `${ok.why || 'No mail can be sent from here.'} Nothing sent.`); return; }
        const m = readMarks(settings, person);
        if (mailStatusOf(run) !== 'open' || sentCount() !== sentAtStart) { end('already-sent', `A message to ${name} has already gone. Nothing more sent.`); return; }
        // Marked before the send: a reload straight after can never send it again
        writeMarks(settings, person, { ...m, _sent: Date.now() });
        let info = null;
        const hook = client.params.onSend;
        client.params.onSend = (...a) => { info = a[3] || null; if (typeof hook === 'function') return hook(...a); return undefined; };
        sending = true;
        try { composer.send(); } finally { sending = false; client.params.onSend = hook; }
        if (!info || info.lockedOut || sentCount() === sentAtStart) {
            if (sentCount() === sentAtStart) writeMarks(settings, person, { ...readMarks(settings, person), _sent: false });
            end('not-sent', `Not sent: ${gate.line || 'the mail program refused it.'}`.replace(/\.?$/, '.'));
            return;
        }
        sent = true;
        state.sent = true;
        settleDrafts();
        // After a send too, the line says where the player's own draft is. If they send anything themselves
        // while Mythos waits for the reply, it says nothing of the draft: that may be the one they sent.
        const afterSend = client.params.onSend;
        let sentInWait = false;
        const watchSend = (...a) => { sentInWait = true; return typeof afterSend === 'function' ? afterSend(...a) : undefined; };
        client.params.onSend = watchSend;
        const withOwn = (text) => {
            if (client.params?.onSend === watchSend) client.params.onSend = afterSend;
            return `${text}${hadOwn && !ownSent() && !sentInWait ? ` ${backLine}` : ''}`;
        };
        const waits = !!target.character || client.checklistTiming?.() === 'withReply';
        if (waits && typeof info.record?.id === 'string') {
            show(`Sent. Waiting for ${possessive(name)} reply.`);
            // The send is over: the wait ends when the reply lands, the mail window closes, the limit passes or
            // the player skips this wait itself (a Skip pressed before the send only sped the tries up)
            replyWait = true;
            let landed = false;
            const reply = Promise.resolve(client._whenReplyDelivered(info.record.id)).then(() => { landed = true; });
            const gone = () => client._gone === true || fw.currentMinigame !== client;
            const until = Date.now() + PEOPLE_PACE.replyWaitMs;
            while (!landed && !gone() && !stopped && !skipWait && Date.now() < until) {
                await Promise.race([reply, new Promise((r) => setTimeout(r, PEOPLE_PACE.sliceMs))]);
            }
            replyWait = false;
            if (!landed) { end('sent', withOwn(`Sent. ${possessive(name)} reply will be in the inbox.`)); return; }
        }
        if (target.character) {
            const want = isObj(target.outcome?.setGlobal) ? target.outcome.setGlobal : {};
            const g = globalsNow();
            const keys = Object.keys(want);
            if (!keys.length || !keys.every((k) => g[k] === want[k])) { end('sent', withOwn(`Sent. ${possessive(name)} reply is in the inbox.`)); return; }
        }
        end('sent', withOwn(learning(parts, result)));
    }

    function learning(parts, r) {
        const passed = (id) => arr(r.factors).some((f) => f && f.id === id && f.pass && f.mode === 'required');
        const bits = [];
        if (r.open?.via === 'sender') bits.push(`came from someone ${name} knows`);
        else if (r.open?.via === 'subject') bits.push(`had a subject ${name} would open`);
        if (passed('addressedTo')) bits.push(`used ${possessive(name)} name`);
        const named = arr(parts.pretext?.aboutLabels);
        if (named.length) bits.push(`named ${andList(named)}`);
        else if (passed('pretextRelevant')) bits.push(`gave ${name} a reason that fits`);
        if (parts.ask?.attachment && passed('attachmentPlausible')) bits.push('carried a file that fits the story');
        const about = STEPS.some((s) => parts[s]?.about);
        const why = bits.length ? `It worked because it ${andList(bits)}.` : `It worked: the draft fitted ${name}.`;
        return `Sent. ${why}${about ? ` ${detailsFrom(parts)}` : ''}`;
    }

    // Where the details about them came from, as far as that can be named
    function detailsFrom(parts) {
        const values = STEPS.flatMap((s) => Object.values(isObj(parts[s]?.slots) ? parts[s].slots : {}));
        const sources = [...new Set(values)].filter(aboutValue).map((v) => sourceForValue(v)?.text || null);
        const known = [...new Set(sources.filter(Boolean))];
        if (!known.length) return `The details came from what was found out about ${P.them}.`;
        const rest = sources.includes(null) ? " Mythos can't say where you learnt the rest." : '';
        return `The details came from ${andList(known)}.${rest}`;
    }
}
