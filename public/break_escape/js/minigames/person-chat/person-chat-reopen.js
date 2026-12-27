/**
 * Person-chat reopen context.
 *
 * A person-chat conversation that is closed at a choice point (a hub) and
 * reopened in the same session resumes the saved story. Continuing from a
 * choice point prints nothing, so without help the dialogue box opens blank
 * with only the choice buttons. This module remembers the last line the NPC
 * said in each conversation, so the reopen can show it again as context.
 *
 * The memory is per page load. A copy of the line, with the choices it sat
 * above, is also kept in localStorage (storeRestLine / readRestLine), because a
 * reload empties the memory and the server's settled snapshot (MI2 npcstate)
 * often rests on a tag-only step with no text. With nothing stored, the line
 * that snapshot rested on stands in (seededContextLine). Either way the line is
 * only re-displayed: no tags run, no TTS plays, and nothing is added to any
 * history.
 */

/**
 * The scenario's `goodbyeSaidOnce` setting: a goodbye is not shown again when its chat is reopened.
 * Off (left out): the last line said stands above the choices on a reopen, goodbye or not.
 */
export const goodbyeSaidOnce = () => globalThis.window?.gameScenario?.goodbyeSaidOnce === true;

const lastNpcLines = new Map();
// Conversations whose remembered line came after the player's last choice: a tags-only exit read now was its goodbye
const saidSinceChoice = new Set();
// Conversations closed on a goodbye that had words: no line at all after a reload
const goodbyesWithWords = new Set();
export const saidGoodbyeWithWords = npcId => goodbyesWithWords.has(npcId);

/** Mark the remembered line as a goodbye, unless the player has chosen something since it was said. */
function markGoodbye(npcId) {
    if (!goodbyeSaidOnce()) return;
    const line = lastNpcLines.get(npcId);
    if (!line || !saidSinceChoice.has(npcId)) return;
    lastNpcLines.set(npcId, { ...line, exit: true });
    goodbyesWithWords.add(npcId);
}

/**
 * Remember the last line the NPC (or another non-player character) said in
 * this NPC's conversation. Player, system and narrator lines are ignored.
 * @param {string} npcId - The conversation's NPC id
 * @param {Object} line - { text, speaker, isNarrator, narratorCharacter, exit }; exit: its step carried
 *     #exit_conversation, so a reopen must not show it again
 */
export function rememberNpcLine(npcId, line, { recap = false } = {}) {
    if (!npcId || !line) return;
    const text = typeof line.text === 'string' ? line.text.trim() : '';
    if (!text) return;
    if (!line.speaker || line.speaker === 'player' || line.speaker === 'system') return;
    if (line.isNarrator) return;
    const exit = line.exit === true && goodbyeSaidOnce();
    lastNpcLines.set(npcId, { text, speaker: line.speaker, ...(exit ? { exit: true } : {}) });
    // A recap is a line from an earlier visit: a wordless exit after it did not say it
    if (recap) saidSinceChoice.delete(npcId);
    else saidSinceChoice.add(npcId);
    if (exit) goodbyesWithWords.add(npcId);
    else goodbyesWithWords.delete(npcId);
}

/**
 * @param {string} npcId
 * @returns {{text: string, speaker: string}|null}
 */
export function getRememberedNpcLine(npcId) {
    return lastNpcLines.get(npcId) || null;
}

export function forgetNpcLine(npcId) {
    if (npcId === undefined) { lastNpcLines.clear(); goodbyesWithWords.clear(); }
    else { lastNpcLines.delete(npcId); goodbyesWithWords.delete(npcId); }
}

const restLineKey = (gameId, npcId) => `be:restline:${gameId}:${npcId}`;
const choiceTexts = choices => (Array.isArray(choices) ? choices : [])
    .map(c => normSpace(typeof c === 'string' ? c : c?.text)).filter(Boolean);
const trimmedString = v => (typeof v === 'string' ? v.trim() : '');

/**
 * Keep the line above a choice rest across a reload. One entry per game and NPC. A rest
 * with no line clears the entry: a restart keeps the game id, so an old one could be stale.
 * A private window or a full store must never break a chat, so failures are ignored.
 * @param {Object} opts - { gameId, npcId, line: { text, speaker }, choices, storage }
 */
export function storeRestLine({ gameId, npcId, line, choices, storage }) {
    const text = trimmedString(line?.text);
    const speaker = trimmedString(line?.speaker);
    const texts = choiceTexts(choices);
    if (!gameId || !npcId || !texts.length) return;
    try {
        const store = storage || window.localStorage;
        const key = restLineKey(gameId, npcId);
        if (text && speaker) store.setItem(key, JSON.stringify({ text, speaker, choices: texts }));
        else store.removeItem(key);
    } catch (e) { /* storage unavailable or full */ }
}

/**
 * The stored line, if it still belongs above these choices: at least half of them
 * were among the ones it sat above. The player can edit localStorage, so anything
 * malformed is null.
 * @param {Object} opts - { gameId, npcId, choices, storage }
 * @returns {{text: string, speaker: string}|null}
 */
export function readRestLine({ gameId, npcId, choices, storage }) {
    const shown = choiceTexts(choices);
    if (!gameId || !npcId || !shown.length) return null;
    try {
        const value = JSON.parse((storage || window.localStorage).getItem(restLineKey(gameId, npcId)));
        const text = trimmedString(value?.text);
        const speaker = trimmedString(value?.speaker);
        if (!text || !speaker || speaker === 'player' || speaker === 'system') return null;
        if (speaker in Object.prototype) return null; // it is looked up in a plain object
        if (!Array.isArray(value.choices) || !value.choices.every(c => typeof c === 'string')) return null;
        const stored = new Set(value.choices.map(normSpace));
        if (shown.filter(c => stored.has(c)).length * 2 < shown.length) return null;
        return { text, speaker };
    } catch (e) {
        return null;
    }
}

/**
 * Reopen echo. Closing a chat at a choice point and reopening it re-enters the knot
 * that owns the choices (so conditions re-read the current globals), and a knot that
 * prints lines before its choices prints them all again: the player saw and heard
 * them a moment ago, and hears the same lines twice.
 *
 * Every line displayed is remembered per NPC, per page load, in order (newest MAX_SHOWN), with
 * the game tags that came with it. A reopen is an echo only when running the knot
 * forward in silence yields exactly the most recent lines shown, in order, with the same
 * tags, and nothing else (no extra tag-only step, no exit). The caller then shows the
 * choices with the usual one-line recap instead (display only, no TTS, no tags). Anything
 * else (a changed return greeting, a cycling greeting that moved on, a line a changed
 * global now prints, a tag that differs) is real content and plays as normal.
 * A chat that closed on an exit_conversation reply never echoes: the next visit greets.
 */
