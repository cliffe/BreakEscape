/**
 * Choice gates: greyed or hidden chat choices from ink tags (topic clues, plan B 5.3).
 *
 * Two tags, both inside the choice's brackets so ink keeps them on choice.tags:
 * - `#ask_about`: the engine's Ask about menu takes the click (plan B 5.2). Greyed while the speaker
 *   has no opener (`askNoOpener`) or has reached the ask cap (`askCap`); hidden once nobody is left to
 *   ask about. With no topicClues config, or a speaker who is not a suspect, there is no gate and the
 *   ink body runs as written.
 * - `#needs:<global>` (optional `#needs_reason:<key>`): greyed until that global is true. The key is a
 *   mission string in `deduction.strings` that starts with `needs_` (or an engine key); plain text, capped
 *   at NEEDS_REASON_MAX. Generic: works in any scenario.
 *
 * A greyed button keeps its label and its click (aria-disabled, not disabled). Its reason (where to look,
 * never the answer) is drawn on the button from the start, so a click changes nothing. A hidden button stays in the DOM with `hidden`, so
 * dataset.index, number labels and number keys stay aligned (the phone chat's convention).
 *
 * A menu with neither tag renders exactly as before: callers check `choicesNeedGate` first.
 *
 * Pure apart from the small DOM helpers at the end, which only touch the elements they are given.
 * Imports only the strings table and influence-view.js (which imports the same table), so node tests and the harness copy lists stay small.
 *
 * @module choice-gate
 */

import { deductionStrings, fillString } from '../../systems/deduction-strings.js';
import { influenceFor, costOf, shortLine } from './influence-view.js';

// Copied from systems/social-intel.js (INTEL_PREFIX), not imported: that module pulls in global-writer.
export const INTEL_PREFIX = 'se_intel_';

/** The three topic ids, in menu order (plan A 1.5 N1: fixed ids, per-scenario labels). */
export const ASK_TOPICS = Object.freeze(['location', 'interests', 'belongings']);

/** The asked key the server sends in `topicClues.asked`: "speaker/about/topic". */
export const askKeyOf = (speaker, about, topic) => `${speaker}/${about}/${topic}`;

/**
 * Keys asked in this page since the last view refresh. The chat's ask adapter adds to it after each
 * successful ask, so the gate hides `#ask_about` even before the server's view catches up.
 */
export const localAsked = new Set();

/** Server refusal reason (POST ask / break-in) to its strings key. */
export const REFUSAL_KEYS = Object.freeze({
    influence: 'influenceNeeds',
    no_opener: 'askNoOpener',
    cap_reached: 'askCap',
    out_of_reach: 'askOutOfReach',
    talk_closed: 'askTalkClosed',
    closed: 'askClosed',
    known: 'askKnown',
    not_open: 'breakinNotOpen',
    nothing_new: 'breakinNothingNew',
    not_dealt: 'caseNotReady',
    request: 'askFailed',
    busy: 'askFailed'
});

const tagList = (tags) => (Array.isArray(tags) ? tags.map((t) => String(t ?? '').trim()).filter(Boolean) : []);

function tagValue(tags, name) {
    for (const t of tagList(tags)) {
        const colon = t.indexOf(':');
        if (colon < 0) continue;
        if (t.slice(0, colon).trim().toLowerCase() === name) return t.slice(colon + 1).trim() || null;
    }
    return null;
}

/** True when the choice carries `#ask_about`. */
export function hasAskAbout(tags) {
    return tagList(tags).some((t) => t.toLowerCase() === 'ask_about');
}

/** `{ global, reasonKey }` from `#needs:<global>` and `#needs_reason:<key>`, or null when there is no needs tag. */
export function needsOf(tags) {
    const global = tagValue(tags, 'needs');
    if (!global) return null;
    return { global, reasonKey: tagValue(tags, 'needs_reason') };
}

/** True when any choice in the list carries a gate tag (otherwise the menu renders exactly as before). */
export function choicesNeedGate(choices) {
    return Array.isArray(choices) && choices.some((c) => c && (hasAskAbout(c.tags) || needsOf(c.tags)));
}

