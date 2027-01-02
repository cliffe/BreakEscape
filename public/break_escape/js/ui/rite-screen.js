// The rite screen (personal quests S6c, plan 1.6): what the player sees when the evening ends and the way below opens.
//
// It shows the tide and its tier, why it stands where it does (the player's own acts, from the server's doom record),
// and the names of members the player unmasked and who are at the rite. One fixed sentence says any cultist not caught
// will be below (true in every state it shows: a cultist not beaten is either at the altar or standing at the rite). It never shows a count of unrevealed cultists, a role or a clue id: nothing here is read from the case's
// answer, and the sentence is the same in every deal.
//
// X closes it when the way below opened by the player's own choice (seal, last bell, a wrong KO). When the tide stands
// or every cultist is unmasked there is no X: the only ways on are Go below or Restart. Pixel UI rule: the square
// 9-slice skin, pixel fonts, no radius. Every string goes in with textContent.

import { registerModal } from './modal-stack.js';
import { tierFor, belowNowView, deductionStrings } from '../systems/deduction-strings.js';
import { readout } from '../systems/doom-model.js';

export const RITE_STRINGS = Object.freeze({
    title: 'THE RITE',
    tide: 'Tide <level> of <max>',
    tideFeet: 'Tide <reading>',
    why: 'Why the tide is here',
    drift: 'The tide came in while you worked.',
    noCauses: 'Nothing you did pushed it.',
    start: 'It started here.',
    below: 'Below: <tier>.', // used when the case's tier gives no `below` sentence of its own
    lostBelow: 'You are too late to stop the rite.', // the server says the night is already lost (`fed`)
    lostBecause: 'Too late because: <parts>',
    lostWrongOne: 'you knocked out 1 innocent person', // the parts, from the server's `lostBy`
    lostWrongMany: 'you knocked out <n> innocent people',
    lostHelpedOne: 'you helped 1 cultist',
    lostHelpedMany: 'you helped <n> cultists',
    lostNext: 'Go below to see how it ends, or start the evening again.',
    lastWrongOne: 'You have made 1 wrong accusation.',
    lastWrong: 'You have made <n> wrong accusations.',
    lastMistakeOne: 'You have made 1 mistake.', // when a cultist helped is part of the count
    lastMistakes: 'You have made <n> mistakes.',
    lastNext: 'One more mistake, here or below, <ends>.',
    lastOnly: 'One mistake, here or below, <ends>.', // nothing made yet: the limit is one
    lastNextNoBack: 'One more mistake <ends>.', // no X: there is no "here" to go back to
    lastOnlyNoBack: 'One mistake <ends>.',
    littleUp: 'a little higher:',
    littleDown: 'a little lower:',
    atRite: '<name> is at the rite.',
    unmasked: 'Any cultist you haven\'t caught will be down there.',
    others: 'Anyone else you\'ve missed will be there too.', // after the names, while not everyone is unmasked
    allUnmasked: 'That is everyone. The way below is open.',
    go: 'GO BELOW',
    restart: 'RESTART THE EVENING',
    restartAsk: 'Start the evening again? Everything you found tonight is lost, and the suspects change.',
    restartYes: 'Start again',
    later: 'You can close this and carry on later from your handler\'s messages.',
    notYet: 'Not yet.',
    more: '\u25bc more below',
    offline: 'No signal. Try again.',
    restartFailed: 'Could not start again. Try again.',
    unreadable: 'The tide cannot be read right now.',
    going: 'Going below...',
    close: 'Close'
});

/**
 * E1: a mission's own words for the screen (`doom.riteStrings`), each key at most this long (the schema's and the
 * validator's twins). `below` is the uncaught-cultists line (RITE_STRINGS.unmasked); `tide` may use <readout>, the bar's
 * own display (a band name, feet, a percentage), as well as <level> and <max> (<reading> is <readout>). Anything else, a non-string, an empty or an
 * over-long value is ignored and today's words stay.
 */
