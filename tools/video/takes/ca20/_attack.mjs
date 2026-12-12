// Shared steps for the ca20 attacker-half takes t11 (plant + console) and t12 (log). Every step is a real click or bridge interact; no game global is set by hand.
// Route (verified headless): kiosk "Start" (only on a never-touched game) -> "Plant the box" -> Zainab's set_trap chat -> "On it." -> enterRoom('cafe') ->
//   interact cafe_window_plant -> confirm "Hide it" -> interact again opens the planted AP console (ca20_planted_ap, rogue-ap) on the Recon tab (the scan) ->
//   Clone tab (opens on "BeanBarrow Guest" + "Accept page") -> "Sign-in page" -> Start -> Log tab -> Jun walks in (ca20_jun_seated) -> the captured row lands 6 s later.
// Entry for the takes: a fresh game, no --set flags:  tools/video/takes/run-take.sh ca20 t11_attack_plant "" "--hide-hud --zoom-step 1"
import { stopFollow, followPoint } from '../lib/camlib.mjs';
import { sleep, openKiosk, pressButton, waitButton, buttons, waitVisible, narrow, HIDE_BUBBLES } from './_ca20.mjs';

export const CONSOLE = '.device-frame.rogue-ap';

/** Page-side hides that keep the keep-out items out of the shot. Nothing here touches game state. */
export async function hides(page) {
  await page.addStyleTag({ content: '.rogue-ap-more { visibility: hidden !important; } #npc-bark-container, #npc-speech-container, .npc-bark { display: none !important; }' });
  await page.evaluate(HIDE_BUBBLES);
  // The preview's address (the fake page's address must never be readable): every leaf in the preview whose whole text is a bare domain goes transparent (the bar and "Not secure" stay).
  await page.evaluate(() => { window.__hideTimers = window.__hideTimers || []; window.__hideTimers.push(setInterval(() => {
    for (const e of document.querySelectorAll('.rogue-ap-preview *')) if (e.children.length === 0 && /^\s*[\w-]+(\.[\w-]+)+\s*$/.test(e.textContent || '')) { e.style.setProperty('color', 'transparent', 'important'); e.style.setProperty('text-shadow', 'none', 'important'); }
  }, 30)); });
}

/** From the training room: kiosk -> Plant the box -> Zainab's chat -> into the café. Returns once the player stands in the café. */
export async function toCafe(page, bridge, mark) {
  await openKiosk(page, bridge, () => {}); await sleep(800);
  if (await waitButton(page, /^Start$/, 1500)) { await pressButton(page, /^Start$/); await sleep(1200); }
  if (!(await waitButton(page, /Plant the box/, 8000))) throw new Error('no "Plant the box"; buttons: ' + JSON.stringify(await buttons(page)));
  await pressButton(page, /Plant the box/); await sleep(2500);
  for (let i = 0; i < 14; i++) {
    const s = await bridge.getState(); const d = s.dialogue; if (!d) break;
    if (d.awaitingChoice) { await bridge.minigame.choose(/On it/); await sleep(1500); continue; }
    await bridge.minigame.continue(); await sleep(1200);
  }
  const r = await bridge.enterRoom('cafe', { timeoutMs: 40000 });
  if (r && r.ok === false) throw new Error('enterRoom cafe failed: ' + JSON.stringify(r).slice(0, 300));
  await sleep(1200);
}

/** Screen box of a café object (world position through the main camera; the canvas is scaled up to the window). Returns { box:[x,y,w,h], cx } with cx the centre as a fraction of the window width, or null. */
export async function screenOfObject(page, room, id) {
  return page.evaluate(([room, id]) => {
    const o = window.rooms && window.rooms[room] && window.rooms[room].objects && window.rooms[room].objects[id]; if (!o) return null;
    const g = window.game; const sc = g.cameras && g.cameras.main ? g : g.scene.scenes[0]; const cam = sc.cameras.main; const k = window.innerWidth / cam.width;
    const x = (o.x - cam.worldView.x) * k, y = (o.y - cam.worldView.y) * k, w = o.displayWidth * k, h = o.displayHeight * k;
    return { box: [x, y, w, h].map(Math.round), cx: +((x + w / 2) / window.innerWidth).toFixed(3), scale: +k.toFixed(3) };
  }, [room, id]);
}

/** Fix the camera on the café's window plant so the plant and the player's walk to it stay in one still frame (the player no longer drives the camera). */
export async function frameCafe(page) { await stopFollow(page); await followPoint(page, 520, 170, { lerp: 1 }); await sleep(600); }

/** Hide the box: interact with the plant, press "Hide it". Marks box-hidden when the confirm is gone. */
export async function hideBox(page, bridge, mark) {
  const r = await bridge.interact('cafe_window_plant', { timeoutMs: 25000 });
  if (r && r.ok === false && !/game-confirm|overlay/i.test(JSON.stringify(r))) throw new Error('plant interact: ' + JSON.stringify(r).slice(0, 300));
  await sleep(600);
  await bridge.dismissBlockingUi('Hide it'); mark('box-hidden'); await sleep(900);
}

