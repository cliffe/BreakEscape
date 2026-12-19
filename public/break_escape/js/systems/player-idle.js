/**
 * "Is the player busy?" in one place, so the debrief's launch (deduction-runtime.js) and a doom threshold's
 * confirm_action (doom-bar.js, doom/CONTRACT.md section 8) wait on the same thing.
 *
 * Busy means: a minigame (a conversation is one) is open, the BondVisualiser is open, the ending-check
 * overlay is up, a delayed NPC mapping is pending, or the player is knocked out. With `confirms`, an open
 * gameConfirm (an EP1 first-punch confirm, another confirm_action) counts too; with `fights`, so does a
 * first-punch confirm or verdict request that has not settled (window.deductionRuntime.fightBusy). With `combat`, a fight in progress counts: a hostile NPC within its
 * attack range of the player, a chaser closing in, or a hit on the player in the last few seconds.
 * With `ignoreDelayed`, a pending delayed NPC mapping does not count (only a debrief released from the scenario's
 * holdDebriefUntil asks for this, deduction-runtime.js openDebrief; everything else on the list still counts).
 * Pure reads of window; nothing is written or listened to.
 */
export const ENDING_CHECK_ID = 'ending-check-overlay'; // systems/ending-check.js ENDING_CHECK_ID

export function playerBusy({ minigame = null, confirms = false, fights = false, combat = false, ignoreDelayed = false } = {}) {
    if (minigame) return true;
    const w = typeof window !== 'undefined' ? window : {};
    try { if (w.BondVisualiser?.isOpen?.() === true) return true; } catch (e) { /* treat as closed */ }
    if (typeof document !== 'undefined' && typeof document.getElementById === 'function' && document.getElementById(ENDING_CHECK_ID)) return true;
    const delayed = ignoreDelayed ? null : w.npcManager?._delayedMappings;
    if (delayed && typeof delayed.values === 'function') {
        for (const inner of delayed.values()) if (inner && inner.size > 0) return true;
    }
    try { if (w.playerIsKnockedOut?.() === true) return true; } catch (e) { /* not knocked out */ }
    if (confirms) { try { if (w.gameConfirmOpen?.() === true) return true; } catch (e) { /* treat as closed */ } }
    if (fights) { try { if (w.deductionRuntime?.fightBusy?.() === true) return true; } catch (e) { /* treat as idle */ } }
    // A hostile NPC within attack range, or a hit in the last few seconds (player-damage-interrupt.js playerInFight)
    if (combat) { try { if (w.playerInFight?.() === true) return true; } catch (e) { /* treat as calm */ } }
    return false;
}
