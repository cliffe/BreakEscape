/**
 * Mythos, cast in the room (tmp/handover/release-0401 ASSISTANT_DESIGN.md): the armed mode.
 * The run, the tokens and the setting are systems/mythos-run.js, handed in here as `api`
 * ({ mythosConfig, mythosReach, mythosOpen }). Nothing here touches a network.
 */

export const ARMED_CLASS = 'mythos-armed';

export function installMythosCast({ api, w = window, doc = document, onChange = () => {} }) {
    let armed = false;

    function changed() {
        doc.body.classList.toggle(ARMED_CLASS, armed);
        onChange(armed);
    }

    const handle = {
        armed: () => armed,
        arm() {
            if (armed || !api.mythosConfig()) return;
            armed = true;
            w.playerGun?.holster?.();
            changed();
        },
        disarm() {
            if (!armed) return;
            armed = false;
            changed();
        },
        toggle() { if (armed) handle.disarm(); else handle.arm(); },
        destroy() {
            handle.disarm();
            doc.removeEventListener('keydown', onKey, true);
        }
    };

    function onKey(e) {
        if (e.key !== 'Escape' || !armed || w.MinigameFramework?.currentMinigame) return;
        e.preventDefault();
        e.stopPropagation();
        handle.disarm();
    }
    doc.addEventListener('keydown', onKey, true);

    w.mythosCast = handle;
    return handle;
}
