/**
 * test-bridge/pick-lock.js: window.__test.pickLock(target?, opts?).
 *
 * One call that gets a lock opened by the bridge's one documented lockpicking exception
 * (minigames.js completeLockpick: the minigame's own complete(true), after the player is
 * checked to carry a pick kit), without the caller having to open the minigame, switch from
 * key mode, and watch for the unlock themselves. It exists because the `lock` playtest command
 * cannot drive a pin lock (the pins are pixels), which stopped the eh_lodge cloakroom run.
 *
 * What it does, in order:
 *   1. No lockpicking minigame open and a `target` given: interact(target) (walks up as
 *      interact does) and waits for the lockpicking minigame to open.
 *      No minigame open and no target: fails 'no-active-minigame'.
 *   2. A different minigame open: fails 'not-the-lockpicking-minigame' (nothing is closed).
 *   3. Open in key mode: presses the minigame's own "Switch to Lockpicking" button.
 *   4. Registers a wait for the unlock event (door_unlocked for a door lock, item_unlocked
 *      for an object), then completeLockpick({ reason }).
 *   5. Waits for that event and for the minigame to close.
 *
 * Never sets a lock open directly: the unlock, the server notice, objectives and watchers all
 * run exactly as for a real pick. Report the step as PASS (assisted), as completeLockpick says.
 *
 * Result: { ok: true, assisted: true, kind: 'door'|'item', unlocked: <event data>, closed }
 * or { ok: false, reason, ...detail }. Reasons: no-active-minigame, interact-failed,
 * lockpicking-never-opened, not-the-lockpicking-minigame, no-lockpick-in-inventory,
 * lock-is-in-key-mode (switch button missing), unlock-event-timeout, plus completeLockpick's own.
 * It never throws.
 */

const fail = (reason, extra = {}) => ({ ok: false, reason, ...extra });

/**
 * deps (injected so a node test can drive it): interact(id), active() (the open minigame
 * object or null), summary() (activeMinigameSummary), complete(opts) (completeLockpick),
 * waitForMinigame(id, opts), waitForEvent(name, opts), waitUntil(fn, opts), sleepFrames(n),
 * clickSwitch() (returns true when it pressed the switch button).
 */
export async function pickLock(deps, target = null, { timeoutMs = 15000, reason = 'dexterity minigame not machine-playable' } = {}) {
    try {
        let mg = deps.active();
        if (!mg) {
            if (!target) return fail('no-active-minigame');
            const clicked = await deps.interact(target);
            if (clicked && clicked.ok === false && !deps.active()) {
                return fail('interact-failed', { target, interact: clicked });
            }
            const opened = await deps.waitForMinigame('lockpicking', { timeoutMs: Math.min(timeoutMs, 6000) });
            if (!opened.ok) {
                // An NPC who sees the pick opens person-chat instead of the lockpick (catchLockpickInView): name it, so a catch is not read as a broken lock.
                const active = deps.summary();
                const caught = /^person-chat/.test(active?.id || '');
                return fail(caught ? 'caught-in-view' : 'lockpicking-never-opened', { target, interact: clicked ?? null, active });
            }
            mg = deps.active();
        }

        const state = typeof mg.getTestState === 'function' ? mg.getTestState() : {};
        if (!state.nestedCanvas || typeof mg.keyMode === 'undefined') {
            return fail('not-the-lockpicking-minigame', { active: deps.summary() });
        }

        if (mg.keyMode) {
            const pressed = deps.clickSwitch();
            if (!pressed) return fail('lock-is-in-key-mode', { hint: 'No "Switch to Lockpicking" button: no kit, or the lock is key-only.' });
            await deps.sleepFrames(4);
            if (mg.keyMode) return fail('lock-is-in-key-mode', { hint: 'Switch pressed but the minigame stayed in key mode.' });
        }

        const isDoor = !!mg.params?.lockable?.doorProperties;
        const eventName = isDoor ? 'door_unlocked' : 'item_unlocked';
        // Listen before completing: the event can fire inside complete().
        const unlockWait = deps.waitForEvent(eventName, { timeoutMs });

        const done = await deps.complete({ reason });
        if (!done || done.ok === false) {
            // Nothing will fire: let the listener time out quietly rather than leave it dangling.
            unlockWait.catch(() => {});
            return done || fail('complete-failed');
        }

        const ev = await unlockWait;
        if (!ev.ok) return fail('unlock-event-timeout', { event: eventName, lockable: done.lockable ?? null });
        const closed = await deps.waitUntil(() => !deps.active(), { timeoutMs: 4000, label: 'lockpick-closed' });
        return { ok: true, assisted: true, kind: isDoor ? 'door' : 'item', event: eventName, unlocked: ev.data ?? null,
            lockable: done.lockable ?? null, closed: !!closed.ok };
    } catch (err) {
        return fail('pick-lock-threw', { error: String(err && err.message || err) });
    }
}
