/**
 * Influence changed in play: "+1 Influence: Colin", and the open chat's number and greyed choices follow.
 *
 * Listens for `clue_influence_changed` ({ suspect, from, to, delta, why? }), which the deduction runtime fires after
 * its view has the new number and never on loading. `why` starting "ask" is influence spent on an answer: shown in
 * its own colour, because nobody was offended. Without `why` a fall reads as a loss.
 *
 * @module influence-notice
 */
import { gateContextFor } from '../minigames/helpers/choice-gate.js';
import { showInfluencePopup } from '../minigames/helpers/chat-helpers.js';

/** `{ name, direction, amount }` for the popup, or null when nothing moved. */
export function noticeFor(event, names = {}) {
    const delta = Number.isFinite(event?.delta) ? event.delta : Number(event?.to) - Number(event?.from);
    if (!event?.suspect || !Number.isInteger(delta) || delta === 0) return null;
    const spent = delta < 0 && /^ask\b/.test(String(event.why || ''));
    return { name: names[event.suspect] || event.suspect, direction: delta > 0 ? 'increased' : spent ? 'spent' : 'decreased', amount: Math.abs(delta) };
}

/** Start listening. `popup` is for tests. */
export function installInfluenceNotice({ dispatcher, win = window, popup = showInfluencePopup }) {
    if (!dispatcher?.on) return;
    dispatcher.on('clue_influence_changed', (event) => {
        const notice = noticeFor(event, gateContextFor(event?.suspect, win)?.names);
        if (notice) popup(notice.name, notice.direction, notice.amount);
        win.MinigameFramework?.currentMinigame?.ui?.refreshInfluence?.();
    });
}
