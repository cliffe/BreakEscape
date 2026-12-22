/**
 * companion/index.js - entry for the play companion (dev only, the repo owner only).
 *
 * The server renders this module's script tag only when the companion gate passes for this
 * player on their own game (S1_CONTRACT.md); on every other page nothing here exists, the
 * import map included. Siblings are imported by relative path for that reason.
 *
 * Slice 1: the HUD button and drawer, feedback saved with context and a picture. No pause,
 * no guide chat, no driving.
 */
import { createPanel } from './panel.js';
import { createTransport, errorMessage } from './transport.js';
import { buildContext, installErrorRing, noteDialogue, pictureAllowed } from './context.js';
import { takePicture } from './picture.js';

const DIALOGUE_POLL_MS = 1500;
const STATUS_POLL_MS = 30000;

function addStylesheet(doc, href) {
    if (!href || doc.getElementById('be-companion-css')) return;
    const link = doc.createElement('link');
    link.id = 'be-companion-css';
    link.rel = 'stylesheet';
    link.href = href;
    doc.head.append(link);
}

export function startCompanion({ doc = document, win = window, tag = null, fetchImpl = null } = {}) {
    const script = tag || doc.getElementById('be-companion-script');
    if (!script || win.__beCompanion) return null;
    const { feedbackUrl, statusUrl, cssUrl } = script.dataset;
    if (!feedbackUrl || !statusUrl) return null;

    installErrorRing(win);
    addStylesheet(doc, cssUrl);
    const transport = createTransport({ feedbackUrl, statusUrl, fetchImpl, doc });

    // Context and picture are taken when the drawer opens (where the player was when they
    // decided to comment), and again after each save for the next item.
    let snapshot = null;
    function capture() {
        const context = (() => { try { return buildContext(win); } catch (e) { return null; } })();
        const picture = pictureAllowed(win) ? takePicture(win).catch(() => null) : Promise.resolve(null);
        snapshot = { context, picture };
    }

    let panel = null;
    async function submit({ kind, text }) {
        if (!snapshot) capture();
        const { context, picture } = snapshot;
        const pic = await picture;
        const r = await transport.sendFeedback({ kind, text, context, picture: pic });
        if (r.status === 404) {
            if (!panel.field.value.trim()) { shutDown(); return { ok: false, message: errorMessage(r) }; }
            // Typed text is never thrown away: stop talking to the server, keep the drawer
            stopTimers();
            panel.setStatus(errorMessage(r));
            return { ok: false, message: 'Companion is off for this game. Your text is still here.' };
        }
        if (r.ok) { capture(); return { ok: true, n: r.n }; }
        return { ok: false, message: errorMessage(r) };
    }

    panel = createPanel({ doc, win, onOpen: capture, onSubmit: submit });

    function setListening(s) {
        if (!s) return;
        panel.setStatus(s.listening ? 'Guide listening.' : 'No guide listening: feedback still saves.');
    }

    // The last lines of a conversation, so an item left after it closes still has them
    const dialogueTimer = win.setInterval(() => {
        try {
            if (!win.MinigameFramework?.currentMinigame) return;
            const s = win.__test?.minigame?.getState?.();
            if (s && (s.id === 'person-chat' || s.id === 'phone-chat')) noteDialogue(s.dialogue);
        } catch (e) { /* bridge not ready */ }
    }, DIALOGUE_POLL_MS);

    const statusTimer = win.setInterval(async () => setListening(await transport.status()), STATUS_POLL_MS);
    transport.status().then((s) => {
        if (!transport.off) { setListening(s); return; }
        if (!panel.field.value.trim()) { shutDown(); return; }
        stopTimers();
        panel.setStatus(errorMessage({ error: 'off' }));
    });

    function stopTimers() {
        win.clearInterval(dialogueTimer);
        win.clearInterval(statusTimer);
    }

    function shutDown() {
        stopTimers();
        panel?.destroy();
        doc.getElementById('be-companion-css')?.remove();
        win.__beCompanion = null;
    }

    win.__beCompanion = { panel, transport, shutDown };
    return win.__beCompanion;
}

if (typeof document !== 'undefined' && document.getElementById?.('be-companion-script')) {
    startCompanion();
}
