// Live proof (CA0 ca20 voice): Zainab's welcome line (ink:79) is voiced from cache, and the café onceOnly barks play with cached clips.
// node ca20-voice-proof.mjs <gid> <port> <outDir>   (game started with --start-room cafe)
import { launch, sleep } from './_pl.mjs';
const [gid, port, out] = process.argv.slice(2);
const L = await launch(gid, port, out); const { page } = L;
const tts = [];
page.on('response', async r => {
  if (!/\/tts/.test(r.url()) || r.request().method() !== 'POST') return;
  let body = ''; try { body = (r.request().postData() || '').slice(0, 260); } catch (_) {}
  tts.push({ t: Date.now(), status: r.status(), ct: r.headers()['content-type'], len: r.headers()['content-length'] || null, hdr: Object.fromEntries(Object.entries(r.headers()).filter(([k]) => /tts|cache|voice/i.test(k))), body });
});
const ev = f => page.evaluate(f).catch(e => ({ err: String(e).slice(0, 200) }));
const res = {};
const room = () => ev(() => window.currentPlayerRoom);
const bodyText = () => ev(() => document.body.innerText.replace(/\n+/g, ' | '));
const t0 = Date.now();
await sleep(1500);
// 2. Zainab, line 79
res.zi = await ev(() => window.__test.interact('zainab_hussain'));
console.log('ZAINAB interact', JSON.stringify(res.zi).slice(0, 300));
await sleep(5000);
await L.shot('10_zainab_line79');
res.zTxt = (await bodyText() || '').slice(0, 900);
console.log('ZTEXT', res.zTxt);
const zTts = tts.length;
await sleep(6000);
await L.shot('11_zainab_line79_b');
await ev(() => window.__test.minigame.close?.());
await sleep(1500);
// 3. open the café beat, go back in: room_entered:cafe fires the onceOnly barks
await ev(() => { const gs = window.gameState; const old = gs.globalVariables.ca20_cafe_open; gs.globalVariables.ca20_cafe_open = true; window.eventDispatcher.emit('global_variable_changed:ca20_cafe_open', { name: 'ca20_cafe_open', value: true, oldValue: old }); });
await sleep(1500);
res.doorE = await ev(() => window.__test.interact('door:training_room->cafe'));
await sleep(2500);
res.enter = await ev(() => window.__test.interact('cafe_espresso'));
for (let i = 0; i < 20 && (await room()) !== 'cafe'; i++) await sleep(1000);
res.room2 = await room();
console.log('ROOM2', res.room2, JSON.stringify(res.doorE).slice(0, 160), JSON.stringify(res.enter).slice(0, 160));
const tBack = Date.now();
const seen = new Set();
res.frames = [];
for (let i = 0; i < 60; i++) {
  await sleep(1000);
  const bub = await ev(() => [...new Set([...document.querySelectorAll('[class*=bubble],[class*=bark],[class*=speech]')].filter(e => e.offsetParent !== null).map(e => e.innerText).filter(Boolean))]);
  const fresh = (Array.isArray(bub) ? bub : []).filter(x => !seen.has(x));
  fresh.forEach(x => seen.add(x));
  if (fresh.length) await L.shot(`20_cafe_bubble_${String(res.frames.length).padStart(2, '0')}`);
  res.frames.push({ s: Math.round((Date.now() - tBack) / 1000), fresh, tts: tts.length });
}
console.log('LOG', L.log.filter(l => /bark|croissant|queue|alarm code|Welcome to/i.test(l)).slice(-30).join('\n'));
L.save('result.json', res);
L.save('tts.json', { zainabTtsCountAtLine: zTts, tts });
console.log('TTS', JSON.stringify(tts).slice(0, 3000));
console.log('FRAMES', JSON.stringify(res.frames.filter(f => f.fresh.length)));
await L.browser.close();