/** Open the planted AP console (interact the plant again). The console opens on the Recon tab, which is the scan. */
export async function openConsole(page, bridge, mark) {
  const r = await bridge.interact('cafe_window_plant', { timeoutMs: 25000 });
  if (r && r.ok === false) throw new Error('console interact: ' + JSON.stringify(r).slice(0, 300));
  await waitVisible(page, '.rogue-ap-tabs');
  await page.mouse.move(40, 40);
  mark('console-open'); await sleep(250);
}

export const tabBtn = (page, label) => page.evaluate((l) => { const b = [...document.querySelectorAll('.rogue-ap-tab')].find(e => e.offsetParent && e.innerText.trim() === l); if (!b) return false; b.click(); return true; }, label);
export const clickSel = (page, sel, text) => page.evaluate(([s, t]) => { const b = [...document.querySelectorAll(s)].find(e => e.offsetParent && (!t || e.innerText.includes(t))); if (!b) return false; b.click(); return true; }, [sel, text]);
export const boxSel = (page, sel, text) => page.evaluate(([s, t]) => { const e = [...document.querySelectorAll(s)].find(x => x.offsetParent && (!t || x.innerText.includes(t))); if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; }, [sel, text]);
export const consoleBox = (page) => boxSel(page, '.device-frame.rogue-ap');

/** Recon (scan) shown -> Clone tab -> pre-chosen row held -> "Sign-in page" -> Start. Marks scan-shown, row-shown, page-pick, clone-start, console-box, frame:console. */
export async function cloneSteps(page, mark, { start = true, narrowed = false, quick = false } = {}) {
  const h = (ms) => sleep(quick ? 80 : ms);
  if (narrowed) await narrow(page, '.device-frame.rogue-ap', 520);
  await h(300);
  mark('scan-shown', { rows: await page.$$eval('.rogue-ap-scan-row', els => els.map(e => e.innerText.replace(/\s+/g, ' ').trim().slice(0, 80))) });
  mark('console-box', await consoleBox(page));
  await h(1200);
  if (!(await tabBtn(page, 'Clone'))) throw new Error('no Clone tab');
  await waitVisible(page, '.rogue-ap-ssid-pick');
  await page.mouse.move(40, 40); await sleep(250);
  const st = await page.evaluate(() => ({ chosenSsid: (document.querySelector('.rogue-ap-ssid-pick.is-chosen .rogue-ap-ssid-pick-name') || {}).innerText, chosenTpl: (document.querySelector('.rogue-ap-template.is-chosen .rogue-ap-template-label') || {}).innerText }));
  mark('row-shown', st);
  if (!/Guest/i.test(st.chosenSsid || '') || !/Accept/i.test(st.chosenTpl || '')) throw new Error('Clone tab not pre-chosen as expected: ' + JSON.stringify(st));
  mark('frame:console'); await h(3200);
  if (!(await clickSel(page, '.rogue-ap-template', 'Sign-in page'))) throw new Error('no "Sign-in page" template button');
  mark('page-pick');
  await sleep(300); await page.mouse.move(40, 40);
  await page.evaluate(() => { const p = document.querySelector('.rogue-ap-pane, [role=tabpanel]'); if (p) p.scrollTop = 0; });
  const prev = await page.evaluate(() => { const p = document.querySelector('.rogue-ap-preview'); if (!p) return null; const r = p.getBoundingClientRect(); const txt = p.innerText.replace(/\s+/g, ' ').trim(); return { box: [r.x, r.y, r.width, r.height].map(Math.round), text: txt.slice(0, 300) }; });
  mark('preview-box', prev);
  mark('addr-box', await page.evaluate(() => { const e = [...document.querySelectorAll('.rogue-ap-preview *')].find(x => x.children.length === 0 && /^\s*[\w-]+(\.[\w-]+)+\s*$/.test(x.textContent || '')); if (!e) return null; const r = e.getBoundingClientRect(); return { box: [r.x, r.y, r.width, r.height].map(Math.round), color: getComputedStyle(e).color }; }));
  if (!prev || !/Sign in with your work email and password to get online/.test(prev.text.replace(/wifi-login\.example/, ''))) throw new Error('sign-in preview wording missing: ' + JSON.stringify(prev));
  mark('frame:signin'); await h(1800);
  if (start) {
    if (!(await clickSel(page, '.rogue-ap-start'))) throw new Error('no Start button');
    mark('clone-start'); await sleep(600);
  }
}

/** Wait until a game global is true (reads window.gameState.globalVariables). */
export const waitGlobal = async (page, name, ms = 90000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await page.evaluate((n) => !!(window.gameState && window.gameState.globalVariables && window.gameState.globalVariables[n]), name).catch(() => false)) return true; await sleep(100); } return false; };