export const RITE_OWN_MAX = Object.freeze({ title: 40, tide: 60, why: 60, noCauses: 160, go: 24, below: 200, start: 80, early: 120 });
export function riteOwnStrings(raw) {
    const out = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    for (const [k, max] of Object.entries(RITE_OWN_MAX)) {
        const v = Object.prototype.hasOwnProperty.call(raw, k) ? raw[k] : undefined;
        // counted in characters (code points), as the validator and the schema count
        if (typeof v === 'string' && v.trim() && Array.from(v.trim()).length <= max) out[k] = v.trim();
    }
    return out;
}

/** Triggers where the player chose to go below (an X leaves the screen); the tide standing and all unmasked have no X. */
const X_TRIGGERS = new Set(['seal', 'last_bell', 'wrong_ko']);
export const triggerHasX = (trigger) => X_TRIGGERS.has(trigger);

const fill = (text, vars) => String(text).replace(/<(\w+)>/g, (m, k) => (k in vars ? String(vars[k]) : m));

/**
 * The warning that the next mistake is the last, from the server's `lastMistake` counts ({ wrong, helped }); '' without
 * it. `ends` is the mission's deduction string lastMistakeEnds.
 */
function lastMistakeSentence(counts, ends, back) {
    if (!counts || typeof counts !== 'object') return '';
    const wrong = Math.max(0, counts.wrong | 0);
    const helped = Math.max(0, counts.helped | 0);
    const n = wrong + helped;
    const vars = { n, ends: ends || deductionStrings().lastMistakeEnds };
    if (!n) return fill(back ? RITE_STRINGS.lastOnly : RITE_STRINGS.lastOnlyNoBack, vars);
    const made = helped ? (n === 1 ? RITE_STRINGS.lastMistakeOne : RITE_STRINGS.lastMistakes)
        : (n === 1 ? RITE_STRINGS.lastWrongOne : RITE_STRINGS.lastWrong);
    return `${fill(made, vars)} ${fill(back ? RITE_STRINGS.lastNext : RITE_STRINGS.lastNextNoBack, vars)}`;
}

/** "Too late because: ..." from the server's `lostBy` counts ({ wrong, helped }); '' when it counts nothing. */
function lostBecauseLine(counts) {
    const parts = [['wrong', RITE_STRINGS.lostWrongOne, RITE_STRINGS.lostWrongMany], ['helped', RITE_STRINGS.lostHelpedOne, RITE_STRINGS.lostHelpedMany]]
        .map(([key, one, many]) => { const n = Math.max(0, counts[key] | 0); return n ? fill(n === 1 ? one : many, { n }) : ''; })
        .filter(Boolean);
    return parts.length ? fill(RITE_STRINGS.lostBecause, { parts: parts.join(', ') }) : '';
}

/**
 * The screen's content, pure. `data` is the server's answer ({ level, max, drift, start?, causes: [{ amount, reason, count }] });
 * `display` is the gauge's own readout config: a feet gauge shows the tide in feet here too.
 * `atRite` is the names of members the player unmasked and handed to; `wronged` and `helped` the player's own settled acts.
 * `allJudged` (everyoneJudged) leaves out the last-mistake warning: with every suspect settled no more mistakes can be made.
 * `strings` is the mission's `doom.riteStrings` (riteOwnStrings); without it the view is exactly today's.
 */
