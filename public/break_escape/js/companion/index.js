/**
 * companion/index.js - entry for the play companion (dev only, the repo owner only).
 *
 * The server renders this module's script tag only when the companion gate passes for this
 * player on their own game (S1_CONTRACT.md); on every other page nothing here exists, the
 * import map included. Siblings are imported by relative path for that reason.
 *
 * Slice 1: the HUD button and drawer, feedback saved with context and a picture.
 * Slice 2b: when the tag carries say and outbox URLs, a chat with the guide: questions go to
 * the inbox, the guide's lines are polled from the outbox. With no guide listening a question
 * is saved as feedback instead, and the panel says so. No pause, no driving.
 * Slice 3: story beats (ids only) go to a listening guide unless the owner has turned guide
 * questions off (beats.js). Guide lines go through queue.js: they wait for a game voice to end,
 * questions also for a minigame to close, and the owner's On / Quiet / Off choice applies to
 * the guide's questions (asks), never to its replies.
 */
import { createPanel } from './panel.js';
import { createTransport, errorMessage, createPoller, createChatStore, startPoint, guideStatusText, isListening, backoffMs, UNREACHABLE_AFTER, UNREACHABLE_TEXT, proactiveOf } from './transport.js';
import { createBeatWatcher } from './beats.js';
import { buildContext, installErrorRing, noteDialogue, pictureAllowed, anyVoicePlaying } from './context.js';
import { createGuideQueue } from './queue.js';
import { takePicture } from './picture.js';