/**
 * The topics still to ask `speaker` about `about`, in menu order. A topic the scenario deals no tile
 * for (`tiles[topic] === 0`) is not offered, nor one the player already has for certain (`view.known`, "about/topic").
 */
export function topicsLeftFor(ctx, about) {
    if (!ctx || !ctx.speaker) return [];
    const tiles = ctx.view?.tiles;
    return ASK_TOPICS.filter((t) => !(tiles && typeof tiles === 'object' && tiles[t] === 0))
        .filter((t) => !ctx.asked.has(askKeyOf(ctx.speaker, about, t)) && !ctx.view?.known?.includes(`${about}/${t}`));
}

/** True when the speaker has anyone (themselves included) with a topic left. */
export function anyoneLeftToAsk(ctx) {
    return !!ctx && Array.isArray(ctx.suspects) && ctx.suspects.some((s) => topicsLeftFor(ctx, s).length > 0);
}

// Copied from casebook-entries.js factTold (same reason as INTEL_PREFIX above; a test holds them equal)
const WORDS_HOW = new Set(['talk', 'heard', 'mail']);
export function onlyTold(fact) {
    if (fact?.origin && typeof fact.origin === 'object') return WORDS_HOW.has(fact.origin.how);
    const routes = Array.isArray(fact?.deduction?.routes) ? fact.deduction.routes : [];
    return routes.length > 0 && routes.every((r) => r && (r.via === 'npc' || r.via === 'mail'));
}

/**
 * True when what the casebook holds about `about` is only talk: hearsay (heard or dealt, or in the book a clue someone
 * only told) and nothing found. Their own request for a relic is something asked of the player, not talk about them.
 */
function heardTalkOnly(about, { heard, intelFacts, globals, book }) {
    let talk = Array.isArray(heard) && heard.some((e) => e && e.about === about && e.how !== 'request');
    for (const [id, fact] of Object.entries(intelFacts || {})) {
        if (globals[`${INTEL_PREFIX}${id}`] !== true) continue;
        if (fact?.deduction) {
            if (fact.deduction.suspect !== about) continue;
            if (!book || !onlyTold(fact)) return false;
            talk = true;
        } else if (fact?.hearsay?.suspect === about) talk = true;
    }
    return talk;
}

/**
 * Why the player cannot afford a question to this speaker about `about`, or '' when they can (or the mission
 * has no influence). With no `about`: the cheapest question left, for the "Ask about..." row itself.
 */
export function influenceShort(ctx, about = null) {
    const inf = influenceFor(ctx?.view, ctx?.speaker);
    if (!inf) return '';
    const people = about ? [about] : (ctx.suspects || []).filter((s) => topicsLeftFor(ctx, s).length > 0);
    if (!people.length) return '';
    const cost = Math.min(...people.map((s) => costOf(inf, ctx.speaker, s)));
    if (inf.have >= cost) return '';
    if (ctx.closed) return (ctx.strings || deductionStrings()).askClosed; // nothing raises it once the case is over
    return shortLine(inf, cost, ctx.names?.[ctx.speaker] || ctx.speaker, ctx.strings || deductionStrings());
}

/** The greyed "Ask about..." line for a speaker with no opener, on the button and on a refusal alike. */
function noOpenerLine(ctx) {
    const S = ctx.strings;
    const name = ctx.names?.[ctx.speaker] || ctx.speaker;
    return fillString(ctx.heardOnly ? S.askHeardOnly : S.askNoOpener, { name });
}

/** The server said what it costs and what they have: said even when this page thought they had enough. */
function serverShort(ctx, { need, have } = {}) {
    const inf = Number.isInteger(need) && Number.isInteger(have) && !ctx.closed ? influenceFor(ctx.view, ctx.speaker) : null;
    return inf ? shortLine({ ...inf, have }, need, ctx.names?.[ctx.speaker] || ctx.speaker, ctx.strings) : '';
}