export function riteView({ trigger, data, tiers, display, atRite = [], wronged = 0, helped = 0, lost = 0, unavailable = false, everyone = false, allJudged = false, goNote = '', strings, ends } = {}) {
    const own = riteOwnStrings(strings);
    // own.below replaces the uncaught-cultists line (unmasked), not RITE_STRINGS.below (the tier's "Below: <tier>.")
    const R = { ...RITE_STRINGS, ...(own.title ? { title: own.title } : {}), ...(own.below ? { unmasked: own.below } : {}), ...(own.start ? { start: own.start } : {}) };
    const d = data && typeof data === 'object' ? data : {};
    const level = Number.isFinite(d.level) ? d.level : null;
    const max = Number.isFinite(d.max) && d.max > 0 ? d.max : 100;
    const tierInfo = level === null ? null : tierFor(level, tiers);
    const below = level === null ? null : belowNowView({ level, tiers, wronged, helped, lost });
    const fed = d.fed === true;
    // One unit on the card: a feet gauge turns every amount into feet, through the gauge's own readout
    const feet = display?.format === 'unit' && display.unit === 'ft';
    // The signed amount; one that rounds to no feet reads "a little higher:" or "a little lower:"
    const sizeText = (amount) => {
        const sign = amount < 0 ? '-' : '+';
        if (!feet) return `${sign}${Math.abs(amount)}`;
        const reading = readout(display, Math.abs(amount), max);
        return parseFloat(reading) === 0 ? (amount < 0 ? R.littleDown : R.littleUp) : `${sign}${reading}`;
    };
    const causes = (Array.isArray(d.causes) ? d.causes : []).filter((c) => c && Number.isFinite(c.amount) && typeof c.reason === 'string' && c.reason).map((c) => {
        const n = c.count | 0;
        const size = sizeText(c.amount);
        // A repeated cause gives its total, then the count, so "+15 (3 times)" cannot read as +15 each
        const line = n > 1 ? `${size} (${n} times) ${c.reason}` : `${size} ${c.reason}`;
        return { amount: c.amount, reason: c.reason, count: c.count | 0, line };
    });
    // The server's own counts come first: they need no tiers and don't depend on the page's globals
    const because = fed && d.lostBy ? lostBecauseLine(d.lostBy) : !below ? '' : fed ? (below.fedParts.length ? fill(R.lostBecause, { parts: below.fedParts.join(', ') }) : '') : below.because;
    return {
        trigger,
        hasX: triggerHasX(trigger),
        title: R.title,
        level,
        max,
        fillPercent: level === null ? 0 : Math.max(0, Math.min(100, Math.round((level / max) * 100))),
        tideLine: level === null ? ''
            : own.tide ? fill(own.tide, { level, max, readout: readout(display, level, max), reading: readout(display, level, max) })
                : feet ? fill(R.tideFeet, { reading: readout(display, level, max) })
                    : fill(R.tide, { level, max }),
        tierLabel: tierInfo ? tierInfo.label.toUpperCase() : '',
        belowLine: fed ? R.lostBelow : below ? (tierInfo.below || fill(R.below, { tier: below.tier })) : '',
        because,
        // "Nothing you did ..." is about the meter, and reads as a contradiction above "Too late because: you ..."
        ...(fed && because ? { hideNoCauses: true } : {}),
        causes,
        unavailable: unavailable === true,
        // Why the night ended before the player chose to: the `rite` mark's own trigger, which a reload gives again
        earlyLine: trigger === 'tide' && own.early ? own.early : '',
        // What the meter held before anything happened. The lines are not clamped: a bar at either end can show less than their sum
        startLine: Number.isFinite(d.start) && d.start > 0 ? `${sizeText(d.start)} ${R.start}` : '',
        driftLine: Number.isFinite(d.drift) && d.drift > 0 ? `${sizeText(d.drift)} ${R.drift}` : '',
        atRite: (Array.isArray(atRite) ? atRite : []).filter((n) => typeof n === 'string' && n).map((n) => fill(R.atRite, { name: n })),
        sentence: fed ? R.lostNext : trigger === 'all_revealed' ? R.allUnmasked
            : !everyone && (Array.isArray(atRite) ? atRite : []).some((n) => typeof n === 'string' && n) ? R.others : R.unmasked,
        goNote: typeof goNote === 'string' ? goNote.trim() : '',
        // lastMistakeNoBack: what the line becomes if a tide takes the X away while the screen is up
        ...(!fed && !allJudged && d.lastMistake ? { lastMistakeLine: lastMistakeSentence(d.lastMistake, ends, triggerHasX(trigger)), lastMistakeNoBack: lastMistakeSentence(d.lastMistake, ends, false) } : {}),
        // The screen's own headings and button, only when the mission gives any (openRiteScreen falls back to RITE_STRINGS)
        ...(own.why || own.noCauses || own.go || own.early ? { words: { ...(own.early ? { early: own.early } : {}), ...(own.why ? { why: own.why } : {}), ...(own.noCauses ? { noCauses: own.noCauses } : {}), ...(own.go ? { go: own.go } : {}) } } : {})
    };
}