// A knot that repeats an early line on every entry only counts as an echo while that line is still in the
// log: a long chat that pushed it out fell back to a display-only recap (R1 N2). 200 short strings per NPC
// per page load are well above what a normal chat shows; the longest shipped chat was not measured, so treat
// 200 as a generous margin, not a proven bound. Lowering it again brings the N2 cosmetic cost back.
const MAX_SHOWN = 200;
const MAX_STEPS = 60;
const shownLines = new Map(); // npcId -> { list: [{ t, g }], exit: boolean }
const normLine = l => String(l).replace(/\s+/g, ' ').trim();
export const isExitTag = t => /^(exit|end)_conversation\b/i.test(String(t).trim());
// speaker: / delivery: only change how a line is presented, not what it does; kind: only picks a
// choice's icon (helpers/choice-kinds.js)
const PRESENTATION_RE = /^(speaker|player|npc|delivery|portrait|kind)\b/i;

/** True for a tag that only changes how a line or choice is shown (speaker, delivery, portrait, kind). The one presentation-tag test. */
export const isPresentationTag = t => PRESENTATION_RE.test(String(t).trim());
/** True when any tag would change game state (give_item, complete_task, set_global, exit...). */
export const hasStateTag = tags => (tags || []).some(t => String(t).trim() && !isPresentationTag(t));
const tagKey = tags => (tags || []).map(t => String(t).trim()).filter(t => t && !isPresentationTag(t)).join('|');
// A player's choice sits in the log as an entry no ink line can equal (NUL cannot survive
// normLine's text), so a tail match can never span a choice.
const CHOICE_MARK = { t: '\u0000player-chose', g: '' };
const entriesOf = (text, tags) => {
    const g = tagKey(tags);
    return String(text || '').split('\n').map(normLine).filter(Boolean).map(t => ({ t, g }));
};

/**
 * Remember the lines of a displayed step and its tags. A step carrying an
 * exit_conversation / end_conversation tag marks the chat as closed by exit; any later
 * step clears the mark.
 */
export function rememberShownText(npcId, text, tags) {
    if (!npcId) return;
    const rec = shownLines.get(npcId) || { list: [], exit: false };
    const added = typeof text === 'string' ? entriesOf(text, tags) : [];
    if ((tags || []).some(isExitTag)) rec.exit = true;
    else if (added.length) rec.exit = false;
    for (const e of added) rec.list.push(e);
    rec.list = rec.list.slice(-MAX_SHOWN);
    shownLines.set(npcId, rec);
}

/** The player picked a choice: later lines are new, so an echo can never reach back past this. */
export function rememberPlayerChoice(npcId) {
    if (!npcId) return;
    saidSinceChoice.delete(npcId);
    goodbyesWithWords.delete(npcId);
    const rec = shownLines.get(npcId);
    if (!rec || !rec.list.length) return;
    rec.list.push(CHOICE_MARK);
    rec.list = rec.list.slice(-MAX_SHOWN);
}

/**
 * The chat closed on an exit_conversation that was not recorded with a line (tags-only step).
 * @param {string} npcId
 * @param {boolean} [withWords] - a restored save says its goodbye had words; kept for the next save
 */
export function markClosedByExit(npcId, withWords = false) {
    if (!npcId) return;
    markGoodbye(npcId);
    if (withWords && goodbyeSaidOnce()) goodbyesWithWords.add(npcId);
    const rec = shownLines.get(npcId) || { list: [], exit: false };
    rec.exit = true;
    shownLines.set(npcId, rec);
}

export function forgetShownText(npcId) {
    if (npcId === undefined) shownLines.clear();
    else shownLines.delete(npcId);
}

/**
 * True when `entries` (drained, in order) are exactly the most recent lines shown for
 * this NPC. Exported for tests.
 */
export function matchesShownTail(npcId, entries) {
    const rec = shownLines.get(npcId);
    if (!rec || rec.exit || !entries.length || entries.length > rec.list.length) return false;
    const tail = rec.list.slice(-entries.length);
    return entries.every((e, i) => e.t === tail[i].t && e.g === tail[i].g);
}

/**
 * Decide whether a reopened story only replays what was just shown, without touching
 * anything. The look-ahead is the same as the other ones (_flushTrailingTags,
 * restoredStoryHasOnlyTheEnd): global observer detached, effectful externals stubbed,
 * story put back after. Only when it is an echo is the knot run again for real, the
 * same number of steps, through `step` (the conversation's own continue, so its
 * bookkeeping runs and ink variables reach gameState once); the text and tags of that
 * replay are dropped, because the tags already ran when the lines were first shown.
 *
 * A true echo drops every tag of the replayed steps on purpose, presentation ones
 * (portrait, lighting) and counters included: they ran when the lines were first shown,
 * and a non-idempotent tag must not run again on each re-entry.
 *
 * Returns the choices result with text and tags blanked for an echo, else null with the
 * story exactly as it was. Not an echo: a new or reordered line, a tag that differs, an
 * action-tag step with no text, an exit/end tag, no choices, an error, more than 60 steps
 * (a longer knot replays in full), or a chat that closed on an exit.
 * @param {Object} opts
 * @param {string} opts.npcId
 * @param {Object} opts.engine - InkEngine-like, continue() -> { text, choices, tags, canContinue }
 * @param {Object} opts.story - inkjs Story (state.ToJson / state.LoadJson / variablesState)
 * @param {Function} [opts.step] - the real continue (default engine.continue)
 * @returns {Object|null}
 */
export function drainReopenEcho({ npcId, engine, story, step }) {
    const rec = shownLines.get(npcId);
    if (!engine || !story?.state || !rec || !rec.list.length || rec.exit) return null;
    let snapshot;
    try { snapshot = story.state.ToJson(); } catch (e) { return null; }

    const entries = [];
    const stepTexts = [];
    const stepKeys = [];
    let reachedChoices = false;
    const dryRun = () => {
        for (let i = 0; i < MAX_STEPS; i++) {
            const r = engine.continue();
            if (!r) return;
            const tags = r.tags || [];
            if (tags.some(isExitTag)) return;
            const hasText = !!(r.text && r.text.trim());
            if (hasText) entries.push(...entriesOf(r.text, tags));
            // Once there are more lines than the log holds it can no longer match
            else if (tagKey(tags)) return; // an action tag with no line: cannot prove it already ran
            stepTexts.push(hasText ? normLine(r.text) : '');
            stepKeys.push(tagKey(tags));
            if (entries.length > rec.list.length) return;
            if (r.choices && r.choices.length > 0) { reachedChoices = true; return; }
            if (!r.canContinue) return;
        }
    };
    const vs = story.variablesState;
    const hadOwn = vs ? Object.prototype.hasOwnProperty.call(vs, 'variableChangedEvent') : false;
    const observer = hadOwn ? vs.variableChangedEvent : undefined;
    try {
        if (vs) vs.variableChangedEvent = null;
        if (typeof engine.withEffectfulExternalsStubbed === 'function') engine.withEffectfulExternalsStubbed(dryRun);
        else dryRun();
    } catch (e) { reachedChoices = false; }
    finally {
        try { story.state.LoadJson(snapshot); } catch (e) { console.warn('⚠️ Could not restore story after echo check:', e.message); }
        if (vs) {
            if (hadOwn) vs.variableChangedEvent = observer;
            else delete vs.variableChangedEvent;
        }
    }
    if (!reachedChoices || !entries.length || !matchesShownTail(npcId, entries)) return null;

    const run = typeof step === 'function' ? step : () => engine.continue();
    let last = null;
    for (let i = 0; i < stepTexts.length; i++) {
        last = run();
        // Stubbed externals can return different values from the live ones. If the real
        // replay prints anything else (other text, other tags), hand that step back
        // unchanged as ordinary content. The story has moved, so never null.
        if (!last) return { text: '', choices: [], tags: [], canContinue: false, hasEnded: true };
        if (normLine(last.text || '') !== stepTexts[i] || tagKey(last.tags) !== stepKeys[i]) return last;
    }
    // The run must still end at choices, and carry no exit/end tag
    if (!(last.choices && last.choices.length > 0) || (last.tags || []).some(isExitTag)) return last;
    return { ...last, text: '', tags: [], hasEnded: false };
}

