/**
 * companion/panel.js - the drawer, its HUD button and keyboard isolation.
 *
 * Slice 2b: a short chat (guide lines and the owner's own), and one choice above the field:
 * "Ask guide" or "Feedback". Chips belong to feedback. While no guide is listening the action
 * button reads "Save" in both. A guide line that arrives while the
 * drawer is closed marks the button as unread; it never opens the drawer by itself.
 *
 * Slice 3: a row "Questions: On / Quiet / Off" for the guide's own questions (queue.js), and a
 * "Questions waiting (n)" button while Quiet holds some. `onSetting(value)` and `onRelease()`
 * do the work; the panel only shows the choice it is given with setProactive and setHeld.
 *
 * Slice 4: with `drive`, a badge saying who is playing, a "Take back" button and a "Let the
 * guide play" row. `onHandOver(goalType)` and `onTakeBack()` do the work; setDrive() draws the
 * state. While this tab's guide is playing, opening the drawer releases no walking.
 *
 * Plain DOM, built with createElement; every string from the server or the player goes in
 * with textContent. The drawer never pauses the game and never closes or changes a minigame
 * under it (review T9).
 *
 * Keys (review T3): one window capture listener for keydown, keyup and keypress, added when
 * the panel is created. Window capture runs before the game's document listeners and before
 * Phaser's window listener, so a key whose target is inside the open drawer is stopped there:
 * the game never sees it, and Esc closes only the drawer. F8 toggles from anywhere. With the
 * drawer closed nothing is stopped except F8.
 *
 * Walking: opening the drawer outside a minigame cancels a tap-to-walk and releases held walk
 * keys. The release is one marked synthetic keyup on the field: it reaches the player's
 * document listener (core/player.js drops every held key for a key aimed at a text field)
 * and is stopped on document before Phaser's window listener sees it.
 *
 * Focus: the game's canvas cancels mousedown, so a press there leaves focus where it was and
 * the field would go on taking the game's keys. A press outside the panel therefore blurs
 * whatever the drawer has focused, and a minigame or conversation that opens while the field
 * is focused and empty takes the focus from it. Unsent text keeps the field focused.
 */
export const CHIPS = [
    ['bug', 'Bug'], ['confusing', 'Confusing'], ['boring', 'Boring'],
    ['looks_wrong', 'Looks wrong'], ['great', 'Great'], ['idea', 'Idea']
];

const KEY_EVENTS = ['keydown', 'keyup', 'keypress'];
const POINTER_EVENTS = ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'click', 'dblclick', 'wheel', 'contextmenu'];

function el(doc, tag, attrs = {}, text = null) {
    const node = doc.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
        if (k === 'className') node.className = v;
        else node.setAttribute(k, v);
    }
    if (text !== null) node.textContent = text;
    return node;
}

/**
 * Builds the button and drawer and appends them to body.
 * `onOpen()` runs before the drawer is shown (the picture is taken there).
 * `onSubmit({ mode, kind, text })` resolves to { ok, n, message?, said? } or { ok:false, message };
 * `said` is the line to add to the chat as the owner's.
 */
export const CHAT_MAX = 40;
export const MODES = { ask: 'ask', feedback: 'feedback' };
/** The guide-questions choice: value, label, what it does (button title). */
export const SETTINGS = [
    ['on', 'On', 'The guide may ask you about the game as you play.'],
    ['quiet', 'Quiet', 'Guide questions wait until you tap them.'],
    ['off', 'Off', 'No guide questions. The guide is not told what happens in the game.']
];
/** Slice 4a's one goal. */
export const GOALS = [['next_conversation', 'Next conversation']];
/** The driver badge per view: this player, the guide in this tab, the guide in another. */
export const BADGES = {
    you: "You're playing",
    waiting: 'Waiting for the guide',
    here: 'Guide is playing: next conversation',
    elsewhere: 'Guide is playing in another window'
};
/** The HUD button's short form. */
const MARKS = { you: '', here: 'Playing', elsewhere: 'Other tab' };
/** How far above the end, in pixels, still counts as reading the newest line. */
const NEAR_BOTTOM_PX = 24;
/** How often a focused field looks for a newly opened minigame. */
export const MINIGAME_CHECK_MS = 100;