/**
 * Pause the game under the screen the way the game menu and the preferences panel do (the HUD's scene, and the
 * keyboard), unless something else already paused it. Scenario timers count wall-clock time, so the time spent here
 * is added back to their start times on resume: the last bell does not tick while the rite is up.
 * Returns the function that resumes it.
 */
export function pauseGameUnderRite(win = typeof window !== 'undefined' ? window : null) {
    const scene = win?.playerHUD?.scene;
    const ours = !!(scene?.scene && typeof scene.scene.isPaused === 'function' && !scene.scene.isPaused());
    // An open game menu owns the keyboard pause and the scene pause: the rite pauses and resumes only what it paused itself
    const keysOurs = win?.gameMenuOpen !== true;
    const from = Date.now();
    try { if (keysOurs) win?.pauseKeyboardInput?.(); } catch (e) { /* the pause is best effort */ }
    if (ours) { try { scene.scene.pause(); } catch (e) { /* best effort */ } }
    let done = false;
    return () => {
        if (done) return;
        done = true;
        try { if (keysOurs) win?.resumeKeyboardInput?.(); } catch (e) { /* best effort */ }
        if (ours) {
            try { if (scene.scene.isPaused()) scene.scene.resume(); } catch (e) { /* best effort */ }
            try { win?.scenarioTimerDispatcher?.shiftTimers?.(Date.now() - from); } catch (e) { /* best effort */ }
        }
    };
}

/**
 * Open the screen. opts: { doc, view (riteView), onGoBelow() -> { ok }, onRestart(), confirm (gameConfirm), onClose }.
 * Returns { el, close, isOpen, hasX, dropX }.
 */
// A press this soon after the screen opens is a click or key meant for whatever was under it: Go below cannot be undone
export const RITE_ARM_MS = 600;

