/**
 * Choice kinds: a small icon on a chat choice saying what kind of thing it does.
 *
 * An ink tag inside the choice's brackets names the kind: `* [Where were you last night? #kind:ask]`.
 * Inside the brackets ink keeps the tag on the choice (choice.tags) and out of its text, so it never
 * reaches the shown text, the voice line, the chat history or saved state.
 *
 * The icon says the kind only. It must never hint whether a choice is right, risky or leads to a clue.
 *
 * A menu with no tagged choice renders exactly as before. In a menu where any choice is tagged,
 * every button gets the kind slot (empty for an untagged choice) so the text lines up. The slot holds
 * the icon and, beside it, the kind's one word ("Ask", "Device"), visible on touch and desktop alike.
 * The word is drawn by CSS from a data attribute on an aria-hidden span, so it is in no text a script
 * reads (textContent, innerText, dataset.text) and never reaches history or voice; a screen reader
 * hears the kind once, from the icon's alt.
 * An unknown kind shows no icon; dialoguelint reports it (rule unknown-choice-kind).
 *
 * Used by person chat (person-chat-ui showChoices) and phone chat (phone-chat-ui addChoices).
 * Kept free of game state so node tests can load it directly.
 *
 * @module choice-kinds
 */

const ICON_DIR = '/break_escape/assets/icons/';

/** kind → { label: the one word shown beside the icon (and the icon's alt), icon: file under assets/icons } */
export const CHOICE_KINDS = Object.freeze({
    ask:    Object.freeze({ label: 'Ask',    icon: 'mark-question.png' }),
    trick:  Object.freeze({ label: 'Trick',  icon: 'choice-trick.png' }),
    help:   Object.freeze({ label: 'Help',   icon: 'choice-help.png' }),
    show:   Object.freeze({ label: 'Show',   icon: 'choice-show.png' }),
    accuse: Object.freeze({ label: 'Accuse', icon: 'choice-accuse.png' }),
    tech:   Object.freeze({ label: 'Device', icon: 'pc-desktop.png' }),
    quest:  Object.freeze({ label: 'Quest',  icon: 'kind-quest.png' }),
    favour: Object.freeze({ label: 'Favour', icon: 'kind-favour.png' }),
    say:    Object.freeze({ label: 'Say',    icon: 'choice-say.png' }),
    leave:  Object.freeze({ label: 'Leave',  icon: 'pc-sign-out.png' })
});

/** The two kinds of job a person can give, told apart by icon in the chats, the task list and the casebook. */
export const JOB_KINDS = Object.freeze({
    quest: Object.freeze({ icon: `${ICON_DIR}kind-quest.png`, label: 'Quest', hint: 'Quest: this could change things' }),
    favour: Object.freeze({ icon: `${ICON_DIR}kind-favour.png`, label: 'Favour', hint: 'Favour: this raises their influence' })
});

/** The job a `kind` field names, or null for anything else (a task or quest with no kind draws no icon). */
export function jobKind(kind) {
    return typeof kind === 'string' && Object.prototype.hasOwnProperty.call(JOB_KINDS, kind) ? JOB_KINDS[kind] : null;
}

/** The kind names, in the order the guide lists them. */
export const CHOICE_KIND_NAMES = Object.freeze(Object.keys(CHOICE_KINDS));

/**
 * The raw kind a choice's tags name, known or not: the value of its first `kind:` tag,
 * trimmed and lower-cased, or null when there is none.
 * @param {Array} tags - the choice's ink tags
 */
export function rawChoiceKind(tags) {
    if (!Array.isArray(tags)) return null;
    for (const t of tags) {
        const s = String(t ?? '').trim();
        const colon = s.indexOf(':');
        if (colon < 0) continue;
        if (s.slice(0, colon).trim().toLowerCase() !== 'kind') continue;
        return s.slice(colon + 1).trim().toLowerCase() || null;
    }
    return null;
}

/**
 * The known kind a choice's tags name, or null (no tag, or a kind not in CHOICE_KINDS).
 * @param {Array} tags - the choice's ink tags
 */
export function choiceKind(tags) {
    const k = rawChoiceKind(tags);
    return k && Object.prototype.hasOwnProperty.call(CHOICE_KINDS, k) ? k : null;
}

/** True when any choice in the menu has a known kind. */
export function menuHasKinds(choices) {
    return Array.isArray(choices) && choices.some((c) => choiceKind(c?.tags));
}

/**
 * Fill a choice button for a menu that shows kinds: a kind slot (icon, then its one word), then the
 * text in its own span. button.textContent stays exactly `text` (the image and the CSS-drawn word add
 * no text), so code that reads the button's text (test bridge, reopen echo, tap guards) sees what it
 * saw before.
 *
 * @param {HTMLElement} button - the choice button, empty
 * @param {string} text - the text the button shows (with its "1. " prefix when it has one)
 * @param {Array} tags - the choice's ink tags
 * @param {Document} [doc]
 */
export function fillKindButton(button, text, tags, doc = button.ownerDocument) {
    const kind = choiceKind(tags);
    button.classList.add('choice-kind-row');
    const slot = doc.createElement('span');
    slot.className = 'choice-kind-slot';
    if (kind) {
        const { label, icon } = CHOICE_KINDS[kind];
        button.dataset.kind = kind;
        const img = doc.createElement('img');
        img.className = 'choice-kind-icon';
        img.src = ICON_DIR + icon;
        img.alt = label;          // the one place assistive tech hears the kind
        img.width = 32;
        img.height = 32;
        img.draggable = false;
        // The visible word: CSS draws attr(data-word) in ::before, so the span has no text
        const word = doc.createElement('span');
        word.className = 'choice-kind-word';
        word.dataset.word = label;
        word.setAttribute('aria-hidden', 'true');
        slot.append(img, word);
    } else if (rawChoiceKind(tags) === 'back') {
        // The engine's own "Back" rows (ask-menu.js): an arrow, no word (the button already says Back). Not an
        // authorable kind, so it is not in CHOICE_KINDS.
        const img = doc.createElement('img');
        img.className = 'choice-kind-icon choice-kind-back';
        img.src = `${ICON_DIR}chevron-down.png`;
        img.alt = '';
        img.width = 28;           // the 7x4 chevron at 4x; the CSS turns it to point left
        img.height = 16;
        img.draggable = false;
        slot.setAttribute('aria-hidden', 'true');
        slot.append(img);
    } else {
        slot.setAttribute('aria-hidden', 'true');
    }
    const label = doc.createElement('span');
    label.className = 'choice-kind-text';
    label.textContent = text;
    button.append(slot, label);
}
