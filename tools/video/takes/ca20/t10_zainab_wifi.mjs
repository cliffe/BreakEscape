// t10_zainab_wifi: the hook, 6-beat version (R2). Zainab's third welcome line, "A screen someone reads, a call someone hears, a bag left for a minute, a password typed into the
// wrong Wi-Fi page." (e961b33f, 8.688 s; the clause "a password typed into the wrong Wi-Fi page" is 5.793 to 8.396 s of the clip, measured by silencedetect -40 dB on the cached mp3,
// gap before it 0.277 s). The edit window is clause_start - 0.2 s for 3.929 s. Same entry and drive as t01_zainab_hook, but the chat is held open until line 3's audio has ended + 0.5 s,
// and Continue / the menu are never reached. M11/M12: the game's own subtitle bar is the caption; this take logs what the edit needs to decide, per aspect, whether the bar fits.
// FRESH GAME ONLY: with kit_defend_done set she plays the done branch.
// Entry state: fresh game, no flags, kiosk never touched.
//   real run: tools/video/takes/run-take.sh ca20 t10_zainab_wifi "" "--hide-hud --zoom-step 1"
// 9:16 centre: cy 0.514815 (window y 76..1036), CA0 ruling 28 Nov (replaces 0.5185 / 0.5278); logged as the centre-9x16 mark.
// Marks: as t01 (start-hold, player-sprite, talk, l1_start, l2_start, l3_start), clause_start / clause_end (EST from the cached clip: l3_start + 5.793 / + 8.396; the real values come from
//   silencedetect -40 dB on the take's audio after capture), window_in (clause_start - 0.2), window_out (window_in + 3.929), l3_audio_end (the TTS end event), bar-box (x y w h, font, text,
//   textBox from a Range), fit (per aspect: 9:16 x 1066..1606, 1:1 x 795..1875, 16:9 x 0..1920: whole text inside?), zainab-box (name and portrait, inside y 120..1080?), frame:window-in,
//   frame:window-mid, frame:window-out, frame:l3-end, tts-proof, chat-closed, end.
import { sleep, prepare, sprite, talkTo, closeBeforeMenu, watchVoice, waitVoiceStart, watchTts2, boxOf, buttons, hideCss } from './_ca20.mjs';

const CLAUSE_START_S = 5.793, CLAUSE_END_S = 8.396, LEAD_S = 0.2, WINDOW_S = 3.929;
const HOLD_S = 9.10; // estimate only (CA0 ruling 28 Nov: hold at or before the measured last line-3 frame, window +3.53 s). The real hold mark is `l3_last_frame`, measured from the subtitle swap each run (it varies ~0.1 s)
const ASPECTS = { '9:16': [1066, 1606], '1:1': [795, 1875], '16:9': [0, 1920] };

export async function setup(page, bridge) {
  await prepare(page, bridge); await sleep(300);
  const g = (await bridge.getState()).globals || {};
  if (g.kit_defend_done === true) throw new Error('entry state wrong: kit_defend_done already set (she would play the done branch)');
}

