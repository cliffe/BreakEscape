/**
 * The A1 test effect: one small magenta marker in the top-left corner of every room the registry builds it for,
 * pulsing with the shared 30 Hz update. It exists to prove the lifecycle (build per visible room, destroy when a
 * room leaves the set or the player switches it off, texture and sprite gone) in test_atmosphere_fx. A scenario
 * turns it on with atmosphere.probe, and Settings lists it only there. window.__atmoProbe counts calls for proofs.
 */
import { registerEffect } from './registry.js';
import { LIGHT_DEPTH } from '../../utils/constants.js';

const SIZE = 12;

function counters() {
    if (typeof window === 'undefined') return { builds: 0, updates: 0, destroys: 0 };
    return window.__atmoProbe || (window.__atmoProbe = { builds: 0, updates: 0, destroys: 0 });
}

registerEffect('probe', {
    label: 'Test marker',
    cheap: false,
    build(roomId, cfg, ctx) {
        const scene = ctx.scene;
        const room = window.rooms?.[roomId];
        if (!scene || !room?.position) return null;
        const key = ctx.trackTexture(`atmo_probe_${roomId}`);
        if (!scene.textures.exists(key)) {
            const tex = scene.textures.createCanvas(key, SIZE, SIZE);
            const g = tex.getContext();
            g.fillStyle = '#ffffff';
            g.fillRect(0, 0, SIZE, SIZE);
            g.fillStyle = '#ff00ff';
            g.fillRect(2, 2, SIZE - 4, SIZE - 4);
            tex.refresh();
        }
        const img = scene.add.image(room.position.x + 8, room.position.y + 8, key).setOrigin(0, 0).setDepth(LIGHT_DEPTH + 50);
        ctx.track(img);
        counters().builds++;
        return { img };
    },
    update(time, dt, rooms) {
        counters().updates++;
        for (const { state } of rooms.values()) state?.img?.setAlpha(0.65 + 0.35 * Math.sin(time / 400));
    },
    destroy() { counters().destroys++; },
});
