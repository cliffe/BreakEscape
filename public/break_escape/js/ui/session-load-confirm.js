/**
 * "Load session #N" on the Resume session overlay (games/show.html.erb).
 *
 * The links sit where a tap meant for the screen behind lands, and opened another save on one
 * tap, so a player could find their keys and aims gone (844x390, 24 Dec 2026). A link now opens
 * a confirm step on the same page; only the step's own button opens the other save. The X,
 * Escape and Enter close the step, as in the Start over step (session-restart-confirm.js).
 * Without this module the links still work as plain links.
 */

/** A tap this soon after the step opens is the tail of a double tap, not an answer. */
export const LOAD_TAP_GUARD_MS = 500;

export function installLoadConfirm({
  doc = globalThis.document,
  navigate = (url) => globalThis.window.location.assign(url),
  now = () => Date.now()
} = {}) {
  const el = (id) => doc.getElementById(id);
  const mainRow = el('session-main-row');
  const others = el('session-others');
  const panel = el('session-load-confirm');
  const go = el('session-load-confirm-btn');
  const close = el('session-load-close-btn');
  let link = null;
  let openedAt = 0;

  const setLink = (next) => {
    const was = link;
    link = next;
    panel.style.display = link ? 'flex' : 'none';
    mainRow.style.display = link ? 'none' : 'flex';
    others.style.display = link ? 'none' : 'block';
    if (link) {
      openedAt = now();
      const name = link.textContent.trim();
      el('session-load-confirm-title').textContent = name.toUpperCase() + '?';
      go.textContent = name;
      close.focus?.();
    } else {
      was?.focus?.();
    }
  };

  if (mainRow && others && panel && go && close) {
    others.addEventListener('click', (e) => {
      const a = e.target.closest?.('.session-list-item');
      // A click that asks for a new tab or window leaves this game open: let it through
      if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      setLink(a);
    });
    close.addEventListener('click', () => setLink(null));
    go.addEventListener('click', () => {
      if (!link || now() - openedAt < LOAD_TAP_GUARD_MS) return;
      navigate(link.href);
    });
  }

  const closeIfOpen = () => { if (!link) return false; setLink(null); return true; };
  return { isConfirming: () => !!link, handleEnter: closeIfOpen, handleEscape: closeIfOpen };
}

if (typeof window !== 'undefined') {
  window.BreakEscapeSessionLoadConfirm = { installLoadConfirm };
}
