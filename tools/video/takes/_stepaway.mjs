// The step-away card's two buttons are found by class, not label: the labels are data per beat
// (strings.<prefix>Go / Skip / Back), so a take that matched "Look up" or "Carry on" would break
// whenever a shell rewrites them. .epr-look-up is the Go button; .epr-carry-on is the Skip button
// (choose mode) or the "I'm done" button (waiting mode).
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const visibleLabel = (page, sel) => page.evaluate((s) => {
  const b = [...document.querySelectorAll(s)].find((x) => x.offsetParent);
  return b ? (b.innerText || '').trim() : null;
}, sel).catch(() => null);

/** Wait until a visible element matches `sel`; returns its label or null on timeout. */
export async function waitSel(page, sel, timeoutMs = 15000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    const l = await visibleLabel(page, sel);
    if (l !== null) return l;
    await sleep(150);
  }
  return null;
}

/** Click the first visible element matching `sel` once it shows; throws if it never does. */
export async function pressSel(page, sel, timeoutMs = 15000) {
  const l = await waitSel(page, sel, timeoutMs);
  if (l === null) throw new Error(`${sel} never showed`);
  await page.evaluate((s) => { [...document.querySelectorAll(s)].find((x) => x.offsetParent)?.click(); }, sel);
  return l;
}

/** Whether a visible element matches `sel` right now. */
export const hasSel = async (page, sel) => (await visibleLabel(page, sel)) !== null;
