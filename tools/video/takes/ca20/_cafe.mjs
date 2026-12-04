// Shared helpers for the ca20 café-day takes t13 (Wi-Fi list), t14 (the copy's sign-in page) and t15 (the café's own page). New file; nothing else is changed.
// Entry state (all three): café day, the kiosk's "Go to the café" beat done, without walking there. new-game --set fires no events, so the beat's own setGlobal is seeded by hand:
//   --start-room cafe --set ca20_cafe_open=true --set episode_e20_remote_and_mobile_working_state={"done":["brief","mistake","flip"]}
// ca20_cafe_open reveals cafe_copy_ap, cafe_guest_ap and player_laptop (revealOnGlobal). Every take is a fresh game (t13 before any row click; t14 closes the copy's page for good).
import { sleep, prepare, waitVisible, narrow, sprite, HIDE_BUBBLES } from './_ca20.mjs';

export const CAFE_FLAGS = `--start-room cafe --set ca20_cafe_open=true --set episode_e20_remote_and_mobile_working_state={"done":["brief","mistake","flip"]}`;
export const PANEL = '.device-frame.wifi-panel';

const HIDE_CSS = `
#objectives-panel, .objectives-panel, #notification-container, #npc-bark-container, .npc-bark-clear-all, #inventory-container, #hud-info-label, #scenario-timer-display { display: none !important; }
.wifi-panel-row:focus, .wifi-panel-row:focus-visible, .wifi-panel :focus, .wifi-panel :focus-visible { outline: none !important; box-shadow: none !important; }
`;

export async function setupCafe(page, bridge) {
  await prepare(page, bridge);
  await page.addStyleTag({ content: HIDE_CSS });
  await page.evaluate(HIDE_BUBBLES);
  await sleep(500);
}

/** Walk to the laptop on the window table, choose "Wi-Fi" in its action menu, wait for the list panel. The pointer is parked away from every row. */
export async function openWifiList(page, bridge, mark) {
  const r = await bridge.interact('player_laptop', { timeoutMs: 30000 });
  // the laptop has three actions, so the click raises the action menu; the bridge reports that as ok:false 'interaction-menu-open'
  if (!r.ok && r.reason !== 'interaction-menu-open') throw new Error('laptop interact failed: ' + JSON.stringify(r).slice(0, 300));
  mark('laptop-menu');
  await sleep(500);
  const c = await bridge.chooseInteractionMenu('Wi-Fi');
  if (c && c.ok === false) throw new Error('Wi-Fi menu entry failed: ' + JSON.stringify(c).slice(0, 300));
  await waitVisible(page, PANEL + ' .wifi-panel-row', 15000);
  await page.mouse.move(40, 40);
  await sleep(600);
  mark('list-open');
}

export const boxOfSel = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); const r = e && e.getBoundingClientRect(); return r ? [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)] : null; }, sel);

/** Visible leaf text with boxes inside the panel frame. */
export const leafLines = (page) => page.evaluate((sel) => [...document.querySelectorAll(sel + ' *')].filter(e => e.offsetParent && getComputedStyle(e).visibility !== 'hidden' && e.children.length === 0 && (e.textContent || '').trim()).map(e => { const r = e.getBoundingClientRect(); return { text: e.textContent.trim().slice(0, 120), box: [r.x, r.y, r.width, r.height].map(Math.round), fs: getComputedStyle(e).fontSize }; }), PANEL);

/** Text visible anywhere on the page (for the keep-out words). */
export const pageText = (page) => page.evaluate(() => [...document.querySelectorAll('body *')].filter(e => e.offsetParent && getComputedStyle(e).visibility !== 'hidden' && e.children.length === 0).map(e => e.textContent || '').join(' | '));

export async function checkKeepOut(page, extra = []) {
  const t = await pageText(page);
  const bad = [/exercise/i, /break escape/i, ...extra].filter(re => re.test(t));
  if (bad.length) throw new Error('keep-out text visible: ' + bad.join(', '));
}
export { sleep, waitVisible, narrow, sprite };

/** From the open list, click the row of one access point (DOM click, pointer stays parked), wait for its portal page in the same panel. Never presses the page's own button. */
export async function openPortal(page, apId, mark) {
  const ok = await page.evaluate((id) => { const r = document.querySelector(`.wifi-panel-row[data-ap-id="${id}"]`); if (!r) return false; r.click(); return true; }, apId);
  if (!ok) throw new Error('no list row for ' + apId);
  mark('row_click');
  await waitVisible(page, PANEL + ' .wifi-panel-button', 15000);
  await page.mouse.move(40, 40);
  await sleep(500);
  mark('card-open');
}