/**
 * The player-facing line for a server refusal reason, or '' for an unknown one. `answer` is the refusal itself
 * (`{ need, have }` with reason 'influence').
 */
export function refusalText(reason, ctx, answer) {
    const S = ctx?.strings || deductionStrings();
    const key = REFUSAL_KEYS[reason];
    if (!key) return '';
    if (reason === 'influence') return serverShort({ ...ctx, strings: S }, answer) || influenceShort({ ...ctx, strings: S }, ctx?.about || null) || S.askFailed;
    if (reason === 'no_opener' && ctx?.speaker) return noOpenerLine({ ...ctx, strings: S });
    return fillString(S[key], { name: ctx?.speaker ? (ctx.names?.[ctx.speaker] || ctx.speaker) : 'them' });
}

/**
 * The gate for one choice.
 * @returns {null | {askAbout: true} | {hidden: true} | {reason: string, inline: true}}
 *   null: no gate, render and run as today. askAbout: the engine's Ask about menu takes the click.
 *   hidden: render with `hidden`. reason: greyed; `inline` draws `reason` on the button.
 */
export function gateOf(tags, ctx) {
    const S = ctx?.strings || deductionStrings();
    const needs = needsOf(tags);
    if (needs && ctx && ctx.globals?.[needs.global] !== true) {
        const own = needs.reasonKey && typeof S[needs.reasonKey] === 'string' && S[needs.reasonKey].trim() ? S[needs.reasonKey] : null;
        return { reason: own || S.needsClue, inline: true };
    }
    if (!hasAskAbout(tags)) return null;
    if (!ctx || !ctx.view || !ctx.speaker) return null;
    if (!anyoneLeftToAsk(ctx)) return { hidden: true };
    const v = ctx.view;
    // Influence replaces both the opener and the cap: it alone says who will talk, and how much
    if (influenceFor(v, ctx.speaker)) {
        const short = influenceShort({ ...ctx, strings: S });
        return short ? { reason: short, inline: true } : { askAbout: true };
    }
    // The view's openers are built once at load; the server's tc_open_<s> rides every answer that earns a clue, so a
    // clue found since the load opens the talk at once (live fault 1: greyed until a reload)
    const openNow = ctx.globals?.[`tc_open_${ctx.speaker}`] === true;
    if (!openNow && v.openers && typeof v.openers === 'object' && v.openers[ctx.speaker] !== true) {
        return { reason: noOpenerLine({ ...ctx, strings: S }), inline: true };
    }
    const cap = Number(v.askCap);
    if (Number.isFinite(cap) && cap > 0 && Number(v.askCount?.[ctx.speaker] || 0) >= cap) {
        return { reason: fillString(S.askCap, { name: ctx.names?.[ctx.speaker] || ctx.speaker }), inline: true };
    }
    return { askAbout: true };
}

/**
 * The live topic-clues view: the runtime's copy if it offers one, else the bootstrap view.
 */
export function topicCluesView(win) {
    const w = win || (typeof window !== 'undefined' ? window : {});
    try {
        const live = typeof w.deductionRuntime?.topicClues === 'function' ? w.deductionRuntime.topicClues() : null;
        if (live && typeof live === 'object') return live;
    } catch (e) { /* fall back to the bootstrap view */ }
    const tc = w.gameScenario?.social?.deduction?.topicClues;
    return tc && typeof tc === 'object' ? tc : null;
}

/**
 * The context gateOf reads, for the NPC whose chat is open.
 * Returns null only when there is no scenario at all. Without topicClues, `view` and `speaker` are
 * null (so `#ask_about` has no gate) and `#needs:` still works from the globals.
 * @returns {{speaker: string|null, view: object|null, asked: Set<string>, globals: object, strings: object,
 *            names: Object<string,string>, suspects: string[]} | null}
 */