const DIALOGUE_POLL_MS = 1500;
const STATUS_POLL_MS = 30000;
export const REPLY_WAIT_S = 60;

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
    const { feedbackUrl, statusUrl, sayUrl, outboxUrl, beatUrl, settingUrl, cssUrl } = script.dataset;
    if (!feedbackUrl || !statusUrl) return null;
    const chat = !!(sayUrl && outboxUrl);

    installErrorRing(win);
    addStylesheet(doc, cssUrl);
    const transport = createTransport({ feedbackUrl, statusUrl, sayUrl, outboxUrl, beatUrl, settingUrl, fetchImpl, doc });
    const store = chat ? createChatStore(win, outboxUrl) : null;
    let guideAge = null;
    // The owner's setting for the guide's own questions: on, quiet or off (status, then the panel)
    let proactive = 'on';
    let poller = null;

    // Context and picture are taken when the drawer opens (where the player was when they
    // decided to comment), and again after each save for the next item.
    let snapshot = null;
    function capture() {
        const context = (() => { try { return buildContext(win); } catch (e) { return null; } })();
        const picture = pictureAllowed(win) ? takePicture(win).catch(() => null) : Promise.resolve(null);
        snapshot = { context, picture };
    }

    let panel = null;

    // A 404 from a save: the gate closed. Typed text is never thrown away.
    function offAfterSave(r) {
        if (!panel.field.value.trim()) { shutDown(); return { ok: false, message: errorMessage(r) }; }
        stopTimers();
        panel.setStatus(errorMessage(r));
        return { ok: false, message: 'Companion is off for this game. Your text is still here.' };
    }

    async function saveFeedback(kind, text) {
        if (!snapshot) capture();
        const { context, picture } = snapshot;
        const pic = await picture;
        const r = await transport.sendFeedback({ kind, text, context, picture: pic });
        if (r.status === 404) return offAfterSave(r);
        if (r.ok) { capture(); return { ok: true, n: r.n }; }
        return { ok: false, message: errorMessage(r) };
    }

    // "Guide is thinking (6s)" after a question, until a guide line comes or a minute passes
    let waiting = null;
    function stopWaiting() {
        if (waiting) win.clearInterval(waiting.timer);
        waiting = null;
        panel?.setThinking('');
    }
    function startWaiting(n) {
        stopWaiting();
        const since = Date.now();
        const show = () => {
            const s = Math.floor((Date.now() - since) / 1000);
            if (s < REPLY_WAIT_S) { panel.setThinking('Guide is thinking (' + s + 's)'); return; }
            win.clearInterval(waiting.timer);
            waiting = null;
            panel.setThinking('No reply in ' + REPLY_WAIT_S + 's. Your question is saved as #' + n + '.');
        };
        waiting = { timer: win.setInterval(show, 1000) };
        show();
    }

    async function ask(text) {
        if (!isListening(guideAge)) {
            const r = await saveFeedback(null, text);
            return r.ok ? { ok: true, n: r.n, message: 'No guide listening, so this was saved as feedback #' + r.n + '.' } : r;
        }
        if (!snapshot) capture();
        const r = await transport.sendSay({ text, context: snapshot.context });
        if (r.status === 404) return offAfterSave(r);
        if (!r.ok) return { ok: false, message: errorMessage(r) };
        capture();
        // The chat shows and keeps the server's masked copy only
        const said = r.text || null;
        if (said) store?.add({ who: 'you', text: said });
        if (r.listening === false) {
            setAge(null);
            return { ok: true, n: r.n, said, message: 'Saved as #' + r.n + '. The guide has stopped listening.' };
        }
        startWaiting(r.n);
        poller?.poke();
        return { ok: true, n: r.n, said, message: 'Sent.' };
    }

    async function submit({ mode, kind, text }) {
        // The owner is talking to the guide: questions held under Quiet come out now
        if (mode === 'ask') { queue?.release(); return ask(text); }
        return saveFeedback(kind, text);
    }

    // Guide lines wait here until nothing is in the way (queue.js)
    const queue = chat ? createGuideQueue({
        win,
        show: showGuideLine,
        voicePlaying: () => anyVoicePlaying(win),
        minigameOpen: () => !!win.MinigameFramework?.currentMinigame,
        setting: proactive,
        saved: store?.waiting,
        onChange: (w) => { store?.setWaiting(w); panel?.setHeld(queue?.heldCount ?? w.held.length); }
    }) : null;

    function showGuideLine({ kind, text }) {
        panel.addLine('guide', text);
        store?.add({ who: 'guide', text });
        if (kind !== 'ask' && !queue?.replyWaiting) panel.setThinking('');
    }

    // The owner's choice for guide questions. The page applies it at once; the server keeps it
    // (status after a reload, no beats written while off, send.rb refuses asks while off).
    let settingSeq = 0;
    function applySetting(v) {
        proactive = proactiveOf(v);
        panel?.setProactive(proactive);
        queue?.setSetting(proactive);
        panel?.setHeld(queue?.heldCount ?? 0);
    }
    const SETTING_SAID = {
        on: 'Guide questions on.',
        quiet: 'Guide questions wait until you tap them.',
        off: 'Guide questions off. The guide is not told what happens.'
    };
    let settingPosts = 0;
    // The status reply, less its setting when a save overlapped the request: it may hold the old value
    async function readStatus() {
        const seq = settingSeq;
        const busy = settingPosts > 0;
        const s = await transport.status();
        if (!s || (!busy && seq === settingSeq)) return s;
        const { proactive: old, ...rest } = s;
        return rest;
    }
    async function changeSetting(v) {
        if (!chat || stopped) return;
        const before = proactive;
        const mine = ++settingSeq;
        applySetting(v);
        settingPosts++;
        let r;
        try { r = await transport.sendSetting(proactive); } finally { settingPosts--; }
        if (mine !== settingSeq) return;
        if (r.status === 404) { offAfterPoll(); return; }
        if (r.ok) {
            applySetting(r.proactive ?? proactive);
            panel.showResult(SETTING_SAID[proactive], true);
            return;
        }
        applySetting(before);
        panel.showResult('Setting not saved (' + String(r.error || r.status).slice(0, 40) + ').', false);
    }

    panel = createPanel({ doc, win, onOpen: capture, onSubmit: submit, onSetting: changeSetting, onRelease: () => queue?.release(), chat });
    panel.setProactive(proactive);
    panel.setHeld(queue?.heldCount ?? 0);
    if (store) {
        for (const e of store.log) panel.addLine(e.who, e.text, { quiet: true });
    }

    function setAge(age) {
        guideAge = Number.isFinite(age) ? age : null;
        panel.setStatus(guideStatusText(guideAge));
        panel.setListening(isListening(guideAge));
    }

    function setListening(s) {
        if (!s) return;
        if ('proactive' in s) proactive = proactiveOf(s.proactive);
        if (chat) applySetting(proactive);
        if (!chat) { panel.setStatus(s.listening ? 'Guide listening.' : 'No guide listening: feedback still saves.'); return; }
        setAge(Number.isFinite(s.guide_age) ? s.guide_age : (s.listening ? 0 : null));
    }

    function onGuideLines(lines) {
        // A reply ends "Guide is thinking" when it arrives, shown or still waiting for a voice
        const reply = lines.some(l => (l.kind === 'say' && typeof l.text === 'string' && l.text) || (l.kind === 'handback' && typeof l.why === 'string' && l.why));
        if (reply) stopWaiting();
        queue.push(lines);
        if (reply && queue.replyWaiting) panel.setThinking('Reply after the voice line.');
    }

    function startPolling(s) {
        if (!chat || poller) return;
        const from = startPoint(store?.had ? store.after : null, s && Number.isInteger(s.outbox_seq) ? s.outbox_seq : (store?.after ?? undefined));
        poller = createPoller({
            transport, win, doc,
            after: from.after,
            minTime: from.minTime,
            onLines: onGuideLines,
            onAge: setAge,
            onAfter: (seq) => store?.setAfter(seq),
            onOff: () => offAfterPoll(),
            onUnreachable: () => panel.setStatus(UNREACHABLE_TEXT)
        });
        store?.setAfter(from.after);
        poller.start();
    }

    // A 404 from the poll: same rule as the first status check
    function offAfterPoll() {
        if (!panel.field.value.trim()) { shutDown(); return; }
        stopTimers();
        panel.setStatus(errorMessage({ error: 'off' }));
    }

    // Beats only with a chat, a guide listening and guide questions not off
    const beats = (chat && beatUrl) ? createBeatWatcher({
        win,
        send: (b) => transport.sendBeat(b),
        enabled: () => !stopped && !transport.off && isListening(guideAge) && proactive !== 'off'
    }) : null;

    // The last lines of a conversation, so an item left after it closes still has them
    const dialogueTimer = win.setInterval(() => {
        beats?.tick();
        try {
            if (!win.MinigameFramework?.currentMinigame) return;
            const s = win.__test?.minigame?.getState?.();
            if (s && (s.id === 'person-chat' || s.id === 'phone-chat')) noteDialogue(s.dialogue);
        } catch (e) { /* bridge not ready */ }
    }, DIALOGUE_POLL_MS);

    // With chat, the outbox poll carries the heartbeat age; without it, status every 30 s
    const statusTimer = chat ? null : win.setInterval(async () => setListening(await transport.status()), STATUS_POLL_MS);
    // With chat, status is still read every 30 s for the setting, which another tab may have changed
    const settingTimer = chat ? win.setInterval(async () => {
        const s = await readStatus();
        if (stopped || !s || !('proactive' in s)) return;
        if (proactiveOf(s.proactive) !== proactive) applySetting(s.proactive);
    }, STATUS_POLL_MS) : null;
    // With chat, polling needs the status reply's outbox_seq to know where to start, so a failed
    // first status is asked again, with the poller's back-off
    let statusRetry = null;
    let statusFailures = 0;
    let stopped = false;
    function firstStatus() {
        readStatus().then((s) => {
            if (stopped) return;
            if (transport.off) {
                if (!panel.field.value.trim()) { shutDown(); return; }
                stopTimers();
                panel.setStatus(errorMessage({ error: 'off' }));
                return;
            }
            if (!s && chat) {
                statusFailures++;
                if (statusFailures >= UNREACHABLE_AFTER) panel.setStatus(UNREACHABLE_TEXT);
                statusRetry = win.setTimeout(firstStatus, backoffMs(statusFailures));
                return;
            }
            setListening(s);
            startPolling(s);
        });
    }
    firstStatus();

    function stopTimers() {
        stopped = true;
        if (statusRetry !== null) win.clearTimeout(statusRetry);
        win.clearInterval(dialogueTimer);
        if (statusTimer !== null) win.clearInterval(statusTimer);
        if (settingTimer !== null) win.clearInterval(settingTimer);
        poller?.stop();
        queue?.stop();
        stopWaiting();
    }

    function shutDown() {
        stopTimers();
        panel?.destroy();
        doc.getElementById('be-companion-css')?.remove();
        win.__beCompanion = null;
    }

    win.__beCompanion = { panel, transport, shutDown, queue, get poller() { return poller; } };
    return win.__beCompanion;
}

if (typeof document !== 'undefined' && document.getElementById?.('be-companion-script')) {
    startCompanion();
}
