// t01c_gwen_caught (N2 narrow): t01b_gwen_caught with the person-chat panel capped at 540 px (CHAT_NARROW) for the 9:16 and 1:1 cuts. The column is the
// person-chat caption column (.person-chat-caption-content, .person-chat-dialogue-box); chat-rect measures the dialogue box (540 expected).
// Rev 2 (12 Dec): the first guess selected .person-chat, which matches nothing, so the chat stayed 1000 px wide.
//   BE_SPRITE=female_office_worker_v2 tools/video/takes/run-take.sh ca01 t01c_gwen_caught "--set kit_defend_done=true --set kit_attack_done=true --set kit_key_caught=true" "--hide-hud --zoom-step 1"
import { css } from '../ca07/_ca07.mjs';
import { setup, default as caught } from './t01b_gwen_caught.mjs';
export { setup };
const CHAT_NARROW = `
.person-chat-caption-content { flex-direction: column !important; align-items: stretch !important; flex-wrap: nowrap !important; width: 540px !important; max-width: 540px !important; margin-left: auto !important; margin-right: auto !important; box-sizing: border-box !important; gap: 10px !important; }
.person-chat-talk-right, .person-chat-dialogue-box, .person-chat-controls-area { flex: none !important; width: 540px !important; max-width: 540px !important; min-width: 0 !important; box-sizing: border-box !important; }`;
export default async (page, bridge, mark) => {
  await css(page, CHAT_NARROW);
  return caught(page, bridge, (n, d, t) => { if (n === 'g2-audio-start') page.evaluate(() => { const e = document.querySelector('.person-chat-dialogue-text'); const c = e && e.closest('[class*="person-chat"]'); return c ? c.getBoundingClientRect().width : -1; }).then(w => mark('chat-rect', { width: w })).catch(() => {}); return mark(n, d, t); });
};
