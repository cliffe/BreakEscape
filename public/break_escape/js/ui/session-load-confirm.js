/**
 * "Load session #N" on the Resume session overlay (games/show.html.erb).
 *
 * The links sit where a tap meant for the screen behind lands, and opened another save on one
 * tap, so a player could find their keys and aims gone (844x390, 24 Dec 2026). A link now opens
 * a confirm step on the same page; only the step's own button opens the other save. "Go back",
 * the X, Escape and Enter close the step, as in the Start over step (session-restart-confirm.js).
 * "Go back" takes the side of the step that was tapped, so more taps on one spot never load.
 * Without this module the links still work as plain links.
 */

/** The load button is off this long after the step opens: a tap that soon is the tail of a double tap. */
export const LOAD_TAP_GUARD_MS = 500;

export function installLoadConfirm({
  doc = globalThis.document,
  navigate = (url) => globalThis.window.location.assign(url),
  setTimer = (fn, ms) => globalThis.setTimeout(fn, ms),
  clearTimer = (id) => globalThis.clearTimeout(id)
} = {}) {
  const el = (id) => doc.getElementById(id);
  const mainRow = el('session-main-row');
  const others = el('session-others');
  const panel = el('session-load-confirm');
  const go = el('session-load-confirm-btn');
  const close = el('session-load-close-btn');
  const back = el('session-load-back-btn');
  const row = el('session-load-buttons');
  let link = null;
  let timer = null;

  const setGo = (on) => { go.disabled = !on; go.style.opacity = on ? '1' : '0.5'; };

  const setLink = (next, tapX = 0) => {
    const was = link;
    link = next;
    panel.style.display = link ? 'flex' : 'none';
    mainRow.style.display = link ? 'none' : 'flex';
    others.style.display = link ? 'none' : 'block';
    // The step is the only message on screen: not the released-VMs note, nor an old error
    const note = el('session-released-note');
    if (note) note.style.display = link ? 'none' : '';
    const status = el('session-restart-status');
    if (link && status) status.style.display = 'none';
    clearTimer(timer);
    if (link) {
      setGo(false);
      timer = setTimer(() => setGo(true), LOAD_TAP_GUARD_MS);
      const name = link.textContent.trim();
      el('session-load-confirm-title').textContent = name + '?';
      go.textContent = name;
      const box = row.getBoundingClientRect();
      row.style.flexDirection = tapX > box.left + box.width / 2 ? 'row-reverse' : 'row';
      close.focus?.();
    } else {
      was?.focus?.();
    }
  };

  if (mainRow && others && panel && go && close && back && row) {
    others.addEventListener('click', (e) => {
      const a = e.target.closest?.('.session-list-item');
      // A click that asks for a new tab or window leaves this game open: let it through
      if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      // Start over or New Session is on its way to the server: no other save until it answers
      if (el('session-resume-btn')?.disabled) return;
      setLink(a, e.clientX);
    });
    for (const b of [close, back]) b.addEventListener('click', () => setLink(null));
    go.addEventListener('click', () => { if (link && !go.disabled) navigate(link.href); });
  }

  const closeIfOpen = () => { if (!link) return false; setLink(null); return true; };
  return { isConfirming: () => !!link, handleEnter: closeIfOpen, handleEscape: closeIfOpen };
}

if (typeof window !== 'undefined') {
  window.BreakEscapeSessionLoadConfirm = { installLoadConfirm };
}
