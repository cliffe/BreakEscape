// t01c_gwen_caught (N2 narrow): t01b_gwen_caught with the person-chat panel capped at 540 px (CHAT_NARROW) for the 9:16 and 1:1 cuts. The chat selector
// is measured live (mark chat-rect) because the person-chat markup is not in the ca helpers; check the contact sheet before using it.
//   BE_SPRITE=female_office_worker_v2 tools/video/takes/run-take.sh ca01 t01c_gwen_caught "--set kit_defend_done=true --set kit_attack_done=true --set kit_key_caught=true" "--hide-hud --zoom-step 1"
import { css } from '../ca07/_ca07.mjs';
import { setup, default as caught } from './t01b_gwen_caught.mjs';
export { setup };
const CHAT_NARROW = `
.person-chat, .person-chat-container, .person-chat-panel, .person-chat-window { width: 540px !important; max-width: 540px !important; }
.person-chat * { min-width: 0 !important; max-width: 100% !important; box-sizing: border-box !important; }`;
export default async (page, bridge, mark) => {
  await css(page, CHAT_NARROW);
  return caught(page, bridge, (n, d, t) => { if (n === 'g2-audio-start') page.evaluate(() => { const e = document.querySelector('.person-chat-dialogue-text'); const c = e && e.closest('[class*="person-chat"]'); return c ? c.getBoundingClientRect().width : -1; }).then(w => mark('chat-rect', { width: w })).catch(() => {}); return mark(n, d, t); });
};