/**
 * Decide whether a reopened conversation needs a context line.
 * Returns the remembered line when the conversation was resumed from saved
 * state, the first continue() printed no text, and there are choices to show
 * (the blank-box case). Returns null otherwise: on a first visit, after a
 * reload, on an event-triggered start knot, or when the ink printed its own
 * re-entry line (so lines are never doubled).
 * @param {Object} opts
 * @param {boolean} opts.isReopen - true when saved state was restored this session
 * @param {Object} opts.result - the first continue() result
 * @param {Object|null} opts.remembered - getRememberedNpcLine(npcId)
 */
export function reopenContextLine({ isReopen, result, remembered }) {
    if (!isReopen || !remembered || !result) return null;
    if (result.text && result.text.trim()) return null;
    if (!result.choices || result.choices.length === 0) return null;
    return remembered;
}

const normSpace = v => String(v || '').replace(/\s+/g, ' ').trim();

/**
 * A test for "is this line the player's own words?". A choice written without square
 * brackets prints its text when taken, untagged, so it looks like an NPC line. In the
 * compiled story that text is the choice's start content, a container named "s". A line
 * is an echo if it equals a choice's literal start, or begins with it and a space. The
 * story is read only when the first line is tested, and one that cannot be read counts
 * every line as an echo: when unsure, show nothing.
 * @param {Function} getSource - returns the compiled story JSON (string or object)
 * @returns {function(string): boolean}
 */
export function choiceEchoMatcher(getSource) {
    let starts; // undefined: not read yet; null: the story could not be read
    return line => {
        if (starts === undefined) starts = choiceStarts(getSource);
        const text = normSpace(line);
        return starts === null || starts.some(s => text === s || text.startsWith(`${s} `));
    };
}

/** The plain text each choice's start content ("s") opens with, up to its first non-text item. */
function choiceStarts(getSource) {
    let story;
    try {
        const source = typeof getSource === 'function' ? getSource() : null;
        story = typeof source === 'string' ? JSON.parse(source.replace(/^\uFEFF/, '')) : source;
    } catch (e) { return null; }
    if (!story?.root) return null;
    const starts = new Set();
    const walk = node => {
        if (Array.isArray(node)) node.forEach(walk);
        else if (node && typeof node === 'object') {
            for (const [key, value] of Object.entries(node)) {
                if (key === 's' && Array.isArray(value)) {
                    let text = '';
                    for (const v of value) {
                        if (typeof v !== 'string' || !v.startsWith('^')) break;
                        text += v.slice(1);
                    }
                    if (normSpace(text)) starts.add(normSpace(text));
                }
                walk(value);
            }
        }
    };
    walk(story.root);
    return [...starts];
}

/**
 * The context line after a reload, when nothing is remembered: the last line the
 * server-seeded position rested on (story.state.currentText once restored). The player
 * has seen it, because a snapshot is settled only once its lines are on screen.
 * A line with no "Name:" prefix and no speaker tag is the main NPC's, as in
 * determineSpeaker. Skipped when it is blank, carries an exit tag (a goodbye, with `goodbyeSaidOnce`), a narrator or player line, the echo of a
 * choice about to be shown, or an untagged echo of any choice (isChoiceEcho).
 * @param {Object} opts
 * @param {Object|null} opts.seeded - { text, tags, parseLine(line), speakerFromTags(tags),
 *     isChoiceEcho(line) }
 * @param {Array} opts.choices - the choices about to be shown
 * @returns {{text: string, speaker: string}|null} for reopenContextLine's `remembered`
 */
export function seededContextLine({ seeded, choices }) {
    if (!seeded || typeof seeded.text !== 'string') return null;
    // A goodbye (the line carried #exit_conversation): a reopened chat must not say it again (A2 item 5)
    if (goodbyeSaidOnce() && (seeded.tags || []).some(isExitTag)) return null;
    const line = seeded.text.split('\n').map(l => l.trim()).filter(Boolean).pop();
    if (!line) return null;
    let text = line;
    let speaker = null;
    const parsed = typeof seeded.parseLine === 'function' ? seeded.parseLine(line) : null;
    if (parsed?.isNarrator || /^narrator\s*(\[[^\]]*\])?\s*:/i.test(line)) return null;
    if (parsed && parsed.speaker && typeof parsed.text === 'string') {
        speaker = parsed.speaker;
        text = parsed.text.trim();
    } else {
        const tags = seeded.tags || [];
        if (tags.some(t => /^\s*(speaker\s*:\s*)?narrator\b/i.test(String(t)))) return null;
        speaker = typeof seeded.speakerFromTags === 'function' ? seeded.speakerFromTags(tags) : null;
        const tagged = tags.some(t => /^\s*speaker\s*:/i.test(String(t)));
        if (!tagged && typeof seeded.isChoiceEcho === 'function' && seeded.isChoiceEcho(line)) return null;
    }
    if (!text || !speaker || speaker === 'player' || speaker === 'system') return null;
    if ((choices || []).some(c => normSpace(c?.text) === normSpace(text) || normSpace(c?.text) === normSpace(line))) return null;
    return { text, speaker };
}

/**
 * A reopen whose resumed story had only the divert to DONE/END left. The knot ended
 * `line / #exit_conversation / -> DONE` and the chat was closed (Esc, X, a reload)
 * before the tag was read, so the saved story still had canContinue true: the restore
 * took it for mid-conversation and the next continue() ran straight into the end,
 * giving no text, no choices and "(End of conversation)". That is a finished story,
 * and restartAfterEnd() should start it again like any other finished one.
 *
 * A `#end_conversation` tag is excluded: that is a deliberate close, already handled.
 * NPC config "restartOnRetalk": false opts out, for one-shot scenes.
 * The empty result's state tags are run by the caller before any restart (the tag line
 * never ran: the save came before it was read), whatever restartOnRetalk says; the
 * restarted knot then runs its own tags when it is played.
 * @param {Object} opts
 * @param {boolean} opts.isReopen - saved state was restored this session
 * @param {Object} opts.result - the first continue() result
 * @param {*} opts.restartOnRetalk - the NPC's restartOnRetalk setting
 * @returns {boolean}
 */
export function resumedStoryHadOnlyTheEnd({ isReopen, result, restartOnRetalk }) {
    if (restartOnRetalk === false) return false;
    return resumedStoryEndedEmpty({ isReopen, result });
}

