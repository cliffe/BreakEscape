// Live proof (CA0 ca07): the voicemail play control on the kiosk triage card.
// For each of the 3 voicemail cards: select the card, press play, POST /tts must return 200 audio/mpeg, the card shows
// playing, a second press stops it, selecting another message stops it, closing the minigame stops it.
// R1 additions: narrow viewport Back to list stops audio, a double-click plays, a clip ending on its own returns to idle with 'Finished.'.
// R2 additions: waveform heights are whole pixels while playing; a verdict lock (same-card re-render) keeps the audio going with the
// control still showing Stop; an outside pause (audio.pause() from the page) gives 'Stopped.' and idle with no resume.
// Then page.reload() and one card plays again. The 3 hidden vm_voice_* objects must not show in the room or in any UI.
//   game: tools/playtest/new-game.sh ca07_voice_ceo_defend   (or ca07_voice_ceo; the full one needs the red-team phase done first)
//   node ca07-voicemail-proof.mjs <label> <gameId> <port> <outDir>
import { launch, sleep } from './_pl.mjs';
const [label, gid, port, out] = process.argv.slice(2);
let L = await launch(gid, port, out);
const res = { label, gid, steps: [] };
let fails = 0;
const step = (n, ok, o = {}) => { if (!ok) fails++; res.steps.push({ n, ok, ...o }); console.log(ok ? 'PASS' : 'FAIL', n, JSON.stringify(o).slice(0, 500)); };
const ids = ['e7_vm_ravinder_train', 'e7_vm_ravinder_cloned', 'e7_vm_lindiwe_gate'];
const voiceOf = { e7_vm_ravinder_train: 'vm_voice_ravinder_train', e7_vm_ravinder_cloned: 'vm_voice_ravinder_cloned', e7_vm_lindiwe_gate: 'vm_voice_lindiwe_gate' };
const tts = []; // every /tts response seen
const watch = () => L.page.on('response', async r => {
  if (!/\/tts(\?|$|\/)/.test(new URL(r.url()).pathname) && !/\/tts$/.test(r.url())) return;
  if (r.request().method() !== 'POST') return;
  tts.push({ t: Date.now(), status: r.status(), type: r.headers()['content-type'] || '', body: (r.request().postData() || '').slice(0, 120) });
});
watch();
const tstate = () => L.page.evaluate(() => window.MinigameFramework?.currentMinigame?.getTestState?.() ?? null).catch(() => null);
const resumeOverlay = async () => { for (let k = 0; k < 6; k++) { const ok = await L.page.evaluate(() => { const ov = document.querySelector('#session-resume-overlay'); if (!ov) return false; const b = [...ov.querySelectorAll('button, [role=button], a, div')].find(e => /^\s*Resume\s*$/i.test(e.textContent || '') && e.children.length === 0); if (b) b.click(); return true; }).catch(() => false); if (!ok) break; await sleep(1500); } };
const openKiosk = async () => {
  await resumeOverlay();
  for (let i = 0; i < 3; i++) { const st = await L.page.evaluate(() => window.__test.getState?.() ?? null).catch(() => null); if (st?.blockingUi) { await L.page.evaluate(() => window.__test.dismissBlockingUi(null)).catch(() => {}); await sleep(800); } else break; }
  const r = await L.page.evaluate(() => window.__test.interact('training_kiosk')); await sleep(1500);
  for (let k = 0; k < 6 && !(await L.page.$('.mail-row')); k++) { await L.page.getByRole('button', { name: /^(Start|Open the voicemail)$/ }).first().click({ timeout: 8000 }).catch(() => {}); await sleep(1500); }
  // The reader renders its rows behind the Brief step: press Start (.tri-start) so the Sort step shows the message pane.
  for (let k = 0; k < 4; k++) { const st = await L.page.$('.tri-start'); if (!st || !(await st.isVisible().catch(() => false))) break; await st.click({ timeout: 5000 }).catch(() => {}); await sleep(900); }
  return r;
};
// Select a message by id: click its inbox row (.mail-row[data-id]).
const select = async id => {
  const ok = await L.page.evaluate(i => { const el = document.querySelector(`.mail-row[data-id="${i}"]`); if (el) { el.click(); return true; } return false; }, id);
  await sleep(700); return ok;
};
const vmState = () => L.page.evaluate(() => { const b = document.querySelector('.tri-kind-voicemail'); const btn = document.querySelector('.tri-vm-play'); return b ? { state: b.dataset.vmState || 'idle', btn: btn?.textContent, pressed: btn?.getAttribute('aria-pressed'), label: btn?.getAttribute('aria-label'), status: document.querySelector('.tri-vm-status')?.textContent } : null; });
const hookAudio = () => { window.__aud = window.__aud || []; if (window.__audHooked) return; window.__audHooked = true; const o = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { if (!window.__aud.includes(this)) window.__aud.push(this); return o.apply(this, arguments); }; };
await L.page.addInitScript(hookAudio); await L.page.evaluate(hookAudio);
const audioPlaying = () => L.page.evaluate(() => (window.__aud || []).some(a => !a.paused && !a.ended && a.currentTime >= 0 && a.src));
const press = async () => { try { await L.page.click('.tri-vm-play', { timeout: 5000 }); return true; } catch (e) { step('press: click failed', false, { e: String(e).slice(0, 200) }); return false; } };
const waitState = async (want, ms = 15000) => { const t0 = Date.now(); let s; while (Date.now() - t0 < ms) { s = await vmState(); if (s?.state === want) return s; await sleep(250); } return s; };
const hiddenCheck = async tag => {
  const r = await L.page.evaluate(() => {
    const out = { sprites: [], dom: false };
    for (const [rid, room] of Object.entries(window.rooms || {})) {
      for (const [k, o] of Object.entries(room.objects || {})) {
        const sid = o?.scenarioId || o?.objectId || o?.name || o?.scenarioObject?.id || k;
        const nm = o?.scenarioObject?.id || o?.scenarioObject?.name || '';
        if (/vm_voice/.test(String(sid)) || /vm_voice/.test(String(nm)) || /Voicemail audio/.test(String(o?.scenarioObject?.name || ''))) out.sprites.push({ room: rid, key: k, sid: String(sid), visible: !!o.visible, active: o.active !== false, alpha: o.alpha });
      }
    }
    const txt = document.body.innerText || '';
    out.dom = /vm_voice|Voicemail audio/.test(txt);
    out.inventory = (window.gameState?.inventory?.items || window.inventory?.items || []).map(i => i?.scenarioObject?.id || i?.id || '').filter(x => /vm_voice/.test(x));
    return out;
  });
  step(`${tag}: hidden objects not visible`, r.sprites.every(s => !s.visible) && !r.dom && !r.inventory.length, r);
};
try {
  const r = await openKiosk();
  step('kiosk opened', !!r?.ok, r);
  const st = await tstate();
  const msgIds = (st?.triage?.messages ?? []).map(m => m.id);
  if (!msgIds.length) step('dom dump', true, { cls: await L.page.evaluate(() => [...new Set([...document.querySelectorAll('body *')].map(e => e.className).filter(c => typeof c === 'string' && /^(tri-|mail-|epr-)/.test(c)))].slice(0, 40)) });
  step('voicemail ids present', ids.every(i => msgIds.includes(i)), { msgIds });
  await hiddenCheck('in kiosk');
  await L.shot(`${label}_00_kiosk`);
  for (const id of ids) {
    const how = await select(id);
    step(`${id}: selected`, !!how, { how });
    const idle = await vmState();
    step(`${id}: card idle with control`, idle?.state === 'idle' && /Play voicemail/.test(idle.btn || ''), idle);
    await L.shot(`${label}_${id}_idle`);
    const n0 = tts.length;
    await press();
    const pl = await waitState('playing');
    const call = tts.slice(n0).find(c => /audio\/mpeg/.test(c.type)) || tts[tts.length - 1];
    step(`${id}: POST /tts 200 audio/mpeg`, !!call && call.status === 200 && /audio\/mpeg/.test(call.type), call || {});
    step(`${id}: tts body names the voice id`, !!call && call.body.includes(voiceOf[id]), { body: call?.body });
    if (pl?.state !== 'playing') step(`${id}: console tail`, true, { log: L.log.filter(l => /VMDBG/.test(l)).slice(-8), errs: L.errs });
    step(`${id}: playing state`, pl?.state === 'playing' && pl.pressed === null && /^Stop/.test(pl.label || ''), pl);
    await sleep(800);
    step(`${id}: audio element running`, await audioPlaying());
    await L.shot(`${label}_${id}_playing`);
    await press(); await sleep(600);
    const stp = await vmState();
    step(`${id}: second press stops`, stp?.state === 'idle' && !(await audioPlaying()), stp);
    // select another message stops it
    await press(); await waitState('playing');
    const other = msgIds.find(m => m !== id && !ids.includes(m)) || msgIds.find(m => m !== id);
    await select(other); await sleep(800);
    step(`${id}: selecting another message stops audio`, !(await audioPlaying()), { other });
    await select(id); await sleep(600);
    const back = await vmState();
    step(`${id}: card idle again after returning`, back?.state === 'idle', back);
    // closing the minigame stops it
    await press(); await waitState('playing');
    await L.page.evaluate(() => window.__test.minigame.close()).catch(() => {}); await sleep(900);
    step(`${id}: closing minigame stops audio`, !(await audioPlaying()));
    await openKiosk(); await sleep(500);
  }
  // ── R1 fixes: narrow layout, double-click, natural end ──
  await L.page.evaluate(() => window.__test.minigame.close()).catch(() => {}); await sleep(900);
  await L.page.setViewportSize({ width: 700, height: 900 }); await sleep(1200);
  await openKiosk(); await sleep(500);
  const nid = ids[0];
  await select(nid);
  const backBtn = await L.page.$('.mail-back');
  step('narrow: Back to list is visible', !!backBtn && await backBtn.isVisible().catch(() => false));
  await press(); const npl = await waitState('playing');
  step('narrow: playing before Back to list', npl?.state === 'playing' && await audioPlaying(), npl);
  await L.shot(`${label}_narrow_playing`);
  await L.page.click('.mail-back', { timeout: 5000 }).catch(e => step('narrow: back click failed', false, { e: String(e).slice(0, 200) }));
  await sleep(800);
  step('narrow: Back to list stops the audio', !(await audioPlaying()));
  await L.shot(`${label}_narrow_after_back`);
  await select(nid); await sleep(500);
  step('narrow: card idle after returning', (await vmState())?.state === 'idle', await vmState());
  // A double-click must play, not cancel itself.
  const d0 = tts.length;
  await L.page.dblclick('.tri-vm-play', { timeout: 5000 }).catch(e => step('dblclick failed', false, { e: String(e).slice(0, 200) }));
  const dpl = await waitState('playing');
  step('double-click: plays', dpl?.state === 'playing' && await audioPlaying(), dpl);
  step('double-click: one /tts request, 200', tts.slice(d0).filter(c => c.status === 200).length === 1, { n: tts.length - d0 });
  await L.shot(`${label}_dblclick_playing`);
  // Let the shortest clip (0:17) end on its own.
  const t0 = Date.now(); const fin = await waitState('idle', 45000);
  step('natural end: card back to idle with Finished.', fin?.state === 'idle' && /Finished/.test(fin.status || '') && !(await audioPlaying()), { ms: Date.now() - t0, ...fin });
  await L.shot(`${label}_finished`);
  // ── R2: whole-pixel waveform, verdict lock while playing, outside pause ──
  await press(); const wpl = await waitState('playing');
  step('R2: playing again for the wave, lock and pause checks', wpl?.state === 'playing' && await audioPlaying(), wpl);
  const heights = new Set(); let whole = true;
  for (let k = 0; k < 14; k++) {
    const hs = await L.page.evaluate(() => [...document.querySelectorAll('.tri-vm-bar')].map(b => getComputedStyle(b).height));
    for (const h of hs) { heights.add(h); if (!/^\d+px$/.test(h) || parseInt(h, 10) % 2) whole = false; }
    await sleep(60);
  }
  step('R2 wave: every sampled bar height is a whole, even px value', whole && heights.size > 1, { distinct: [...heights].slice(0, 12) });
  await L.shot(`${label}_wave_playing`);
  const a0 = (await tstate())?.triage?.answers;
  const verdictBtn = await L.page.$('.tri-verdict');
  if (verdictBtn) { await verdictBtn.click({ timeout: 5000 }).catch(() => {}); await sleep(500); const cf = await L.page.$('.tri-confirm'); if (cf && await cf.isVisible().catch(() => false)) { await cf.click({ timeout: 5000 }).catch(() => {}); await sleep(900); } }
  const a1 = (await tstate())?.triage?.answers;
  const locked = (Array.isArray(a1) ? a1.length : Object.keys(a1 || {}).length) > (Array.isArray(a0) ? a0.length : Object.keys(a0 || {}).length);
  const afterLock = await vmState();
  step('R2 verdict lock: the verdict locked', locked, { before: a0, after: a1 });
  step('R2 verdict lock: audio keeps playing and the control still shows Stop', afterLock?.state === 'playing' && /^Stop/.test(afterLock.btn || '') && await audioPlaying(), afterLock);
  await L.shot(`${label}_verdict_lock_playing`);
  // An outside pause (a headset button or media key), done from the page.
  const sc = tts.length;
  await L.page.evaluate(() => { (window.__aud || []).forEach(a => { if (!a.paused) a.pause(); }); });
  await sleep(700);
  const paused = await vmState();
  step('R2 outside pause: card idle with "Stopped."', paused?.state === 'idle' && /^Stopped\.$/.test(paused.status || ''), paused);
  await sleep(1500);
  const later = await vmState();
  step('R2 outside pause: no resume, no audio, no new /tts request', later?.state === 'idle' && !(await audioPlaying()) && tts.length === sc, { later, src: await L.page.evaluate(() => (window.__aud || []).map(a => a.paused)) });
  await L.shot(`${label}_outside_pause`);
  await L.page.evaluate(() => window.__test.minigame.close()).catch(() => {}); await sleep(900);
  await L.page.setViewportSize({ width: 1280, height: 800 }); await sleep(1200);
  await openKiosk(); await sleep(500);
  await hiddenCheck('after plays, kiosk open');
  await L.page.evaluate(() => window.__test.minigame.close()).catch(() => {}); await sleep(800);
  await hiddenCheck('room (kiosk closed)');
  await L.shot(`${label}_room`);
  // Reload, then play one card again on the real path.
  await L.page.reload({ waitUntil: 'domcontentloaded' });
  for (let t = 0; t < 120; t++) { if (await L.page.evaluate(() => !!(window.gameScenario && window.rooms && window.__test && window.player?.body) && !window.__test.getState?.()?.activeMinigame).catch(() => false)) break; const sh = await L.page.evaluate(() => { const p = document.querySelector('.title-screen-prompt'); return !!p && getComputedStyle(p).visibility !== 'hidden'; }).catch(() => false); if (sh) await L.page.keyboard.press('Space'); await sleep(1000); }
  await sleep(3000);
  await L.page.evaluate(() => window.phoneRinger?.close?.()).catch(() => {});
  await L.page.evaluate(() => window.__test.throttleFps(20)).catch(() => {});
  // The Mission Brief popup reappears after a reload (intended): close it before using the kiosk.
  for (let k = 0; k < 6; k++) { const ov = await L.page.$('#session-resume-overlay'); if (!ov) break; await L.page.getByRole('button', { name: /^Resume$/ }).first().click({ timeout: 4000 }).catch(() => {}); await sleep(1500); }
  for (let k = 0; k < 5; k++) { const am = await L.page.evaluate(() => window.__test.getState?.()?.activeMinigame?.id ?? null).catch(() => null); if (!am) break; await L.page.evaluate(() => window.__test.minigame.close()).catch(() => {}); await sleep(900); }
  await hiddenCheck('after reload, room');
  const r2 = await openKiosk(); step('after reload: kiosk opened', !!r2?.ok, r2);
  const cand = ids[2];
  await select(cand);
  const n1 = tts.length; await press(); const pl2 = await waitState('playing');
  const c2 = tts.slice(n1).find(c => /audio\/mpeg/.test(c.type));
  step('after reload: POST /tts 200 audio/mpeg', !!c2 && c2.status === 200 && /audio\/mpeg/.test(c2.type), c2 || {});
  step('after reload: playing state', pl2?.state === 'playing', pl2);
  await L.shot(`${label}_reload_playing`);
  await press(); await sleep(500);
  step('after reload: stops', (await vmState())?.state === 'idle');
} catch (e) { step('script error', false, { e: String(e).slice(0, 400) }); }
res.tts = tts; res.errs = L.errs.slice(0, 10); res.fails = fails;
L.save(`${label}_result.json`, res);
console.log('FAILS', fails, 'TTS', JSON.stringify(tts.map(t => [t.status, t.type])));
await L.browser.close();
process.exit(fails ? 1 : 0);