/** Elements whose text holds the page address (any rendering of the .example domains), with boxes. */
export const addrEls = (page) => page.evaluate(() => [...document.querySelectorAll('body *')].filter(e => e.children.length === 0 && /wifi-login\.example|beanbarrow\.example|https?:\/\//i.test(e.textContent || '')).map(e => { const r = e.getBoundingClientRect(); return { text: e.textContent.trim().slice(0, 80), box: [r.x, r.y, r.width, r.height].map(Math.round), vis: !!e.offsetParent && getComputedStyle(e).visibility !== 'hidden' }; }));

/** The shared body of t14 and t15: marks card-box, card-lines, addr-box, window-16x9, frame:card, end. `must` are regexes that each need a visible leaf line inside the card (the wording line is
 *  prefixed "BeanBarrow Guest Wi-Fi. " by the game, so match its tail); `mustNot` must be absent. The page address sits in the game's own bar at the top of the card:
 *  wide (16:9, zoom 2, a 960x540 source window) the edit crops it out, and window-16x9 gives the centre that does it; narrow (9:16 shows the whole card, so no crop can lose the bar) the address text is made
 *  transparent here (game state untouched) and the mark addr-hidden proves it. */
export async function holdCard(page, mark, { must, mustNot = [], narrowed = false, holdMs = 6000 }) {
  if (narrowed) {
    await narrow(page, PANEL, 520);
    await page.evaluate(() => { window.__hideAddr = setInterval(() => { for (const e of document.querySelectorAll('.wifi-panel *')) if (e.children.length === 0 && /^\s*(wifi-login|beanbarrow)\.example\s*$/i.test(e.textContent || '')) { e.style.setProperty('color', 'transparent', 'important'); e.style.setProperty('text-shadow', 'none', 'important'); } }, 30); });
    await sleep(400);
  }
  const box = await boxOfSel(page, PANEL);
  mark('card-box', box);
  const lines = await leafLines(page);
  mark('card-lines', lines);
  for (const re of must) if (!lines.some(l => re.test(l.text))) throw new Error('missing line ' + re + ' in ' + JSON.stringify(lines.map(l => l.text)));
  const all = lines.map(l => l.text).join(' | ');
  for (const re of mustNot) if (re.test(all)) throw new Error('forbidden line ' + re + ' in ' + all);
  const addr = await addrEls(page);
  mark('addr-box', addr);
  const bars = addr.filter(a => a.vis);           // address bar boxes the game drew (address text and, beside it, "Not secure")
  const bar = lines.filter(l => /^(Not secure|(wifi-login|beanbarrow)\.example)$/i.test(l.text));
  if (!bar.length) throw new Error('address bar not found in the card');
  const barBottom = Math.max(...bar.map(l => l.box[1] + l.box[3]));
  if (!narrowed) {
    // 16:9 window at zoom 2: 960x540 source px, centre clamped to the screen; top just under the bar, so the address and "Not secure" are out of frame
    const top = barBottom + 6, bottom = top + 540, cx = Math.min(Math.max(box[0] + box[2] / 2, 480), 1440);
    const body = lines.filter(l => !/^(Network sign-in|Not secure|(wifi-login|beanbarrow)\.example)$/i.test(l.text));
    const inside = body.every(l => l.box[1] >= top && l.box[1] + l.box[3] <= bottom && l.box[0] >= cx - 480 && l.box[0] + l.box[2] <= cx + 480);
    mark('window-16x9', { x: [Math.round(cx - 480), Math.round(cx + 480)], y: [top, bottom], centre: [Math.round(cx), Math.round(top + 270)], addrOut: bar.every(l => l.box[1] + l.box[3] <= top), bodyIn: inside, bottomOk: bottom <= 1080 });
    if (!inside || bottom > 1080) throw new Error('the card body does not fit a 960x540 window under the address bar');
  } else {
    const vis = await page.evaluate(() => [...document.querySelectorAll('.wifi-panel *')].filter(e => e.children.length === 0 && /(wifi-login|beanbarrow)\.example/i.test(e.textContent || '')).map(e => getComputedStyle(e).color));
    mark('addr-hidden', vis);
    if (!vis.length || vis.some(c => !/rgba\(0, 0, 0, 0\)|transparent/.test(c))) throw new Error('address text not hidden: ' + JSON.stringify(vis));
  }
  await checkKeepOut(page, narrowed ? [] : []);
  const hov = await page.$$eval(PANEL + ' button, ' + PANEL + ' .wifi-panel-row', els => els.filter(e => e.matches(':hover')).length);
  if (hov) throw new Error('something in the card is hovered');
  await sleep(Math.round(holdMs / 2)); mark('frame:card'); await sleep(Math.round(holdMs / 2));
  mark('end');
}