/**
 * Whether a person-chat reopen should restart the NPC's story at its start knot
 * (restartAfterEnd) rather than continue the restored story.
 *
 * - A state seeded from the server on load (importNpcInkVariables) has variables and
 *   no position: the server never keeps one, so there is nothing to resume and the
 *   story must start, whatever restartOnRetalk says. Left alone it has no content and
 *   shows only "(End of conversation)" (m01 Derek after a reload, game 9857).
 * - Otherwise restartOnRetalk: false keeps a one-shot scene closed once it has ended
 *   in this session, and a real saved position resumes.
 * - Otherwise a variables-only restore (the story ended this session) or a restored
 *   story with nothing left to continue and no choices restarts.
 * @param {Object} opts
 * @param {boolean|string} opts.stateRestored - what restoreNPCState returned
 * @param {boolean} opts.seededFromSave - the restored state was seeded from the server
 * @param {*} opts.restartOnRetalk - the NPC's restartOnRetalk setting
 * @param {Object} opts.story - the restored inkjs Story
 * @returns {boolean}
 */
export function restoredStoryShouldRestart({ stateRestored, seededFromSave, restartOnRetalk, story }) {
    if (stateRestored === 'variables-only' && seededFromSave === true) return true;
    if (restartOnRetalk === false) return false;
    if (stateRestored === 'variables-only') return true;
    return !story?.canContinue && !(story?.currentChoices?.length > 0);
}

/**
 * The knot a reopen should enter instead of resuming a saved mid-conversation story, or null.
 *
 * An event mapping with a knot (a bark's targetKnot, setGlobal plus knot) sets the NPC's
 * currentKnot for its next talk. restartAfterEnd() already honours that for a story that
 * ran to its end, but a story saved part-way (closed with X at a choice, e.g. "See you
 * later.") was resumed at its old choices and the new knot never ran: ca06 Zainab, talked
 * to before the permit bark and closed with X, then showed her old line and "See you
 * later." for the rest of the beat, so the permit question was never asked (R7/R8 Major).
 *
 * The knot counts as pending when it differs from the last knot the conversation itself
 * entered (npc.lastEnteredKnot, kept by PhoneChatConversation.goToKnot). Nothing changes
 * when no full state was restored, when lastEnteredKnot was never recorded, or when the
 * restored story already rests on that knot's own choices.
 * @param {Object} opts
 * @param {boolean|string} opts.stateRestored - restoreNPCState's result (true: full state)
 * @param {Object} opts.npc - the NPC record (currentKnot, lastEnteredKnot)
 * @param {Object} opts.story - the restored inkjs Story
 * @param {*} [opts.restartOnRetalk] - the NPC's setting: false keeps a one-shot scene closed, so a
 *   restored story with nothing left (no text, no choices) takes no pending knot either
 * @returns {string|null}
 */
export function pendingKnotOnReopen({ stateRestored, npc, story, restartOnRetalk }) {
    if (stateRestored !== true || !npc) return null;
    if (restartOnRetalk === false && !story?.canContinue && !(story?.currentChoices?.length > 0)) return null;
    const current = npc.currentKnot;
    if (typeof current !== 'string' || !current) return null;
    if (typeof npc.lastEnteredKnot !== 'string' || current === npc.lastEnteredKnot) return null;
    if (choiceOwnerKnot(story) === current.split('.')[0]) return null;
    return current;
}

/**
 * The restartOnRetalk-independent half of resumedStoryHadOnlyTheEnd: a reopen whose first result is an
 * ended story with no text, no choices and no `#end_conversation`. Its tags are unread.
 * @param {Object} opts
 * @param {boolean} opts.isReopen
 * @param {Object} opts.result
 * @returns {boolean}
 */
export function resumedStoryEndedEmpty({ isReopen, result }) {
    if (isReopen !== true || !result) return false;
    if (result.hasEnded !== true) return false;
    if (result.text && result.text.trim()) return false;
    if (result.choices && result.choices.length > 0) return false;
    return !(result.tags || []).some(t => String(t).trim().toLowerCase() === 'end_conversation');
}

/**
 * The knot that owns the story's current choices ("hub.0.c-1" -> "hub"), or null.
 * currentPathString is null at a choice point, so the first choice's source path
 * is read instead (as the reopen re-navigation in person-chat-minigame.js does).
 * @param {Object} story - an inkjs Story
 */
export function choiceOwnerKnot(story) {
    const first = story?.currentChoices?.[0];
    if (!first) return null;
    const sourcePath = first.sourcePath || (first._sourcePath && first._sourcePath.toString());
    return sourcePath ? sourcePath.split('.')[0] || null : null;
}

/**
 * Opt-in hub refresh for a reopen that resumed mid-knot (NPC config
 * "reopenRefreshesHub": true; lab D9).
 *
 * Closing a conversation while a topic's last line is still on screen saves the
 * story part-way through that topic: its tail (`~ quiet = true -> hub`) has not
 * run yet. A reopen then runs the tail first, the hub consumes the `quiet` flag
 * the tail just set, prints nothing, and the reopen shows the old topic line again
 * (reopenContextLine) instead of the hub's line for where the player is now.
 *
 * When the NPC opts in, the reopen resumed mid-knot, and the first continue
 * printed nothing and stopped at choices, this re-enters the knot that owns those
 * choices, as a reopen at a choice point already does. The tail's own pass has
 * cleared `quiet`, so the second pass prints the hub's current line. Anything else
 * (the flag off, a choice-point reopen, a continue that printed text, no choices)
 * returns null and changes nothing.
 * @param {Object} opts
 * @param {boolean} opts.optedIn - the NPC's reopenRefreshesHub flag
 * @param {boolean} opts.resumedMidKnot - the restored story had no choices yet
 * @param {Object} opts.result - the first continue() result
 * @param {Object} opts.story - the inkjs Story, resting on result's choices
 * @param {Object} [opts.engine] - InkEngine-like, to stub effectful externals during the look-ahead
 * @returns {{text: string, tags: string[], actionTags: string[]}|null} what the hub says now
 *   (display only, see reopenHubDisplay), or null when nothing was done
 */
export function refreshHubAfterMidKnotReopen({ optedIn, resumedMidKnot, result, story, engine }) {
    if (optedIn !== true || !resumedMidKnot || !result || !story) return null;
    if (result.text && result.text.trim()) return null;
    if (!result.choices || result.choices.length === 0) return null;
    return reopenHubDisplay({ story, engine });
}

// ---------------------------------------------------------------------------------------
// Reopen refresh (a reopen that rests on saved choices is not a visit)
//
// Closing a chat at a choice point and reopening it used to re-enter the knot for real, so
// every `~` write and state tag above the choices ran again (trust and influence farming:
// m04 vance_early_reveal +30, m03 Terry ask_shift +5). refreshReopenedChoices re-evaluates
// the saved choices against the current globals in silent dry runs, and writes only what a
// changed global genuinely changed. Pure functions on an inkjs Story: zero imports here (five
// test harnesses copy this file alone). Phone chat keeps its own copies of the step helpers.
//
// Known limits. An effectful external returns 0 in every dry run, so a change seen only
// through its return value is not picked up (ded_l_barman.ink `temp band = se_influence(..)`).
// A silent call under a same-delta variable (ded_l_secretary.ink siobhan_trick_charge, run
// when lodge_siobhan_push_owed flips) is stubbed and the flag goes back to its saved value,
// so the charge is made on the next fresh visit: not lost, not doubled. A genuinely new
// se_influence call under a changed line is dropped, not deferred. A derived write
// (`~ total = a + b` where `a` changed elsewhere) shows a different delta and is classed
// genuine: it is written once per change of its input, and the next reopen sees the same delta.
// ---------------------------------------------------------------------------------------

