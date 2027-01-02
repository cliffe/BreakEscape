/**
 * Influence changed in play: "+1 Influence: Colin", and the open chat's number and greyed choices follow.
 *
 * Listens for `clue_influence_changed` ({ suspect, from, to, delta, why }), which the deduction runtime fires after
 * its view has the new number and never on loading. `why` starting "ask" is influence spent on an answer: shown in
 * its own colour, because nobody was offended. Without `why` a fall reads as a loss.
 *
 * Also listens for `npc_influence_changed`, the older mood number some of the same people have. Its bar is hidden
 * for them, so a fall is told in words ("Mei Lin is less friendly now"): it is the only warning before they stop
 * talking. A rise says nothing. When one act lowers both, only the influence message shows.
 *
 * @module influence-notice
 */
import { gateContextFor } from '../minigames/helpers/choice-gate.js';
import { showInfluencePopup } from '../minigames/helpers/chat-helpers.js';
import { influenceFor } from '../minigames/helpers/influence-view.js';
import { fillString } from '../systems/deduction-strings.js';

/** The influence change arrives with the server's answer, a little after the mood does. */
export const SAME_ACT_MS = 1500;

/** `{ name, direction, amount }` for the popup, or null when nothing moved. */
export function noticeFor(event, names = {}) {
    const delta = Number.isFinite(event?.delta) ? event.delta : Number(event?.to) - Number(event?.from);
    if (!event?.suspect || !Number.isInteger(delta) || delta === 0) return null;
    const spent = delta < 0 && /^ask\b/.test(String(event.why || ''));
    return { name: names[event.suspect] || event.suspect, direction: delta > 0 ? 'increased' : spent ? 'spent' : 'decreased', amount: Math.abs(delta) };
}

let stop = null; // the scene can start again in one page: one set of handlers, or every message shows twice

/** Start listening. `popup`, `later` and `now` are for tests. */
export function installInfluenceNotice({ dispatcher, win = window, popup = showInfluencePopup, later = (fn, ms) => setTimeout(fn, ms), now = () => Date.now() }) {
    stop?.();
    stop = null;
    if (!dispatcher?.on) return;
    const lostAt = new Map(); // suspect -> when their influence last fell
    const waiting = new Set(); // suspects whose mood message is about to show
    const onInfluence = (event) => {
        const notice = noticeFor(event, gateContextFor(event?.suspect, win)?.names);
        if (notice?.direction === 'decreased') lostAt.set(event.suspect, now());
        if (notice) popup(notice.name, notice.direction, notice.amount);
        const chat = win.MinigameFramework?.currentMinigame;
        chat?.ui?.refreshInfluence?.();
        chat?._askMenu?.refresh?.();
    };
    const onMood = (event) => {
        // 'new_call': a call starts again from the beginning, nobody was offended
        if (!(Number(event?.delta) < 0) || event.silent === true || event.reason === 'new_call') return;
        const ctx = [event.character, event.npcId].map((id) => gateContextFor(id, win)).find((c) => c?.speaker);
        const who = ctx?.speaker;
        if (!who || waiting.has(who) || !influenceFor(ctx.view, who)) return;
        const from = now();
        waiting.add(who);
        later(() => {
            waiting.delete(who);
            if ((lostAt.get(who) ?? -Infinity) >= from - SAME_ACT_MS) return;
            const name = ctx.names?.[who] || who;
            popup(name, 'decreased', null, fillString(ctx.strings.moodLower, { name }));
        }, SAME_ACT_MS);
    };
    dispatcher.on('clue_influence_changed', onInfluence);
    dispatcher.on('npc_influence_changed', onMood);
    stop = () => {
        dispatcher.off?.('clue_influence_changed', onInfluence);
        dispatcher.off?.('npc_influence_changed', onMood);
    };
}
