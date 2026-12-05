// CA R5 C14 live proof helper (fresh games only). Dumps visible text and a screenshot per step.
import { start, seedStage, openKiosk, shot, clickText, ev, wg } from './ca-r5-l1c-lib.mjs';
export { start, seedStage, openKiosk, shot, clickText, ev, wg };
export const text = (h) => ev(h, () => {
  const el = document.querySelector('.epr-root, .minigame-container, #minigame-container') || document.body;
  return (el.innerText || '').replace(/\s+\n/g, '\n').slice(0, 3000);
});
export const buttons = (h) => ev(h, () => [...document.querySelectorAll('button')].filter((b) => b.offsetParent !== null && !b.disabled).map((b) => b.textContent.trim()).filter(Boolean).slice(0, 25));
