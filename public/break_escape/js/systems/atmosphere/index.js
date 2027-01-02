/**
 * Atmosphere effects (EH2 slice A1): installs window.atmosphere and wires the player's Settings to it.
 * main.js imports this once; no engine file imports it (they use window.atmosphere?.x, so harnesses are untouched).
 *
 *   window.atmosphere.update(time, delta, visibleRooms?)   core/game.js, after the lighting block, outside its if
 *   window.atmosphere.listEffects(scenario?)               Settings rows (only effects with a build function)
 *   window.atmosphere.gradeAllowed() / flamesAllowed()     the existing things the player's level gates (GATED_EXISTING)
 *
 * The player's level (full, reduced, off) and per-effect switches live in ui/display-settings.js and always win.
 * Besides the registry's own work, this file flips the two existing things the level gates, live:
 *   - the scenario colour grade (re-run initColorGrade once, which adds or removes it), and
 *   - prop flame animations (pause, or resume, every sprite carrying _animBaseKey).
 * It never touches glow, room emitters, their light-map stamps, panels or the lantern: lighting.js reads the level
 * itself and holds those steady at Off.
 */
import { registry, GATED_EXISTING, activeSceneOf } from './registry.js';
import { getDisplaySettings } from '../../ui/display-settings.js';
import { animKey, PROP_ANIMATIONS } from '../prop-animations.js';
import './shadows.js';
import './vignette.js';
import './falloff.js';
import './fog-parallax.js';
import './dust.js';
import './water-lap.js';
import './rain.js';
import './lightning.js';
import './window-rain.js';
import './window-light.js';
import './screen-light.js';
import './steam.js';
import './cold-breath.js';
import './room-grade.js';
import './attack-map.js';
import './probe.js';

const activeScene = () => activeSceneOf(window);

/**
 * Pause or resume every flame animation in the loaded rooms. Pause holds the current frame. A sprite set up
 * while flames were off starts on a random frame (as applyPropAnimation does), so the candles are not in step.
 */
export function setFlamesRunning(run, rooms = window.rooms, random = Math.random) {
    for (const room of Object.values(rooms || {})) {
        for (const sprite of Object.values(room?.objects || {})) {
            const base = sprite?._animBaseKey;
            const anims = sprite?.anims;
            if (!base || !anims) continue;
            try {
                if (!run) { if (anims.isPlaying) anims.pause(); continue; }
                if (anims.isPaused) anims.resume();
                else if (!anims.isPlaying && sprite.scene?.anims?.exists?.(animKey(base))) {
                    const frames = PROP_ANIMATIONS[base]?.frames || 1;
                    anims.play({ key: animKey(base), startFrame: Math.floor(random() * frames) % frames });
                }
            } catch (e) { /* sprite destroyed mid-walk */ }
        }
    }
}

let seenGrade = null;
let seenFlames = null;

/** Re-apply what the level gates, but only for the things whose answer changed. */
function applyExistingGates() {
    const grade = registry.gradeAllowed();
    const flames = registry.flamesAllowed();
    if (grade !== seenGrade) {
        seenGrade = grade;
        window.initColorGrade?.(activeScene(), window.gameScenario);
    }
    if (flames !== seenFlames) {
        const first = seenFlames === null;
        seenFlames = flames;
        if (!first) setFlamesRunning(flames);
    }
}

registry.gradeAllowed = () => registry.effectiveLevel() !== 'off';
registry.flamesAllowed = () => registry.effectiveLevel() === 'full';
registry.GATED_EXISTING = GATED_EXISTING;
registry.setFlamesRunning = setFlamesRunning;

registry.applySettings(getDisplaySettings());
seenGrade = registry.gradeAllowed();
seenFlames = registry.flamesAllowed();

registry.onChange(() => {
    applyExistingGates();
    window.dispatchEvent(new CustomEvent('be:atmosphere-changed'));
});

// applySettings batches a change into one onChange (the gates and be:atmosphere-changed run once); an event that
// changes nothing here (HUD size, theme) runs nothing.
window.addEventListener('be:display-settings-changed', (e) => {
    registry.applySettings(e.detail || getDisplaySettings());
    registry.redraw();
});

window.atmosphere = registry;
