// EH start screens, Difficulty (app/views/break_escape/games/difficulty.html.erb). One tap or arrow
// key selects a card (native radios); Next sends only the word and follows the server's next page.
// Every message is set with textContent.

import { markSelected } from './role-pick.js';

export const DIFFICULTY_WORDS = ['easy', 'normal', 'tough'];

const MESSAGES = {
    started: 'This game has already started, so its difficulty stays as it is.',
    network: 'Could not reach the server. Check your connection and try again.',
    other: 'That did not work. Try again.'
};

export function difficultyMessage(reason) {
    return MESSAGES[reason] || MESSAGES.other;
}

/** A same-site path only: never another host. */
export function safePath(url) {
    return typeof url === 'string' && url.startsWith('/') && !url.startsWith('//') ? url : null;
}

export function initDifficultyPick(form, { fetchImpl = globalThis.fetch?.bind(globalThis), go = url => { window.location.assign(url); } } = {}) {
    if (!form) return null;
    const message = form.querySelector('#difficulty-message');
    const next = form.querySelector('#difficulty-next');
    const cont = form.querySelector('#difficulty-continue');
    const token = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '';
    const show = (text) => { if (message) message.textContent = text; };

    form.addEventListener('change', () => markSelected(form));
    markSelected(form);

    const submit = async (event) => {
        event?.preventDefault?.();
        const chosen = form.querySelector('input[name="difficulty"]:checked');
        if (!chosen || !DIFFICULTY_WORDS.includes(chosen.value) || !next || next.disabled) return;
        next.disabled = true;
        show('');
        let res;
        let body = {};
        try {
            res = await fetchImpl(form.dataset.url, {
                method: 'POST',
                credentials: 'same-origin',
                headers: { 'Content-Type': 'application/json', 'Accept': 'application/json', 'X-CSRF-Token': token },
                body: JSON.stringify({ difficulty: chosen.value })
            });
            body = await res.json().catch(() => ({}));
        } catch (e) {
            next.disabled = false;
            show(difficultyMessage('network'));
            return;
        }
        const target = safePath(body.redirect_url);
        if (res.ok && body.success && target) {
            go(target);
            return;
        }
        const reason = typeof body.reason === 'string' ? body.reason : '';
        if (reason === 'started') {
            show(difficultyMessage(reason));
            if (cont) cont.hidden = false;
            next.hidden = true;
            return;
        }
        next.disabled = false;
        show(difficultyMessage(reason));
    };

    form.addEventListener('submit', submit);
    return { submit };
}