const COMPLETE_TASK_RE = /^complete_task\s*:/i;

/** One raw story.Continue() per step ({ text, tags }); `overflow` when more than `max` steps remain. */
export function collectSteps(story, max = MAX_STEPS) {
    const steps = [];
    while (story.canContinue && steps.length < max) {
        const text = story.Continue() || '';
        steps.push({ text, tags: [...(story.currentTags || [])] });
    }
    return { steps, overflow: story.canContinue === true };
}

export function sameStep(a, b) {
    return a.text.trim() === b.text.trim() &&
        a.tags.length === b.tags.length && a.tags.every((t, i) => t === b.tags[i]);
}

/** "knot.stitch" from "knot.stitch.0.c-0" when that stitch exists; null for a knot-level choice. */
export function reopenEntryPath(story, sourcePath) {
    const parts = String(sourcePath || '').split('.');
    if (parts.length < 2 || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(parts[1])) return null;
    try {
        const knotContainer = story.mainContentContainer.namedContent.get(parts[0]);
        const stitchOnly = knotContainer?.namedOnlyContent;
        return stitchOnly && stitchOnly.has(parts[1]) ? `${parts[0]}.${parts[1]}` : null;
    } catch (e) {
        return null;
    }
}

/** { name: value } for every global the story declares. ToJson omits default-equal values, so it is not used. */
export function snapVars(story) {
    const out = {};
    const vs = story?.variablesState;
    const names = vs?._defaultGlobalVariables;
    if (!names || typeof names.keys !== 'function') return out;
    for (const name of names.keys()) {
        try { out[name] = vs[name]; } catch (e) { /* unreadable: not compared */ }
    }
    return out;
}

/** Run fn with the global-variable observer detached; put it back after (the hadOwn pattern). */
export function withObserverDetached(story, fn) {
    const vs = story?.variablesState;
    const hadOwn = vs ? Object.prototype.hasOwnProperty.call(vs, 'variableChangedEvent') : false;
    const observer = hadOwn ? vs.variableChangedEvent : undefined;
    try {
        if (vs) vs.variableChangedEvent = null;
        return fn();
    } finally {
        if (vs) {
            if (hadOwn) vs.variableChangedEvent = observer;
            else delete vs.variableChangedEvent;
        }
    }
}

const valKey = v => (v !== null && typeof v === 'object') ? `~${String(v)}` : v;
const sameVal = (a, b) => Object.is(valKey(a), valKey(b));
const sourceOf = c => (c ? (c.sourcePath || (c._sourcePath && c._sourcePath.toString()) || '') : '');

/** Did `nm` change by the same amount (numbers) or end on the same value, going from `o` to `b` and `s` to `n`? */
function sameDelta(nm, o, s, b, n) {
    const writtenB = !sameVal(b[nm], o[nm]);
    const writtenN = !sameVal(n[nm], s[nm]);
    if (writtenB !== writtenN) return false;
    if (!writtenN) return true;
    if ([o, s, b, n].every(v => typeof v[nm] === 'number')) return (n[nm] - s[nm]) === (b[nm] - o[nm]);
    return sameVal(n[nm], b[nm]);
}

/** Display-only result: text and presentation tags, no state tags. */
function displayResult(steps, choices) {
    const lines = steps.map(st => st.text.trim()).filter(Boolean);
    const tags = [];
    for (const st of steps) tags.push(...st.tags.filter(isPresentationTag));
    return { text: lines.join('\n'), tags, choices, canContinue: false, hasEnded: false, displayOnly: true };
}

/**
 * inkjs does not serialise a choice's isInvisibleDefault (`* ->`), so after a save/LoadJson the
 * fallback comes back as a visible choice with empty text (m02 security guard reeves_vindicated:
 * a blank numbered button). A real choice always has text, so mark every empty-text saved choice
 * invisible again; the story then hides it and renumbers the rest, as it did before the save.
 */
export function hideBlankDefaults(story) {
    try {
        for (const c of story?.state?.currentChoices || []) {
            if (!String(c.text || '').trim()) c.isInvisibleDefault = true;
        }
    } catch (e) { /* leave the choices as they are */ }
}

const mapChoices = story => { hideBlankDefaults(story); return (story.currentChoices || []).map((c, i) => ({ text: c.text, index: i, tags: Array.isArray(c.tags) ? c.tags.slice() : [] })); };
const stubbed = (engine, fn, onStubCall) => (typeof engine?.withEffectfulExternalsStubbed === 'function' ? engine.withEffectfulExternalsStubbed(fn, onStubCall) : fn());

/** True once the chat closed on an exit_conversation reply: the next visit is a fresh one. */
export const closedByExit = npcId => shownLines.get(npcId)?.exit === true;

/**
 * Re-evaluate a reopened story's saved choices without replaying the knot top.
 * Called after restore, the global syncs and the engine VARs, with the story resting on the
 * synced state. Returns { mode, result, genuineGlobals, reason? }:
 *  - kept: story untouched (tunnel rest, no choices, no entry reproduces the saved choices,
 *    more than 60 steps, an ink error)
 *  - unchanged: re-entry would print the same lines and make the same writes; story untouched
 *  - refreshed: same lines and writes, but the choices differ now; choices spliced in, nothing written
 *  - changed: a line or a write differs because a global changed; `result` holds only the new
 *    lines and their tags, genuine globals are written once through the normal observer
 * A result with `displayOnly` (a line the knot prints on every entry that is not an echo of what
 * was shown) is shown without tags, TTS or writes.
 * @param {Object} opts
 * @param {string} opts.npcId
 * @param {Object} opts.story - inkjs Story at the synced state
 * @param {Object} opts.engine - InkEngine-like (withEffectfulExternalsStubbed)
 * @param {string} opts.savedJson - story.state.ToJson() as restored, before the syncs
 * @param {Function} [opts.isGlobal] - name => bool: the engine's global-variable test
 * @param {Function} [opts.isReadOnly] - name => bool: imported read-only globals are never written
 */
export function refreshReopenedChoices(opts) {
    const out = refreshCore(opts);
    hideBlankDefaults(opts?.story); // whatever the mode, the story ends on its choices: no blank fallback button
    return out;
}