export function openRiteScreen({ doc = document, view, onGoBelow, onRestart, confirm, onClose, win, armMs = RITE_ARM_MS } = {}) {
    // The mission's own heading, empty line and button (view.words, from riteView), over today's words
    const W = view.words && typeof view.words === 'object' ? view.words : {};
    const R = { ...RITE_STRINGS, ...riteOwnStrings({ why: W.why, noCauses: W.noCauses, go: W.go }) };
    const flagWin = win || (typeof window !== 'undefined' ? window : null);
    const el = (tag, cls, text) => {
        const n = doc.createElement(tag);
        if (cls) n.className = cls;
        if (text !== undefined && text !== null) n.textContent = text;
        return n;
    };
    const overlay = el('div', 'rite-overlay');
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('data-blocks-ring', '');   // a call waits for the rite (phone-ringer-dom.js isPaused)
    overlay.setAttribute('aria-label', view.title || R.title);
    overlay.dataset.trigger = String(view.trigger || '');
    const card = el('div', 'rite-card');
    card.tabIndex = -1;
    const openedAt = Date.now();
    // An early press is ignored and hands the focus back to the card, so a later Enter cannot finish it
    const tooSoon = () => {
        if (Date.now() - openedAt >= armMs) return false;
        try { card.focus(); } catch (e) { /* not focusable in a test DOM */ }
        return true;
    };
    overlay.appendChild(card);

    let open = true;
    let unregister = () => {};
    let resumeGame = () => {};
    let updateMore = () => {};
    const close = () => {
        if (!open) return;
        open = false;
        doc.defaultView?.removeEventListener?.('resize', updateMore);
        if (flagWin) flagWin.riteScreenOpen = false; // read by the reveal chats' wait and the game menu
        unregister();
        resumeGame();
        overlay.remove();
        if (typeof onClose === 'function') { try { onClose(); } catch (e) { /* never block the close */ } }
    };

    let xButton = null;
    if (view.hasX) {
        const x = el('button', 'rite-close', '×');
        xButton = x;
        x.type = 'button';
        x.setAttribute('aria-label', R.close);
        x.addEventListener('click', close);
        card.appendChild(x);
    }
    const title = el('h2', 'rite-title', view.title);
    card.appendChild(title);
    let earlyShown = false;
    const showEarly = (line) => {
        if (!line || earlyShown) return;
        earlyShown = true;
        title.after(el('div', 'rite-line rite-early', line));
    };
    showEarly(view.earlyLine);

    if (view.level !== null) {
        const bar = el('div', 'rite-bar');
        bar.setAttribute('role', 'img');
        bar.setAttribute('aria-label', view.tideLine);
        const fillEl = el('div', 'rite-bar-fill');
        fillEl.style.width = `${view.fillPercent}%`;
        bar.appendChild(fillEl);
        card.appendChild(bar);
        const row = el('div', 'rite-tide-row');
        row.appendChild(el('span', 'rite-tide', view.tideLine));
        // The tier is named once, on the Below line, not here as well
        card.appendChild(row);
    }

    const why = el('div', 'rite-why');
    why.appendChild(el('div', 'rite-heading', R.why));
    if (view.startLine) why.appendChild(el('div', 'rite-line rite-start', view.startLine));
    if (view.unavailable) {
        why.appendChild(el('div', 'rite-line rite-unreadable', R.unreadable));
    } else if (view.causes.length) {
        const list = el('ul', 'rite-causes');
        for (const c of view.causes) {
            const li = el('li', 'rite-cause', c.line);
            list.appendChild(li);
        }
        why.appendChild(list);
    } else if (!view.hideNoCauses) {
        why.appendChild(el('div', 'rite-line', R.noCauses));
    }
    if (view.driftLine) why.appendChild(el('div', 'rite-line rite-drift', view.driftLine));
    // A mission with no doom meter has no level to explain, so the block would only say nothing pushed it
    const noMeter = view.level === null && !view.unavailable && !view.causes.length && !view.driftLine && !view.startLine;
    if (!noMeter && why.children.length > 1) card.appendChild(why); // never a heading with nothing under it

    if (view.belowLine) {
        const below = el('div', 'rite-below');
        below.appendChild(el('div', 'rite-line rite-below-line', view.belowLine));
        if (view.because) below.appendChild(el('div', 'rite-line rite-because', view.because));
        card.appendChild(below);
    }

    const here = el('div', 'rite-here');
    for (const line of view.atRite) here.appendChild(el('div', 'rite-line rite-member', line));
    here.appendChild(el('div', 'rite-line rite-sentence', view.sentence));
    card.appendChild(here);

    const note = el('div', 'rite-note');
    note.setAttribute('aria-live', 'polite');
    // Where there is an X: how to come back, in the line that later says how Go below went
    const later = () => { note.textContent = view.hasX ? R.later : ''; note.classList.toggle('rite-later', view.hasX); };
    const say = (text) => { note.textContent = text; note.classList.remove('rite-later'); };
    later();

    // GO BELOW is the full-width main button. RESTART sits apart in its own row under a rule, smaller and grey, so a
    // mis-tap aimed at GO BELOW cannot land on it (testers found the two side by side too easy to confuse); it still asks first.
    const buttons = el('div', 'rite-buttons');
    const go = el('button', 'rite-btn rite-go', R.go);
    go.type = 'button';
    if (view.goNote) go.appendChild(el('span', 'rite-go-note', view.goNote));
    const more = el('div', 'rite-more', R.more);   // lines still under the pinned button (the phone chat's "more choices")
    more.setAttribute('aria-hidden', 'true');
    more.hidden = true;
    buttons.append(more, note, go);   // the note is pinned with the button, so "Going below..." is seen too
    // Pinned too: a phone must not have to scroll to learn that the next mistake is the last
    const lastMistake = view.lastMistakeLine ? el('div', 'rite-line rite-last-mistake', view.lastMistakeLine) : null;
    if (lastMistake) note.before(lastMistake);
    card.appendChild(buttons);
    const restartRow = el('div', 'rite-restart-row');
    const restart = el('button', 'rite-btn rite-restart', R.restart);
    restart.type = 'button';
    restartRow.appendChild(restart);
    card.appendChild(restartRow);

    let busy = false;
    const setBusy = (b) => { busy = b; go.disabled = b; restart.disabled = b; };
    go.addEventListener('click', async () => {
        if (busy || !open || tooSoon()) return;
        setBusy(true);
        say(R.going);
        let res = null;
        try { res = typeof onGoBelow === 'function' ? await onGoBelow() : null; } catch (e) { res = null; }
        if (res && res.ok === true) { close(); return; }
        // Refused: the X is still there, so the way back is said again after the reason
        say((res && res.error === 'request' ? R.offline : R.notYet) + (view.hasX ? ` ${R.later}` : ''));
        setBusy(false);
    });
    restart.addEventListener('click', async () => {
        if (busy || !open || tooSoon()) return;
        setBusy(true);
        later();
        let yes = false;
        try { yes = typeof confirm === 'function' ? await confirm(R.restartAsk, R.restartYes, '', { closeX: true }) : false; } catch (e) { yes = false; }
        if (yes && typeof onRestart === 'function') {
            try { await onRestart(); } catch (e) { say(R.restartFailed); }
        }
        if (open) setBusy(false);
    });

    const docWin = doc.defaultView;   // `view` is the card's content
    updateMore = () => {
        if (!open) return;
        // Lines under the pinned GO BELOW, or RESTART still under the card's foot (844x390 showed half of it, no cue)
        const linesUnder = here.getBoundingClientRect().bottom - buttons.getBoundingClientRect().top > 2;
        const box = card.getBoundingClientRect();
        const footBorder = (card.offsetHeight || 0) - (card.clientTop || 0) - (card.clientHeight || 0);
        const restartUnder = restartRow.getBoundingClientRect().bottom - (box.bottom - footBorder) > 2;
        more.hidden = !(linesUnder || restartUnder);
    };
    card.addEventListener('scroll', updateMore);
    docWin?.addEventListener?.('resize', updateMore);

    doc.body.appendChild(overlay);
    updateMore();
    docWin?.requestAnimationFrame?.(updateMore);
    doc.fonts?.ready?.then(updateMore);   // the pixel font changes the line heights
    if (flagWin) flagWin.riteScreenOpen = true;
    resumeGame = pauseGameUnderRite(win);
    // Esc closes only where an X does; otherwise it is swallowed so it never reaches the game underneath.
    unregister = registerModal(() => { if (view.hasX) close(); });
    // Focus the card, not GO BELOW: an Enter or Space meant for the dialogue must not commit the descent
    try { card.focus(); } catch (e) { /* not focusable in a test DOM */ }
    // A no-X trigger (the tide) arriving while this screen is up takes the X and the Esc close away; the screen stays open
    const dropX = () => {
        if (!open || !view.hasX) return false;
        view.hasX = false;
        if (xButton) { try { xButton.remove(); } catch (e) { /* best effort */ } xButton = null; }
        overlay.dataset.trigger = 'tide';
        if (lastMistake && view.lastMistakeNoBack) lastMistake.textContent = view.lastMistakeNoBack;
        showEarly(view.words?.early); // the tide forced it after all
        if (note.classList.contains('rite-later')) later();
        updateMore();
        return true;
    };
    return { el: overlay, close, isOpen: () => open, hasX: () => open && view.hasX === true, dropX };
}