export function gateContextFor(npcId, win) {
    const w = win || (typeof window !== 'undefined' ? window : {});
    const scenario = w.gameScenario;
    if (!scenario) return null;
    const social = scenario.social || {};
    const ded = social.deduction || {};
    const view = topicCluesView(w);
    const suspects = Array.isArray(ded.suspects) ? ded.suspects.map(String) : [];
    let speaker = null;
    if (view && npcId) {
        if (suspects.includes(npcId)) speaker = npcId;
        else {
            const contacts = view.contacts || ded.topicClues?.contacts || {};
            speaker = suspects.find((s) => contacts?.[s]?.phone === npcId) || null;
        }
    }
    const people = Array.isArray(social.people) ? social.people : [];
    const names = {};
    for (const s of suspects) {
        const p = people.find((x) => x && x.id === s);
        const npc = typeof w.npcManager?.getNPC === 'function' ? w.npcManager.getNPC(s) : null;
        names[s] = (p && (p.forms?.full || p.name)) || npc?.displayName || s;
    }
    const asked = new Set(Array.isArray(view?.asked) ? view.asked.map(String) : []);
    for (const k of localAsked) asked.add(k);
    const globals = w.gameState?.globalVariables || {};
    // Read at each render, so talk just heard changes the line with no reload
    const heardOnly = !!speaker && heardTalkOnly(speaker, {
        heard: w.deductionRuntime?.case?.heard, intelFacts: social.intelFacts, globals, book: ded.casebook === 'book'
    });
    return {
        heardOnly,
        closed: w.deductionRuntime?.case?.closed === true,
        speaker,
        view,
        asked,
        globals,
        strings: deductionStrings(ded.strings),
        names,
        suspects
    };
}

// ---- DOM helpers (both chats and the break-in picker) ----------------------------------------------

/**
 * Mark a choice button for its gate. Clears any earlier gate first, so a reused button is clean.
 * Leaves the label (textContent) alone.
 */
export function applyGate(button, gate) {
    if (!button) return;
    button.hidden = false;
    button.removeAttribute('aria-disabled');
    button.removeAttribute('aria-description');
    delete button.dataset.greyed;
    delete button.dataset.reason;
    if (!gate) return;
    if (gate.hidden) { button.hidden = true; return; }
    if (gate.reason) {
        button.setAttribute('aria-disabled', 'true');
        button.setAttribute('aria-description', gate.reason);
        button.dataset.greyed = 'true';
        // Draw the reason on the button from the start (CSS), so a tap adds no line that would move the
        // other choices
        if (gate.inline) button.dataset.reason = gate.reason;
    }
}

/**
 * Gate the choices on screen again, for a change that came in after they were drawn (a moment's answer, a clue).
 * `tags` is the rendered set's tags, by index; null for a set with nothing to gate. Returns the new gates, or null.
 */
export function regate(box, tags, npcId) {
    if (!box || !Array.isArray(tags)) return null;
    const ctx = gateContextFor(npcId);
    const gates = tags.map((t) => gateOf(t, ctx));
    for (const button of box.querySelectorAll('button[data-index]')) applyGate(button, gates[Number(button.dataset.index)]);
    return gates;
}

/**
 * Show one nudge line after `anchor` inside `parent` (or append to parent): replaces the last nudge,
 * never stacks. Pass an empty text to remove it. Returns the paragraph (or null).
 */
/** The Ask about cost line, first in the choices box (above the first choice). A re-render clears it. */
export function showAskLeft(parent, text) {
    if (!parent) return null;
    parent.querySelector(':scope > p.ask-left')?.remove();
    if (!text) return null;
    const p = parent.ownerDocument.createElement('p');
    p.className = 'ask-left';
    p.setAttribute('role', 'status');
    p.textContent = text;
    parent.prepend(p);
    return p;
}

export function showNudge(parent, text, anchor = null) {
    if (!parent) return null;
    const doc = parent.ownerDocument || (typeof document !== 'undefined' ? document : null);
    const old = parent.querySelector(':scope > p.choice-nudge');
    if (old) old.remove();
    if (!text || !doc) return null;
    const p = doc.createElement('p');
    p.className = 'choice-nudge';
    p.setAttribute('role', 'status');
    p.textContent = text;
    if (anchor && anchor.parentNode === parent) anchor.after(p);
    else parent.appendChild(p);
    return p;
}