function refreshCore({ npcId, story, engine, savedJson, isGlobal, isReadOnly }) {
    const kept = reason => ({ mode: 'kept', reason, result: null, genuineGlobals: [] });
    if (!story?.state || !engine || !savedJson) return kept('no-story');
    const globalTest = typeof isGlobal === 'function' ? isGlobal : () => false;
    const readOnlyTest = typeof isReadOnly === 'function' ? isReadOnly : () => false;
    const rest = story.currentChoices || [];
    if (rest.length === 0) return kept('no-choices');
    if ((story.state.callStack?.depth ?? 1) > 1 || rest.some(c => (c.threadAtGeneration?.callstack?.length ?? 1) > 1)) return kept('tunnel');

    const synced = story.state.ToJson();
    let trouble = false;
    const runFrom = (from, entry) => {
        story.state.LoadJson(from);
        hideBlankDefaults(story);
        if (entry) story.ChoosePathString(entry);
        const { steps, overflow } = collectSteps(story, MAX_STEPS);
        const cs = story.currentChoices || [];
        return { steps, overflow, choices: cs.map(c => c.text), first: sourceOf(cs[0]), sources: cs.map(sourceOf), vars: snapVars(story), json: story.state.ToJson() };
    };

    let plan = null;
    const prevOnError = story.onError;
    try {
        // onError also receives inkjs warnings, not only errors: any message (even a harmless approximation
        // warning for a named-gather path) counts as trouble, so that entry is skipped or the reopen is kept.
        // Deliberately conservative: a wrong refresh would write state, a kept reopen only shows the saved list.
        story.onError = () => { trouble = true; };
        withObserverDetached(story, () => stubbed(engine, () => {
            const s = snapVars(story);
            story.state.LoadJson(savedJson);
            hideBlankDefaults(story); // the load drops the invisible-default flag; without this the saved list has a blank entry
            const savedChoices = (story.currentChoices || []).map(c => c.text);
            const savedSources = (story.currentChoices || []).map(sourceOf);
            const savedFirst = sourceOf((story.currentChoices || [])[0]);
            const o = snapVars(story);
            const parts = savedFirst.split('.');
            const idRe = /^[A-Za-z_][A-Za-z0-9_]*$/;
            const entries = [parts[0], reopenEntryPath(story, savedFirst)];
            // a stitch ("knot.stitch.0.c-0") and a labelled gather ("knot.0.label.13", "knot.stitch.0.label.3")
            const ids = parts.slice(1).filter(p => idRe.test(p));
            if (ids[0]) entries.push(`${parts[0]}.${ids[0]}`);
            if (ids[0] && ids[1]) entries.push(`${parts[0]}.${ids[0]}.${ids[1]}`);
            // inkjs resolves an indexed container path ("hub.0.topics") exactly, and with no warning, where
            // a named gather ("hub.topics") is only approximated: try the nearest prefixes of the saved
            // choice's own path last, so the conditions re-check at a labelled gather or weave rest.
            for (let k = parts.length - 1; k >= 2 && k >= parts.length - 3; k--) entries.push(parts.slice(0, k).join('.'));
            const tried = new Set();
            let entry = null;
            let B = null;
            for (const e of entries) {
                if (!e || tried.has(e) || !parts[0]) continue;
                tried.add(e);
                trouble = false;
                try {
                    const run = runFrom(savedJson, e);
                    if (trouble || run.overflow) continue;
                    if (run.first === savedFirst && run.choices.length === savedChoices.length && run.choices.every((t, i) => t === savedChoices[i])) { entry = e; B = run; break; }
                } catch (err) { /* this entry does not exist or does not run: try the next */ }
            }
            if (!entry) { plan = { kept: 'no-entry' }; return; }
            trouble = false;
            const N = runFrom(synced, entry);
            if (trouble) { plan = { kept: 'error' }; return; }
            if (N.overflow) { plan = { kept: 'overflow' }; return; }
            plan = { s, o, B, N, entry, savedChoices, savedSources };
        }));
    } catch (err) {
        plan = { kept: 'error' };
    } finally {
        story.onError = prevOnError;
        try { story.state.LoadJson(synced); } catch (err) { console.warn('⚠️ Could not restore story after reopen look-ahead:', err.message); }
    }
    if (!plan || plan.kept) return kept(plan?.kept || 'error');

    const { s, o, B, N, savedChoices, savedSources } = plan;
    const names = Object.keys(s);
    const stepsSame = N.steps.length === B.steps.length && N.steps.every((st, i) => sameStep(st, B.steps[i]));
    const changedNames = names.filter(nm => !sameDelta(nm, o, s, B.vars, N.vars));
    // Two choices can share their words and lead to different knots (a "ready" and an "early" hand-in), so
    // the wording alone does not say the list is the same: each must also be the very choice that was saved.
    const choicesSame = N.choices.length === savedChoices.length &&
        N.choices.every((t, i) => t === savedChoices[i] && N.sources[i] === savedSources[i]);

    // The first N lines are an echo of what the player saw last, or the re-entry prints something else
    const nEntries = N.steps.filter(st => st.text.trim()).flatMap(st => entriesOf(st.text, st.tags));
    // (every line is among those shown, in any order: a `changed` reopen shows its new line after the tail it sits before)
    const shown = new Set((shownLines.get(npcId)?.list || []).map(e => e.t));
    const echo = nEntries.length === 0 || nEntries.every(e => shown.has(e.t));

    if (stepsSame && changedNames.length === 0 && choicesSame) {
        // Story stays at the synced state: nothing written
        if (echo) return { mode: 'unchanged', result: null, genuineGlobals: [] };
        return { mode: 'unchanged', result: displayResult(N.steps, mapChoices(story)), genuineGlobals: [] };
    }

    // Splice N's end state in: counters stay at the synced values, so nothing the player already caused is counted twice
    const genuine = [];
    try {
        const nj = JSON.parse(N.json);
        const sj = JSON.parse(synced);
        for (const k of ['visitCounts', 'turnIndices', 'turnIdx', 'storySeed', 'previousRandom']) {
            if (k in sj) nj[k] = sj[k]; else delete nj[k];
        }
        story.state.LoadJson(JSON.stringify(nj));
        hideBlankDefaults(story);
        // set back to the synced value: inside the detached region, so the writes are silent
        withObserverDetached(story, () => {
            for (const nm of names) {
                if (sameVal(N.vars[nm], s[nm])) continue;
                const replay = sameDelta(nm, o, s, B.vars, N.vars);
                const isG = globalTest(nm);
                if (!replay && !(isG && readOnlyTest(nm))) {
                    if (!isG) continue; // an ink-local VAR that genuinely changed: keep it
                    genuine.push(nm);
                }
                try { story.variablesState[nm] = s[nm]; } catch (err) { console.warn(`⚠️ Could not restore ${nm}:`, err.message); }
            }
        });
        const nowTexts = (story.currentChoices || []).map(c => c.text);
        if (nowTexts.length !== N.choices.length || !nowTexts.every((t, i) => t === N.choices[i])) throw new Error('spliced choices differ');
    } catch (err) {
        try { story.state.LoadJson(synced); } catch (e2) { /* nothing more to do */ }
        return kept('splice');
    }

    if (stepsSame && changedNames.length === 0) {
        // refreshed: only the choices differ
        return { mode: 'refreshed', result: echo ? null : displayResult(N.steps, mapChoices(story)), genuineGlobals: [] };
    }

    // changed: assign each genuine global once, with the observer back on (NCS writes gameState, broadcasts, requestSoon)
    for (const nm of genuine) {
        try { story.variablesState[nm] = N.vars[nm]; } catch (err) { console.warn(`⚠️ Could not write ${nm}:`, err.message); }
    }
    let p = 0;
    while (p < N.steps.length && p < B.steps.length && sameStep(N.steps[p], B.steps[p])) p++;
    let q = 0;
    while (q < N.steps.length - p && q < B.steps.length - p &&
        sameStep(N.steps[N.steps.length - 1 - q], B.steps[B.steps.length - 1 - q])) q++;
    const fresh = N.steps.slice(p, N.steps.length - q);
    const texts = fresh.map(st => st.text.trim()).filter(Boolean);
    // Prefix/suffix trimming leaves an identical step that sits between two changed ones in `fresh`
    // (conditional opener, tagged line, conditional close). Its text is a repeat but its action tags
    // (give_item, complete_task, unlock, set_global...) already ran: keep only presentation tags there.
    const freshTags = st => (B.steps.some(b => sameStep(st, b))
        ? st.tags.filter(isPresentationTag)
        : st.tags);
    const result = {
        text: texts.join('\n'),
        tags: fresh.flatMap(freshTags),
        choices: mapChoices(story),
        canContinue: story.canContinue,
        hasEnded: false
    };
    return { mode: 'changed', result, genuineGlobals: genuine };
}

