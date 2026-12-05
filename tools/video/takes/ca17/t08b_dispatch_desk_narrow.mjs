// t08b_dispatch_desk_narrow (r7, 28 Nov): t08_dispatch_desk for the 9:16 and 1:1 cuts. Same action, same timing, same marks and assertions (it runs t08's own setup and run), with take CSS
// that makes the whole PC monitor narrow and tall:
//   * the monitor (bezel, screen, chin) is 940 take px wide instead of 1168 and centred, so the monitor fits a 960 px window at zoom 1.125 (9:16) and a 1080 px window at zoom 1 (1:1);
//     the screen (and so `.shd-root`, `.shd-panel` and the look line) is then 896 px wide, the look panel 872 px (<= 900);
//   * the monitor is taller (1000 instead of 790, top at 40), because the narrower desk wraps the icons onto more rows and the Send button would otherwise be scrolled off the screen
//     (the first try, which capped `.shd-root` and set the text to 30 CSS px, did exactly that: the click at Send missed and no summary came up).
// Text size: the monitor draws the desk through `zoom: var(--pc-ui-scale)` = 2, so the game's own 16 CSS px text is 32 take px already (>= 29 needed): font sizes are NOT overridden,
// and the take asserts scale 2 and 32 take px. (The "14 to 16 px" in the brief was CSS px.) The inline left/top/width/height of `.pc-monitor` and `.pc-monitor-screen` are beaten with !important.
// The CSS goes in at setup, before the desk exists, so the first frame of the shot (pc-open + 0.3 s) is already laid out.
// Extra mark `narrow-text` (fired just after `look:customers`): the monitor and screen boxes, `.shd-root`, `.shd-panel`, the look line's boxes and Range rects, its rendered text height, the
// computed font sizes and the scale (take px = CSS px x scale), the Customers_all item, the Send button, and the screen's scroll state (Send must be on screen).
//   tools/video/takes/run-take.sh ca17_acceptable_use_defend t08b_dispatch_desk_narrow '--set episode_e17_acceptable_use_defend_state={"done":["brief"]} --set kit_quiet=true' "--hide-hud --zoom-step 1"
import { addCss, sleep } from './_ca17.mjs';
import { setup as setup08, default as run08 } from './t08_dispatch_desk.mjs';

export const NARROW_DESK_CSS = (w = 940, h = 1000, top = 40) => `
.pc-monitor { left: ${Math.round((1920 - w) / 2)}px !important; width: ${w}px !important; top: ${top}px !important; height: ${h}px !important; }
.pc-monitor-screen { width: ${w - 44}px !important; height: ${h - 86}px !important; }
.shd-desk { gap: 4px !important; }
.shd-icons { flex: 1 1 100% !important; gap: 4px !important; }
.shd-notes { flex: 1 1 100% !important; flex-direction: row !important; flex-wrap: wrap !important; gap: 4px !important; }
.shd-root { gap: 4px !important; }
`;

export async function setup(page, bridge) {
  await setup08(page, bridge);
  await addCss(page, NARROW_DESK_CSS(940, 1040, 20));
  await sleep(300);
}
export default async (page, bridge, mark) => {
  const measure = async () => {
    try {
      const m = await page.evaluate(() => {
        const R = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), b: Math.round(r.bottom) }; };
        const root = document.querySelector('.pc-monitor-screen .shd-root'), panel = document.querySelector('.shd-panel');
        const line = [...document.querySelectorAll('.shd-line')].find(e => e.offsetParent && /Every customer/.test(e.innerText));
        const rects = (el) => { const rg = document.createRange(); rg.selectNodeContents(el); return [...rg.getClientRects()].filter(r => r.width > 2).map(r => ({ x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) })); };
        const lr = line ? rects(line) : [];
        const send = document.querySelector('.shd-send'), cust = [...document.querySelectorAll('.shd-item')].find(e => e.offsetParent && /Customers_all/.test(e.innerText));
        const screen = document.querySelector('.pc-monitor-screen'), cont = document.querySelector('.pc-monitor-screen > .minigame-game-container');
        const fs = (e) => e && getComputedStyle(e).fontSize;
        return { monitor: R(document.querySelector('.pc-monitor')), screen: R(screen), root: R(root), rootOffsetW: root && root.offsetWidth, scale: root && +(root.getBoundingClientRect().width / root.offsetWidth).toFixed(3),
          panel: R(panel), line: R(line), lineRects: lr, lineLines: new Set(lr.map(r => r.y)).size, lineTextH: lr.length ? Math.round(Math.max(...lr.map(r => r.y + r.h)) - Math.min(...lr.map(r => r.y))) : 0,
          lineRectH: lr.length ? Math.max(...lr.map(r => r.h)) : 0, fontPx: { line: fs(line), root: fs(root), item: fs(cust), send: fs(send) }, fontTakePx: line && +(parseFloat(fs(line)) * root.getBoundingClientRect().width / root.offsetWidth).toFixed(1), lineWords: line ? line.innerText.trim().split(/\s+/).length : 0, lineText: line && line.innerText,
          customers: R(cust), send: R(send), screenScroll: cont && { scrollH: cont.scrollHeight, clientH: cont.clientHeight, scrollTop: cont.scrollTop }, sendInScreen: send && screen ? (send.getBoundingClientRect().bottom <= screen.getBoundingClientRect().bottom) : null };
      });
      mark('narrow-text', m);
    } catch (e) { mark('narrow-text-error', { err: String(e.message || e) }); }
  };
  const m2 = (label, data) => { const r = mark(label, data); if (label === 'look:customers') measure(); return r; };
  return run08(page, bridge, m2);
};