export function createPanel({ doc = globalThis.document, win = globalThis.window, onOpen = () => {}, onSubmit = async () => ({ ok: false, message: 'Not ready.' }), onSetting = () => {}, onRelease = () => {}, chat: withChat = false, drive: withDrive = false, onHandOver = () => {}, onTakeBack = () => {} } = {}) {
    const passThrough = new WeakSet();
    let open = false;
    let kind = null;
    let mode = withChat ? MODES.ask : MODES.feedback;
    let unread = 0;
    let sending = false;
    let listening = false;
    // Whether the chat stays at its newest line: false once the owner scrolls up
    let follow = true;
    let prevFocus = null;
    let view = 'you';
    let badgeText = BADGES.you;

    const button = el(doc, 'button', { type: 'button', id: 'be-companion-button', className: 'be-companion-button', 'aria-label': 'Guide panel (F8)', title: 'Guide (F8)' });
    const buttonLabel = el(doc, 'span', {}, 'Guide');
    const badge = el(doc, 'span', { className: 'be-companion-badge', hidden: '' }, '');
    const mark = el(doc, 'span', { className: 'be-companion-mark', hidden: '' }, '');
    button.append(buttonLabel, badge, mark);

    const root = el(doc, 'aside', { id: 'be-companion-panel', className: 'be-companion-panel', role: 'dialog', 'aria-label': withChat ? 'Guide' : 'Feedback', hidden: '' });
    const header = el(doc, 'div', { className: 'be-companion-header' });
    const title = el(doc, 'span', { className: 'be-companion-title' }, withChat ? 'Guide (F8)' : 'Feedback (F8)');
    const more = el(doc, 'button', { type: 'button', className: 'be-companion-more' }, 'Write more');
    const close = el(doc, 'button', { type: 'button', className: 'be-companion-close', 'aria-label': 'Close' }, 'X');
    header.append(title, more, close);

    const status = el(doc, 'p', { className: 'be-companion-status' }, '');
    const chatList = el(doc, 'ol', { className: 'be-companion-chat', role: 'log', 'aria-live': 'polite', 'aria-label': 'Chat with the guide' });
    const thinking = el(doc, 'p', { className: 'be-companion-thinking', hidden: '' }, '');
    const modes = el(doc, 'div', { className: 'be-companion-modes', role: 'group', 'aria-label': 'Send as' });
    const askMode = el(doc, 'button', { type: 'button', className: 'be-companion-mode', 'data-mode': MODES.ask, 'aria-pressed': 'true' }, 'Ask guide');
    const fbMode = el(doc, 'button', { type: 'button', className: 'be-companion-mode', 'data-mode': MODES.feedback, 'aria-pressed': 'false' }, 'Feedback');
    modes.append(askMode, fbMode);
    const proactiveRow = el(doc, 'div', { className: 'be-companion-proactive', role: 'group', 'aria-label': 'Guide questions' });
    const proactiveLabel = el(doc, 'span', { className: 'be-companion-proactive-label' }, 'Questions:');
    const settingButtons = SETTINGS.map(([v, label, what]) => el(doc, 'button', { type: 'button', className: 'be-companion-setting', 'data-setting': v, 'aria-pressed': v === 'on' ? 'true' : 'false', title: what }, label));
    proactiveRow.append(proactiveLabel, ...settingButtons);
    const heldButton = el(doc, 'button', { type: 'button', className: 'be-companion-held', hidden: '' }, '');
    // Says the waiting count to a screen reader. Always in the page: a region that appears with its text is often missed
    const heldSay = el(doc, 'span', { className: 'be-companion-held-say', 'aria-live': 'polite' }, '');
    const chips = el(doc, 'div', { className: 'be-companion-chips', role: 'group', 'aria-label': 'Kind' });
    const chipButtons = CHIPS.map(([k, label]) => {
        const b = el(doc, 'button', { type: 'button', className: 'be-companion-chip', 'data-kind': k, 'aria-pressed': 'false' }, label);
        chips.append(b);
        return b;
    });
    const field = el(doc, 'textarea', { className: 'be-companion-field', rows: '3', maxlength: '2000', 'aria-label': 'Feedback text', placeholder: 'What did you notice?' });
    const hint = el(doc, 'p', { className: 'be-companion-hint' }, 'Enter saves. Shift+Enter for a new line. Esc closes.');
    const actions = el(doc, 'div', { className: 'be-companion-actions' });
    const save = el(doc, 'button', { type: 'button', className: 'be-companion-save' }, 'Save');
    actions.append(save);
    const result = el(doc, 'p', { className: 'be-companion-result', role: 'status', 'aria-live': 'polite' }, '');
    const driverRow = el(doc, 'div', { className: 'be-companion-drive' });
    const driverText = el(doc, 'p', { className: 'be-companion-driver', role: 'status', 'aria-live': 'polite' }, BADGES.you);
    const takeButton = el(doc, 'button', { type: 'button', className: 'be-companion-takeback', hidden: '' }, 'Take back');
    driverRow.append(driverText, takeButton);
    const handRow = el(doc, 'div', { className: 'be-companion-handover', role: 'group', 'aria-label': 'Let the guide play' });
    const handLabel = el(doc, 'span', { className: 'be-companion-handover-label' }, 'Let the guide play');
    const goal = el(doc, 'select', { className: 'be-companion-goal', 'aria-label': 'Goal' });
    for (const [v, label] of GOALS) goal.append(el(doc, 'option', { value: v }, label));
    const handButton = el(doc, 'button', { type: 'button', className: 'be-companion-hand', disabled: '' }, 'Hand over');
    const handNote = el(doc, 'p', { className: 'be-companion-handover-note', hidden: '' }, '');
    handRow.append(handLabel, goal, handButton, handNote);
    const driveParts = withDrive ? [driverRow, handRow] : [];

    if (withChat) root.append(header, ...driveParts, status, proactiveRow, chatList, heldButton, heldSay, thinking, modes, chips, field, hint, actions, result);
    else root.append(header, status, chips, field, hint, actions, result);

    const narrow = () => !!win?.matchMedia?.('(max-width: 600px)')?.matches;

    function setKind(k) {
        kind = k;
        for (const b of chipButtons) b.setAttribute('aria-pressed', b.dataset.kind === k ? 'true' : 'false');
    }

    function setMode(m) {
        if (!withChat) return;
        mode = m === MODES.feedback ? MODES.feedback : MODES.ask;
        askMode.setAttribute('aria-pressed', mode === MODES.ask ? 'true' : 'false');
        fbMode.setAttribute('aria-pressed', mode === MODES.feedback ? 'true' : 'false');
        chips.hidden = mode !== MODES.feedback;
        if (mode === MODES.ask) setKind(null);
        field.setAttribute('placeholder', mode === MODES.ask ? 'Ask the guide' : 'What did you notice?');
        field.setAttribute('aria-label', mode === MODES.ask ? 'Question for the guide' : 'Feedback text');
        labelSave();
    }

    function labelSave() {
        const text = mode === MODES.ask && listening ? 'Ask' : 'Save';
        if (save.textContent !== text) save.textContent = text;
        const enter = withChat && mode === MODES.ask ? 'asks' : 'saves';
        const said = 'Enter ' + enter + '. Shift+Enter for a new line. Esc closes.';
        if (hint.textContent !== said) hint.textContent = said;
    }

    const isStrip = () => root.classList.contains('be-companion--strip');
    const nearBottom = () => chatList.scrollHeight - chatList.scrollTop - chatList.clientHeight <= NEAR_BOTTOM_PX;
    function keepAtEnd() {
        if (follow && !isStrip()) chatList.scrollTop = chatList.scrollHeight;
    }

    function setUnread(n) {
        unread = n;
        badge.hidden = n === 0;
        badge.textContent = n === 0 ? '' : String(Math.min(n, 9));
        button.classList.toggle('be-companion-button--unread', n > 0);
        labelButton();
    }

    function labelButton() {
        button.setAttribute('aria-label', 'Guide panel (F8)' + (unread > 0 ? ', ' + unread + ' new' : '') + (view === 'you' ? '' : '. ' + badgeText));
    }

    /**
     * Who is playing. `view`: 'you', 'here' or 'elsewhere'; `takeBack` shows the button;
     * `handOver` shows the row; `blocked` is why "Hand over" is disabled, or null; `waiting`
     * (view 'here' only) says no cmd line has arrived yet.
     */
    function setDrive({ view: v = 'you', takeBack = false, handOver = true, blocked = null, waiting = false } = {}) {
        if (!withDrive) return;
        view = Object.prototype.hasOwnProperty.call(BADGES, v) ? v : 'you';
        // Changed text only: the badge is a live region
        badgeText = view === 'here' && waiting ? BADGES.waiting : BADGES[view];
        if (driverText.textContent !== badgeText) driverText.textContent = badgeText;
        driverText.classList.toggle('be-companion-driver--guide', view !== 'you');
        if (mark.textContent !== MARKS[view]) mark.textContent = MARKS[view];
        mark.hidden = view === 'you';
        button.classList.toggle('be-companion-button--driving', view !== 'you');
        labelButton();
        takeButton.hidden = !takeBack;
        handRow.hidden = !handOver;
        handButton.disabled = blocked !== null;
        if (handNote.textContent !== (blocked || '')) handNote.textContent = blocked || '';
        handNote.hidden = !blocked;
        doc.getElementById('game-container')?.classList.toggle('be-companion-driven', view === 'here');
    }

    /** A drawer button never keeps the focus past its press: the owner's next key is for the game. */
    function dropFocus() {
        prevFocus = null;
        if (root.contains(doc.activeElement)) doc.activeElement.blur();
    }

    /** One chat line, as text only. who: 'guide' or 'you'. */
    function addLine(who, text, { quiet = false } = {}) {
        const li = el(doc, 'li', { className: 'be-companion-line be-companion-line--' + (who === 'guide' ? 'guide' : 'you') });
        li.append(el(doc, 'span', { className: 'be-companion-who' }, who === 'guide' ? 'Guide: ' : 'You: '), el(doc, 'span', { className: 'be-companion-text' }, String(text)));
        // Measured before the line goes in; a closed drawer or the strip has nothing to measure
        if (open && !isStrip()) follow = nearBottom();
        if (who !== 'guide') follow = true;
        chatList.append(li);
        while (chatList.children.length > CHAT_MAX) chatList.firstElementChild.remove();
        // The strip shows the start of the newest line
        if (isStrip()) chatList.scrollTop = 0;
        else keepAtEnd();
        // An open drawer shows it (the phone strip shows the last line), so only a closed one marks it
        if (who === 'guide' && !open && !quiet) setUnread(unread + 1);
        return li;
    }

    function setThinking(text) {
        thinking.textContent = text || '';
        thinking.hidden = !text;
    }

    function showResult(text, ok) {
        result.textContent = text;
        result.classList.toggle('be-companion-result--error', !ok);
    }

    // A Q released while the drawer has the focus never reaches the game, so lower the guard now
    function endGuard() {
        try { win?.playerCombat?.endBlock(); } catch (e) { /* the game may not be ready */ }
    }

    // K-b: Tab stays in the drawer, or Enter and Space would press something under it
    function cycleFocus(back) {
        const strip = root.classList.contains('be-companion--strip');
        const modeStops = withChat ? [askMode, fbMode] : [];
        const settingStops = withChat ? [...settingButtons, ...(heldButton.hidden ? [] : [heldButton])] : [];
        const chipStops = chips.hidden ? [] : chipButtons;
        const takeStops = withDrive && !takeButton.hidden ? [takeButton] : [];
        const handStops = withDrive && !handRow.hidden ? [goal, handButton] : [];
        const stops = strip ? [more, close, ...takeStops, ...(heldButton.hidden ? [] : [heldButton])] : [close, ...takeStops, ...handStops, ...settingStops, ...modeStops, ...chipStops, field, save].filter(n => !n.disabled);
        const at = stops.indexOf(doc.activeElement);
        const next = at < 0 ? (back ? stops.length - 1 : 0) : (at + (back ? -1 : 1) + stops.length) % stops.length;
        stops[next].focus();
    }

    function releaseMovement() {
        // The guide is walking the player in this tab: opening the drawer must not stop it
        if (view === 'here' || win?.MinigameFramework?.currentMinigame) return;
        try { win?.cancelClickToMove?.(); } catch (e) { /* the game may not be ready */ }
        try {
            const KE = win?.KeyboardEvent || globalThis.KeyboardEvent;
            const ev = new KE('keyup', { key: 'Unidentified', bubbles: true, cancelable: true });
            passThrough.add(ev);
            field.dispatchEvent(ev);
        } catch (e) { /* no KeyboardEvent here */ }
    }

    function expand() {
        root.classList.remove('be-companion--strip');
        try { field.focus({ preventScroll: true }); } catch (e) { field.focus(); }
        keepAtEnd();
    }

    /** The phone strip back to the full drawer, without taking the focus. */
    function unfold() {
        root.classList.remove('be-companion--strip');
        keepAtEnd();
    }

    function show() {
        if (open) return;
        try { onOpen(); } catch (e) { /* a failed picture must not stop the drawer */ }
        const active = doc.activeElement;
        prevFocus = (active && active !== doc.body && active !== button && !root.contains(active)) ? active : null;
        open = true;
        root.hidden = false;
        root.classList.remove('be-companion--strip');
        button.setAttribute('aria-expanded', 'true');
        setUnread(0);
        expand();
        releaseMovement();
    }

    function hide() {
        if (!open) return;
        open = false;
        if (root.contains(doc.activeElement)) doc.activeElement.blur();
        root.hidden = true;
        if (!sending && !field.value.trim()) showResult('', true); // an old "Saved" must not greet the next open
        button.setAttribute('aria-expanded', 'false');
        const back = prevFocus;
        prevFocus = null;
        if (back && back.isConnected !== false && typeof back.focus === 'function') {
            try { back.focus({ preventScroll: true }); } catch (e) { /* gone */ }
        }
    }

    // Text typed while the send was out stays: only what was sent goes
    function clearSent(typed) {
        const sent = typed.trim();
        const now = field.value;
        if (now.trim() === sent) field.value = '';
        else if (sent && now.trimStart().startsWith(sent)) field.value = now.trimStart().slice(sent.length).trimStart();
    }

    async function submit(chipKind = null) {
        if (sending) return;
        const text = field.value.trim();
        // A chip is always feedback, whatever the mode
        const asking = withChat && mode === MODES.ask && !chipKind;
        const k = asking ? null : (chipKind || kind);
        if (asking && !text) { showResult('Type a question first.', false); return; }
        if (!text && !k) { showResult('Type something or pick a chip.', false); return; }
        sending = true;
        const typed = field.value;
        save.disabled = true;
        showResult(asking ? 'Sending...' : 'Saving...', true);
        let r;
        try { r = await onSubmit({ mode: asking ? MODES.ask : MODES.feedback, kind: k, text }); } catch (e) { r = { ok: false, message: 'Not saved. Your text is still here.' }; }
        sending = false;
        save.disabled = false;
        if (r?.ok) {
            showResult(r.message || ('Saved #' + String(r.n)), true);
            if (r.said) addLine('you', r.said);
            clearSent(typed);
            setKind(null);
            if (narrow() && !field.value) {
                // A phone: drop the keyboard and leave a one-line strip
                if (root.contains(doc.activeElement)) doc.activeElement.blur();
                root.classList.add('be-companion--strip');
                chatList.scrollTop = 0;
            }
        } else {
            showResult(r?.message || 'Not saved.', false);
        }
    }

    // Keys: see the file comment
    const onKey = (e) => {
        if (passThrough.has(e)) return;
        if (e.key === 'F8' && !e.ctrlKey && !e.altKey && !e.metaKey) {
            e.preventDefault();
            e.stopImmediatePropagation();
            if (e.type === 'keydown' && !e.repeat) toggle();
            return;
        }
        if (!open || !root.contains(e.target)) return;
        e.stopImmediatePropagation();
        if (e.type !== 'keydown') return;
        if (e.key === 'Tab') {
            e.preventDefault();
            cycleFocus(e.shiftKey);
        } else if (e.key === 'Escape') {
            e.preventDefault();
            hide();
        } else if (e.key === 'Enter' && e.target === field && !e.shiftKey && !e.isComposing) {
            e.preventDefault();
            submit();
        }
    };
    for (const t of KEY_EVENTS) win.addEventListener(t, onKey, true);
    // The release keyup reaches every document listener, then stops before window (Phaser)
    const onDocKeyUp = (e) => { if (passThrough.has(e)) e.stopPropagation(); };
    doc.addEventListener('keyup', onDocKeyUp);

    root.addEventListener('focusin', endGuard);

    // A press outside takes the focus out of the drawer. Window capture, so no game handler
    // can stop it first; the press itself is left alone. The guide's own presses are not
    // trusted: they must not pull the player out of a half-typed line
    const onOutsidePress = (e) => {
        if (!e.isTrusted) return;
        const active = doc.activeElement;
        if (!active || !root.contains(active)) return;
        if (root.contains(e.target) || button.contains(e.target)) return;
        active.blur();
    };
    win.addEventListener('pointerdown', onOutsidePress, true);

    // The framework sends no "opened" event, so a focused field watches for a new minigame
    let watch = null;
    let seenMinigame = null;
    function checkMinigame() {
        const framework = win.MinigameFramework;
        const current = framework?.currentMinigame || null;
        if (current === seenMinigame) return;
        seenMinigame = current;
        if (!current || field.value.trim()) return;
        // The framework noted the field as the focus to give back on close: it must not
        if (framework._focusOpener === field) framework._focusOpener = null;
        if (doc.activeElement === field) field.blur();
    }
    function stopWatching() {
        if (watch !== null) win.clearInterval(watch);
        watch = null;
    }
    field.addEventListener('focus', () => {
        if (watch !== null) return;
        seenMinigame = win.MinigameFramework?.currentMinigame || null;
        watch = win.setInterval(checkMinigame, MINIGAME_CHECK_MS);
    });
    field.addEventListener('blur', () => {
        if (watch === null) return;
        // A scene that focuses its own control as it opens blurs the field before the next check
        checkMinigame();
        // Still the active element: only the window lost focus, so keep watching
        if (doc.activeElement !== field) stopWatching();
    });

    // Taps on the drawer stay in the drawer
    const stop = (e) => e.stopPropagation();
    for (const t of POINTER_EVENTS) root.addEventListener(t, stop);

    // The HUD button never keeps the focus, so Space and Enter still reach the game after a click
    button.addEventListener('mousedown', (e) => e.preventDefault());
    button.addEventListener('click', (e) => { e.stopPropagation(); toggle(); });
    close.addEventListener('click', () => hide());
    askMode.addEventListener('click', () => { setMode(MODES.ask); try { field.focus({ preventScroll: true }); } catch (e) { /* headless */ } });
    fbMode.addEventListener('click', () => { setMode(MODES.feedback); try { field.focus({ preventScroll: true }); } catch (e) { /* headless */ } });
    // A tap on these keeps the focus in the field: on a phone the chat is shorter while it has
    // the focus, and a blur would move the button from under the finger before the click
    for (const b of [askMode, fbMode, save, ...chipButtons, ...settingButtons, heldButton]) b.addEventListener('mousedown', (e) => e.preventDefault());
    for (const b of settingButtons) {
        b.addEventListener('click', () => { try { onSetting(b.dataset.setting); } catch (e) { /* the page decides */ } });
    }
    heldButton.addEventListener('click', () => { try { onRelease(); } catch (e) { /* the page decides */ } });
    chatList.addEventListener('scroll', () => { if (open && !isStrip()) follow = nearBottom(); });
    field.addEventListener('focus', keepAtEnd);
    field.addEventListener('blur', keepAtEnd);
    more.addEventListener('click', () => expand());
    save.addEventListener('click', () => submit());
    for (const b of chipButtons) {
        b.addEventListener('click', () => {
            const k = b.dataset.kind;
            // An empty field: the chip alone is the item (a quick "Great")
            if (!field.value.trim()) { submit(k); return; }
            setKind(kind === k ? null : k);
            try { field.focus({ preventScroll: true }); } catch (e) { /* headless */ }
        });
    }

    for (const b of [handButton, takeButton]) b.addEventListener('mousedown', (e) => e.preventDefault());
    handButton.addEventListener('click', () => {
        if (handButton.disabled) return;
        dropFocus();
        // A phone: the open drawer covers the middle of the game, which the guide's taps need
        if (narrow()) { root.classList.add('be-companion--strip'); chatList.scrollTop = 0; }
        try { onHandOver(goal.value); } catch (e) { /* the page decides */ }
    });
    takeButton.addEventListener('click', () => {
        dropFocus();
        try { onTakeBack(); } catch (e) { /* the page decides */ }
    });

    function toggle() { if (open) hide(); else show(); }

    button.setAttribute('aria-expanded', 'false');
    button.setAttribute('aria-controls', 'be-companion-panel');
    setMode(mode);
    doc.body.append(button, root);

    return {
        root, button, field, status,
        open: show,
        close: hide,
        toggle,
        isOpen: () => open,
        setStatus(text) { if (status.textContent !== text) status.textContent = text; },
        setListening(on) { listening = !!on; labelSave(); },
        /** Marks the guide-questions choice: 'on', 'quiet' or 'off'. */
        setProactive(v) {
            for (const b of settingButtons) b.setAttribute('aria-pressed', b.dataset.setting === v ? 'true' : 'false');
        },
        /** The "Questions waiting (n)" button: hidden at 0. */
        setHeld(n) {
            const k = Math.max(0, Math.floor(Number(n) || 0));
            heldButton.hidden = k === 0;
            heldButton.textContent = k === 0 ? '' : 'Questions waiting (' + k + ')';
            if (heldSay.textContent !== heldButton.textContent) heldSay.textContent = heldButton.textContent;
        },
        get proactive() { return settingButtons.find(b => b.getAttribute('aria-pressed') === 'true')?.dataset.setting || 'on'; },
        get heldButton() { return heldButton; },
        settingButtons,
        showResult,
        submit,
        addLine,
        setThinking,
        setMode,
        setDrive,
        unfold,
        handButton,
        takeButton,
        goal,
        get mode() { return mode; },
        get unread() { return unread; },
        chatList,
        destroy() {
            doc.getElementById('game-container')?.classList.remove('be-companion-driven');
            for (const t of KEY_EVENTS) win.removeEventListener(t, onKey, true);
            doc.removeEventListener('keyup', onDocKeyUp);
            win.removeEventListener('pointerdown', onOutsidePress, true);
            stopWatching();
            button.remove();
            root.remove();
        }
    };
}