/**
 * What a hub says now, display only (D9 labs, NPC "reopenRefreshesHub"): a dry run of the
 * knot that owns the saved choices, from the current state, story put back after. The hub's
 * state tags fire on the next real hub pass; only presentation tags and complete_task (idempotent)
 * are returned, the latter as `actionTags` for the normal tag path.
 * @returns {{text: string, tags: string[], actionTags: string[]}|null}
 */
export function reopenHubDisplay({ story, engine }) {
    const knot = choiceOwnerKnot(story);
    if (!knot || !story?.state) return null;
    const snapshot = story.state.ToJson();
    let steps = null;
    let trouble = false;
    const prevOnError = story.onError;
    try {
        story.onError = () => { trouble = true; };
        withObserverDetached(story, () => stubbed(engine, () => {
            story.ChoosePathString(knot);
            steps = collectSteps(story, MAX_STEPS).steps;
        }));
    } catch (e) {
        steps = null;
    } finally {
        story.onError = prevOnError;
        try { story.state.LoadJson(snapshot); } catch (e) { console.warn('⚠️ Could not restore story after hub look-ahead:', e.message); }
    }
    if (trouble || !steps) return null;
    const speaking = steps.filter(st => st.text.trim());
    if (!speaking.length) return null;
    const last = speaking[speaking.length - 1];
    const tags = last.tags.filter(isPresentationTag);
    const actionTags = steps.flatMap(st => st.tags).filter(t => COMPLETE_TASK_RE.test(String(t).trim()));
    return { text: last.text.trim(), tags, actionTags };
}

/**
 * A one-shot NPC's answer to a re-talk once its story is spent (restartOnRetalk: false): the
 * first `spentBarks` entry ({ condition, text }) whose condition holds, else the scenario's
 * `spentBark`, trimmed, or '' for none. `evaluate(condition)` is the engine's safe condition
 * evaluator (safeEvaluateCondition); without one the entries are skipped. Voiced from the
 * scenario file like an event bark (ScenarioBarkValidator accepts every text under the same
 * condition), never engine text.
 * @param {Object|null|undefined} npc
 * @param {((condition: string) => boolean)} [evaluate]
 * @returns {string}
 */
export function spentBarkFor(npc, evaluate) {
    if (!npc || npc.restartOnRetalk !== false) return '';
    if (Array.isArray(npc.spentBarks) && typeof evaluate === 'function') {
        for (const entry of npc.spentBarks) {
            if (!entry || typeof entry.condition !== 'string' || !entry.condition.trim()) continue;
            if (typeof entry.text !== 'string' || !entry.text.trim()) continue;
            let holds = false;
            try { holds = !!evaluate(entry.condition); } catch (e) { holds = false; }
            if (holds) return entry.text.trim();
        }
    }
    return typeof npc.spentBark === 'string' ? npc.spentBark.trim() : '';
}

// ---------------------------------------------------------------------------------------
// Stale reopen lines (m01 touch 4a). A reopen shows the old line again as a reminder of
// where the chat was. It is stale when the chat had already ended on that line, or when the
// mission has moved on since the chat was left. Per page load: after a reload nothing is
// known and the reopen behaves as before.
// ---------------------------------------------------------------------------------------

const leftAt = new Map(); // npcId -> tasks done (or being done) when the chat was left

/** Tasks completed or completing now, or null with no objectives. "completing" counts: a chat's own
 *  #complete_task may still be waiting on the server when the chat closes. */
export function doneTaskCount(om = globalThis.window?.objectivesManager) {
    const idx = om?.taskIndex;
    if (!idx || typeof idx !== 'object') return null;
    return Object.values(idx).filter(t => t?.status === 'completed' || t?.status === 'completing').length;
}

/** The chat was left: remember how many tasks were done, so a task the chat itself did does not count. */
export function noteChatLeft(npcId, count = doneTaskCount()) {
    if (!npcId) return;
    if (Number.isFinite(count)) leftAt.set(npcId, count);
    else leftAt.delete(npcId);
}

export function forgetChatLeft(npcId) {
    if (npcId === undefined) leftAt.clear();
    else leftAt.delete(npcId);
}

/** True when more tasks are done now than when this chat was left. Unknown (no note): false. */
export function tasksDoneSinceLeft(npcId, count = doneTaskCount()) {
    const then = leftAt.get(npcId);
    return Number.isFinite(then) && Number.isFinite(count) && count > then;
}

/**
 * Kevin's case: a chat left at its choices (not by exit) shows its old line above them on a
 * reopen. Once a task has been done since, that line is stale: show what a fresh visit would
 * say instead, display only (as reopenHubDisplay does). Nothing is re-entered for real, so no
 * `~` write, item, trust or state tag runs twice; the story keeps its saved (refreshed) choices.
 * A greeting never runs anything. A knot is refused when it would change any story variable,
 * calls an effectful external, or carries a state tag: the greeting could claim what never
 * happened (a global changed since can take a new branch). Two tags pass because they have
 * already happened: complete_task of a completed task, and set_variable / set_global of the
 * value the global already holds.
 * The greeting is the last speaking step and its presentation tags (as reopenHubDisplay).
 * Call after refreshReopenedChoices, only when it returned no new lines to play.
 * Tries the knot that owns the choices, then the NPC's start knot (m01 Kevin rests on `hub`,
 * which prints nothing; `start` greets and diverts to `hub`). Returns null (keep the reminder)
 * when: no task done since or unknown, the NPC is restartOnRetalk:false, a resting choice
 * carries a state tag, the choices sit in a tunnel, or no dry run (globals synced, observer
 * detached, externals stubbed, story put back) is one that says something, keeps to the above,
 * and does not: exit, run past 60 steps,
 * report an ink error, or land on other choices than the ones the player has now.
 * @param {Object} opts
 * @param {string} opts.npcId
 * @param {Object} opts.npc - the NPC record (restartOnRetalk)
 * @param {Object} opts.story - inkjs Story resting on the restored choices
 * @param {Object} [opts.engine] - InkEngine-like (withEffectfulExternalsStubbed)
 * @param {string} [opts.startKnot] - the knot a fresh visit enters (conversation.restartKnot() || 'start')
 * @param {number} [opts.count] - tasks done now (default: from window.objectivesManager)
 * @returns {{text: string, tags: string[], choices: Array, displayOnly: true}|null}
 */
