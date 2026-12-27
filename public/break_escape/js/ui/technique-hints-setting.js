// The pause menu's "Show techniques that fit" row, in a scenario with `techniqueHints` ("ask" or
// "show"). The choice is saved with the game on the server, so it isn't one of the browser's display
// settings and "Reset to defaults" leaves it alone.

export const CHANGED_EVENT = 'be:technique-hints-changed';
export const LABEL_TEXT = 'Show techniques that fit';
export const NOTE_TEXT = 'Marks which of your techniques suit a weakness you\'ve found. Saved with this game.';
export const SAVE_FAILED_TEXT = 'Couldn\'t save that. Try again.';
export const LOAD_FAILED_TEXT = 'Couldn\'t load this setting. Open this page again to retry.';

/** Draw the row into `host`, or nothing when the scenario has no `techniqueHints`. */
export async function mountTechniqueHintsSetting(host) {
    const mode = window.gameScenario?.techniqueHints;
    if (!host || (mode !== 'ask' && mode !== 'show')) return;

    const el = (tag, className, text) => {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text) node.textContent = text;
        return node;
    };
    const label = el('label', 'game-menu-field game-menu-technique-hints-row');
    const box = el('input');
    box.type = 'checkbox';
    box.disabled = true;   // until the server says which way it is set
    label.append(el('span', '', LABEL_TEXT), box);
    const error = el('p', 'game-menu-note game-menu-technique-hints-error');
    error.setAttribute('role', 'status');
    host.append(label, el('p', 'game-menu-note', NOTE_TEXT), error);

    box.addEventListener('change', async () => {
        const on = box.checked;
        const hadFocus = document.activeElement === box;
        box.disabled = true;
        error.textContent = '';
        try {
            const answer = await window.ApiClient.post('/technique_hints', { on });
            box.checked = answer?.on === true;
            window.dispatchEvent(new window.CustomEvent(CHANGED_EVENT));
        } catch (e) {
            console.warn('[technique-hints] not saved', e);
            // The tick goes back to what the server has; if it can't say, to how it was
            box.checked = await window.ApiClient.get('/technique_hints').then((a) => a?.on === true, () => !on);
            error.textContent = SAVE_FAILED_TEXT;
        }
        box.disabled = false;
        if (hadFocus) box.focus();
    });

    try {
        const answer = await window.ApiClient.get('/technique_hints');
        box.checked = answer?.on === true;
        box.disabled = false;
    } catch (e) {
        console.warn('[technique-hints] not loaded', e);
        error.textContent = LOAD_FAILED_TEXT;
    }
}
