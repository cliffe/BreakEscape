// EH1 "What do you bring?" (app/views/break_escape/games/role.html.erb). One tap or arrow key
// selects a card (native radios, so the keyboard works as a radio group); the button confirms.
// Only the role id is sent. Every message is set with textContent.

const MESSAGES = {
    already_chosen: 'A role is already set for this game. Your kit is waiting in the game.',
    started: 'This game has already started, so its kit stays as it is.',
    network: 'Could not reach the server. Check your connection and try again.',
    other: 'That did not work. Try again.'
};

export function messageFor(reason) {
    return MESSAGES[reason] || MESSAGES.other;
}

// Mark the checked card: a class for the border and the SELECTED tag (shape and text, not colour only).
export function markSelected(form) {
    form.querySelectorAll('.role-card').forEach(card => {
        const radio = card.querySelector('input[type="radio"]');
        card.classList.toggle('selected', !!radio?.checked);
    });
}

// EH start screens: Tab goes from the chosen card's radio into that card's own technique list, then
// on to the buttons. The radios are one tab stop, so the other cards' lists would otherwise sit
// around it; arrow to a card to reach its list. Pointer use is unchanged.
export function orderTechniqueStops(form) {
    form.querySelectorAll('.ss-role-card').forEach(card => {
        const chosen = !!card.querySelector('input[type="radio"]')?.checked;
        card.querySelectorAll?.('summary, button.ss-tech').forEach(el => { el.tabIndex = chosen ? 0 : -1; });
    });
}

// EH start screens: a tap on a technique shows or hides its sentence (hover and focus show it
// through CSS); Escape hides it. One open at a time.
export function initTechniqueTips(root) {
    const buttons = [...root.querySelectorAll('button.ss-tech')];
    const close = (except) => buttons.forEach(b => { if (b !== except) b.setAttribute('aria-expanded', 'false'); });
    // The button keeps focus (and the pointer) after a second tap or Escape, so the CSS that shows the
    // sentence on hover and focus is switched off until the button is left.
    const set = (b, open) => {
        b.setAttribute('aria-expanded', open ? 'true' : 'false');
        b.setAttribute('data-dismissed', open ? 'false' : 'true');
    };
    buttons.forEach(b => {
        b.addEventListener('click', () => {
            const open = b.getAttribute('aria-expanded') !== 'true';
            close(b);
            set(b, open);
        });
        b.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') set(b, false);
        });
        // Leaving ends the dismissal, but not while the button still has focus: the focus rule
        // would bring the sentence straight back.
        b.addEventListener('blur', () => b.setAttribute('data-dismissed', 'false'));
        b.addEventListener('mouseleave', () => {
            if (b.ownerDocument?.activeElement !== b) b.setAttribute('data-dismissed', 'false');
        });
    });
    return { close: () => close(null) };
}

export function initRolePick(form, { fetchImpl = globalThis.fetch?.bind(globalThis), go = url => { window.location.assign(url); } } = {}) {
    if (!form) return null;
    const message = form.querySelector('#role-pick-message');
    const confirm = form.querySelector('#role-pick-confirm');
    const cont = form.querySelector('#role-pick-continue');
    const token = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '';

    form.addEventListener('change', () => { markSelected(form); orderTechniqueStops(form); });
    markSelected(form);
    orderTechniqueStops(form);
    initTechniqueTips(form);

    const show = (text, { offerGame = false } = {}) => {
        if (message) message.textContent = text;
        if (offerGame && cont) {
            cont.hidden = false;
            if (confirm) confirm.hidden = true;
            // Nothing left to choose, so the "you keep this kit" line goes too.
            const final = form.querySelector('#role-pick-final');
            if (final) final.hidden = true;
        }
    };

    const submit = async (event) => {
        event?.preventDefault?.();
        const chosen = form.querySelector('input[name="roleId"]:checked');
        if (!chosen || !confirm || confirm.disabled) return;
        confirm.disabled = true;
        show('');
        let res;
        let body = {};
        try {
            res = await fetchImpl(form.dataset.url, {
                method: 'POST',
                credentials: 'same-origin',
                headers: { 'Content-Type': 'application/json', 'Accept': 'application/json', 'X-CSRF-Token': token },
                body: JSON.stringify({ roleId: chosen.value })
            });
            body = await res.json().catch(() => ({}));
        } catch (e) {
            confirm.disabled = false;
            show(messageFor('network'));
            return;
        }
        if (res.ok && body.success && typeof body.redirect_url === 'string' && body.redirect_url.startsWith('/') && !body.redirect_url.startsWith('//')) {
            go(body.redirect_url);
            return;
        }
        const reason = typeof body.reason === 'string' ? body.reason : '';
        // Neither of these is the player's mistake: the game goes on with the kit it has.
        if (reason === 'already_chosen' || reason === 'started') {
            show(messageFor(reason), { offerGame: true });
            return;
        }
        confirm.disabled = false;
        show(messageFor(reason));
    };

    form.addEventListener('submit', submit);
    return { submit };
}