export function freshVisitForStaleRest({ npcId, npc, story, engine, startKnot, count = doneTaskCount() }) {
    if (!npcId || !story?.state || npc?.restartOnRetalk === false) return null;
    if (!tasksDoneSinceLeft(npcId, count)) return null;
    hideBlankDefaults(story);
    const rest = story.currentChoices || [];
    if (!rest.length || (story.state.callStack?.depth ?? 1) > 1) return null;
    if (rest.some(c => hasStateTag(c.tags))) return null;
    const owner = choiceOwnerKnot(story);
    const restKey = rest.map(c => `${c.text}\u0001${sourceOf(c)}`).join('\u0002');
    let snapshot;
    try { snapshot = story.state.ToJson(); } catch (e) { return null; }
    let found = null;
    const prevOnError = story.onError;
    try {
        for (const knot of [...new Set([owner, startKnot].filter(Boolean))]) {
            let trouble = false;
            let externalCalls = 0;
            story.onError = () => { trouble = true; };
            try {
                withObserverDetached(story, () => stubbed(engine, () => {
                    const before = snapVars(story);
                    story.ChoosePathString(knot);
                    const { steps, overflow } = collectSteps(story);
                    const after = snapVars(story);
                    const wrote = Object.keys(after).some(nm => !sameVal(before[nm], after[nm]));
                    hideBlankDefaults(story);
                    const key = (story.currentChoices || []).map(c => `${c.text}\u0001${sourceOf(c)}`).join('\u0002');
                    if (!trouble && !overflow && !wrote && !externalCalls && key === restKey && steps.some(st => st.text.trim()) &&
                        !steps.some(st => hasStateTag(st.tags.filter(t => !harmlessInGreeting(t))))) found = steps;
                }, () => { externalCalls++; }));
            } catch (e) { /* this knot does not run: try the next */ }
            story.state.LoadJson(snapshot);
            hideBlankDefaults(story);
            if (found) break;
        }
    } catch (e) {
        found = null;
    } finally {
        story.onError = prevOnError;
        try { story.state.LoadJson(snapshot); hideBlankDefaults(story); } catch (e) { console.warn('⚠️ Could not restore story after fresh-visit check:', e.message); }
    }
    if (!found) return null;
    // One speaker is picked for the whole text, so only the last speaking step is shown
    const last = found.filter(st => st.text.trim()).pop();
    return {
        text: last.text.trim(), tags: last.tags.filter(isPresentationTag), choices: mapChoices(story),
        canContinue: false, hasEnded: false, displayOnly: true
    };
}

/** A tag's value as processGameActionTags (chat-helpers.js) types it. */
function tagValue(text) {
    if (text === 'true') return true;
    if (text === 'false') return false;
    return isNaN(text) ? text : Number(text);
}

/**
 * [name, value] a set_global / set_variable tag would write, else null. Parsed as
 * processGameActionTags does; chat-helpers.js exports no parser, and this module has no imports.
 */
function globalWrite(action, param) {
    if (action === 'set_global') {
        const [name, value] = param.split(':').map(p => p.trim());
        return name && value !== undefined ? [name, tagValue(value)] : null;
    }
    if (action !== 'set_variable') return null;
    const eq = param.indexOf('=');
    const name = (eq === -1 ? param : param.substring(0, eq)).trim();
    const value = eq === -1 ? 'true' : param.substring(eq + 1).trim();
    return name ? [name, value === '' ? '' : tagValue(value)] : null;
}

/** A state tag that has already happened: a completed task, or a set of what the global holds. */
function harmlessInGreeting(tag) {
    const t = String(tag).trim();
    const colon = t.indexOf(':');
    if (colon === -1) return false;
    const action = t.substring(0, colon).trim();
    const param = t.substring(colon + 1).trim();
    if (action === 'complete_task') return globalThis.window?.objectivesManager?.taskIndex?.[param]?.status === 'completed';
    const write = globalWrite(action, param);
    const globals = globalThis.window?.gameState?.globalVariables;
    return !!write && !!globals && Object.prototype.hasOwnProperty.call(globals, write[0]) &&
        Object.is(globals[write[0]], write[1]);
}

/**
 * Maya's case: a reopen whose first output is a line then the end, and every line of it (with
 * the same tags) was already shown in this chat this page load. Showing it again, then the end
 * prompt, makes the player tap twice to reach the conversation that is waiting. In one page load
 * this comes from a knot entered on the reopen (a pending currentKnot left over from an event
 * mapping or a dropped scene: restartAfterEnd / pendingKnotOnReopen enter it first, and only the
 * next open reaches 'start'); a resumed save always sits past the lines it showed. The caller
 * skips it and restarts (restartAfterEnd), as the second tap would. Only a line whose tags are
 * all presentation tags is skipped: a state tag on a re-set knot is due again (a second pass).
 * False (show it as before) when: not a reopen, restartOnRetalk:false, any state tag (exit,
 * give_item, complete_task...), a step whose tags differ from when it was shown, nothing
 * shown before, or the restart would enter the same knot this open already entered for the
 * line (a one-line start knot re-talked: restarting would only replay it).
 * @param {Object} opts
 * @param {boolean} opts.isReopen - first display after a restore
 * @param {Object} opts.result - the first continue() result
 * @param {string} opts.npcId
 * @param {*} opts.restartOnRetalk - the NPC's setting
 * @param {string|null} opts.enteredKnot - knot this open entered before the line (null: a resumed position)
 * @param {string|null} opts.nextKnot - the knot a restart would enter now (conversation.restartKnot())
 * @returns {boolean}
 */
export function staleEndOnReopen({ isReopen, result, npcId, restartOnRetalk, enteredKnot, nextKnot }) {
    if (isReopen !== true || restartOnRetalk === false || !result || result.hasEnded !== true) return false;
    if (!(result.text && result.text.trim()) || (result.tags || []).some(isExitTag)) return false;
    if (!nextKnot || (enteredKnot && enteredKnot === nextKnot)) return false;
    // A line with a state tag (give_item, complete_task...) from a re-set knot is a new pass: its tags are due again
    if (hasStateTag(result.tags)) return false;
    const rec = shownLines.get(npcId);
    if (!rec || !rec.list.length) return false;
    const seen = new Set(rec.list.map(e => `${e.t}\u0001${e.g}`));
    const entries = entriesOf(result.text, result.tags);
    return entries.length > 0 && entries.every(e => seen.has(`${e.t}\u0001${e.g}`));
}