export default async (page, bridge, mark) => {
  const vw = await watchVoice(page, mark); const tw = watchTts2(page, mark);
  await sprite(page, mark);
  mark('start-hold'); mark('centre-9x16', { cy: 0.514815, windowY: [76, 1036], note: 'CA0 28 Nov: head >= 8 px clear (head top y 84), bar text inside' }); await sleep(600);
  await talkTo(page, bridge, mark, 'zainab_hussain', /Zainab/i);
  // CA0 ruling: hide the game's Skip [SPACE] button by CSS (visibility keeps the layout; SPACE still works), keep the subtitle bar
  await hideCss(page, '#continue-button{visibility:hidden !important}');
  const l1 = await waitVoiceStart(page, /Welcome to the Tarrowby/i, 30000);
  if (!l1) throw new Error('line 1 never started; heard: ' + JSON.stringify(await page.evaluate(() => (window.__voiceEvents || []).map(e => e.text))));
  mark('l1_start', null, l1.start);
  const l2 = await waitVoiceStart(page, /normal and fine/i, 15000);
  if (!l2) throw new Error('line 2 did not start by itself (needs Continue?); buttons ' + JSON.stringify(await buttons(page)));
  mark('l2_start', { autoAdvanced: true, gapS: +((l2.start - l1.start) / 1000).toFixed(2) + ' (start to start)' }, l2.start);
  const l3 = await waitVoiceStart(page, /A screen someone reads/i, 15000);
  if (!l3) throw new Error('line 3 (the hook) did not start by itself; buttons ' + JSON.stringify(await buttons(page)));
  mark('l3_start', { startToStartS: +((l3.start - l2.start) / 1000).toFixed(2) }, l3.start);
  const cs = l3.start + CLAUSE_START_S * 1000, ce = l3.start + CLAUSE_END_S * 1000, wi = cs - LEAD_S * 1000;
  mark('clause_start', { est: true, fromCachedClipS: CLAUSE_START_S }, cs); mark('clause_end', { est: true, fromCachedClipS: CLAUSE_END_S }, ce);
  mark('window_in', { est: true, leadS: LEAD_S }, wi); mark('window_out', { est: true, windowS: WINDOW_S }, wi + WINDOW_S * 1000);

  // Measure the bar and Zainab at line 3 (the bar prints the whole ink line from line 3's start).
  const meas = await page.evaluate(() => {
    const re = /A screen someone reads/;
    const els = [...document.querySelectorAll('body *')].filter(e => e.offsetParent && re.test(e.innerText || '') && ![...e.children].some(c => re.test(c.innerText || '')));
    const e = els[0]; if (!e) return null;
    const b = e.getBoundingClientRect(); const cs = getComputedStyle(e);
    const rg = document.createRange(); rg.selectNodeContents(e); const rects = [...rg.getClientRects()].map(r => ({ x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }));
    const tx = Math.min(...rects.map(r => r.x)), tr = Math.max(...rects.map(r => r.x + r.w)), ty = Math.min(...rects.map(r => r.y)), tb = Math.max(...rects.map(r => r.y + r.h));
    // ancestor panel (the visible bar box): the nearest ancestor with a background or border
    let p = e, panel = null; for (let i = 0; i < 6 && p; i++, p = p.parentElement) { const s = getComputedStyle(p); if ((s.backgroundColor !== 'rgba(0, 0, 0, 0)' || parseFloat(s.borderTopWidth) > 0) && p.getBoundingClientRect().width > 200) { const pb = p.getBoundingClientRect(); panel = { cls: String(p.className).slice(0, 40), x: Math.round(pb.x), y: Math.round(pb.y), w: Math.round(pb.width), h: Math.round(pb.height) }; break; } }
    return { cls: String(e.className).slice(0, 50), box: { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) }, fontSize: cs.fontSize, lineHeight: cs.lineHeight, fontFamily: cs.fontFamily.slice(0, 50),
      textBox: { x: tx, y: ty, r: tr, b: tb, w: tr - tx, h: tb - ty }, lines: new Set(rects.map(r => r.y)).size, panel, text: e.innerText.replace(/\s+/g, ' ') };
  });
  mark('bar-box', meas);
  mark('skip-check', await page.evaluate(() => { const b = document.querySelector('#continue-button'); if (!b) return { present: false }; const r = b.getBoundingClientRect(); return { visibility: getComputedStyle(b).visibility, x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; }));
  if (meas) {
    const tb = meas.textBox; const pb = meas.panel;
    const fit = {};
    for (const [a, [x0, x1]] of Object.entries(ASPECTS)) fit[a] = { textInside: tb.x >= x0 && tb.r <= x1, barInside: pb ? (pb.x >= x0 && pb.x + pb.w <= x1) : null, textWpx: tb.w, windowWpx: x1 - x0, textXY: [tb.x, tb.r], verdict: tb.x >= x0 && tb.r <= x1 ? 'bar text whole: drop burned caption and mask' : 'not whole: keep burned caption and mask' };
    mark('fit', fit);
  }
  mark('name-box', await boxOf(page, /^Zainab/i));
  const zb = await page.evaluate(() => { const out = []; for (const e of document.querySelectorAll('img, canvas')) { if (!e.offsetParent) continue; const b = e.getBoundingClientRect(); if (b.width > 120 && b.height > 120) out.push({ tag: e.tagName, cls: String(e.className).slice(0, 40), x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height), inY120_1080: b.y >= 120 && b.y + b.height <= 1080 }); } return out; });
  mark('portrait-boxes', { boxes: zb });
  mark('buttons-at-l3', { b: await buttons(page) });

  const at = async (ms, label) => { while (Date.now() < ms) await sleep(20); mark(label); };
  await at(wi, 'frame:window-in');
  await at(wi + 1900, 'frame:window-mid');
  const barNow = () => page.evaluate(() => { const e = document.querySelector('.person-chat-dialogue-text'); return e ? e.innerText.replace(/\s+/g, ' ').slice(0, 60) : null; }).catch(() => null);
  // Measured hold point: poll the bar until line 4's subtitle replaces line 3's; the last line-3 frame is one frame (33 ms) before the swap.
  const swapT = await (async () => { const t0 = Date.now(); while (Date.now() - t0 < 6000) { const t = await page.evaluate(() => { const e = document.querySelector('.person-chat-dialogue-text'); return e ? e.innerText : ''; }).catch(() => ''); if (/walk you through/.test(t)) return Date.now(); await sleep(10); } return null; })();
  if (swapT) { mark('l3_last_frame', { measured: true, sinceL3StartS: +((swapT - 33 - l3.start) / 1000).toFixed(3), note: 'hold at or before this (CA0 28 Nov)' }, swapT - 33); mark('hold_frame', { measured: true, note: 'freeze here to the window end; fade take audio out by here + 0.08' }, swapT - 33); }
  else mark('l3_last_frame', { measured: false, note: 'subtitle swap not seen; measure from the trimmed frames' });
  await at(wi + WINDOW_S * 1000 - 100, 'frame:window-out');
  // Line 4 auto-advances ~0.54 s after line 3's end; log what the bar shows at window_out and when it first changes (the window must not include line 4's subtitle).
  mark('bar-at-window-out', { text: await barNow(), line4Started: await page.evaluate(() => (window.__voiceEvents || []).some(x => x.type === 'start' && /walk you through/.test(x.text))).catch(() => null) });
  // hold until line 3's audio has ended, +0.5 s
  const endEv = await (async () => { const t0 = Date.now(); while (Date.now() - t0 < 20000) { const e = await page.evaluate(() => (window.__voiceEvents || []).find(x => x.type === 'end' && /A screen someone reads/.test(x.text)) || null).catch(() => null); if (e) return e; await sleep(40); } return null; })();
  if (!endEv) throw new Error('line 3 audio never ended');
  mark('l3_audio_end', { durS: +(endEv.durMs / 1000).toFixed(3), clauseEndEstErrS: +((endEv.end - ce) / 1000).toFixed(3) }, endEv.end);
  while (Date.now() < endEv.end + 500) await sleep(20);
  mark('frame:l3-end');
  await closeBeforeMenu(page, bridge, mark, 0);
  await sleep(300);
  const ok = tw.log.some(l => l.status === 200 && /audio/.test(l.ct) && /A screen someone reads/.test(l.text));
  mark('tts-proof', { ok, log: tw.log.map(l => [l.status, l.ct, l.bytes, l.text.slice(0, 40)]) });
  await vw.stop(); tw.stop();
  await sleep(500); mark('end');
  if (!ok) throw new Error('hook line not voiced by /tts');
};
