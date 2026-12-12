import { launch, sleep } from '/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/ca-regate/tools/playtest/ca0_proofs/_pl.mjs';
const [gid, port, out, tag, only] = process.argv.slice(2);
const L = await launch(gid, port, out);
const ev = (f, a) => L.page.evaluate(f, a);
const invResp = [];
L.page.on('response', async r => { if (/\/inventory/.test(r.url()) && r.request().method() === 'POST') { let b = ''; try { b = await r.text(); } catch (e) {} invResp.push({ status: r.status(), req: r.request().postData(), body: b.slice(0, 600) }); } });
// instrument
await ev(() => {
  window.__fired = [];
  const ph = window.plantHiding; const oi = ph.interact.bind(ph);
  ph.interact = async (s) => { const id = s?.scenarioData?.id || s?.objectId; window.__fired.push({ h: 'plantHiding.interact', id }); const r = await oi(s); window.__fired.push({ h: 'plantHiding.interact result', id, r }); return r; };
  const oc = ph.claims.bind(ph);
  ph.claims = (s) => { const r = oc(s); window.__fired.push({ h: 'claims', id: s?.scenarioData?.id || s?.objectId, r }); return r; };
  const hoi = window.handleObjectInteraction;
  window.handleObjectInteraction = function (s) { window.__fired.push({ h: 'handleObjectInteraction(window)', id: s?.scenarioData?.id || s?.objectId }); return hoi.apply(this, arguments); };
  for (const fn of ['gameConfirm', 'gameAlert', 'gameDisplay']) { const o = window[fn]; if (typeof o === 'function') window[fn] = function (...a) { window.__fired.push({ h: fn, a: String(a[0]).slice(0, 120) }); return o.apply(this, a); }; }
});
const snap = id => ev(i => {
  const ph = window.plantHiding; const s = window.rooms.cafe.objects[i];
  return { id: i, interactable: s?.interactable, _hidingSpot: s?._hidingSpot, hasScenarioData: !!s?.scenarioData, spotsFor: s ? ph.spotsFor(s) : null, hosted: !!(s && ph.hostedEntry(s)), claims: s ? (() => { const f = ph.claims; return f.call(ph, s); })() : null,
    held: ph.heldHideable(), hiddenKeys: [...ph.hidden.keys()], hid: s ? ph.hidden.size : null,
    globals: { open: window.gameState.globalVariables.ca20_cafe_open, twin: window.gameState.globalVariables.ca20_twin_guest } };
}, id);
const confirmDom = () => ev(() => { const o = document.querySelector('.game-confirm-overlay, [class*=confirm]'); const dlg = [...document.querySelectorAll('[class*=confirm]')].filter(e => e.offsetParent); return dlg.map(e => ({ c: e.className, t: (e.innerText||'').slice(0,200) })).slice(0,4); });
const toasts = () => ev(() => [...document.querySelectorAll('[class*=toast],[class*=alert],[class*=game-display]')].filter(e => e.offsetParent).map(e => (e.innerText||'').slice(0,160)));
const drain = () => ev(() => { const f = window.__fired; window.__fired = []; return f.filter(x => x.h !== 'claims' || true); });
const R = { tag, inv0: await ev(() => ({ held: window.plantHiding.heldHideable(), retired: window.plantHiding._heldEntries().length, hideable: window.plantHiding.hideables.get('ca20_kit_rogue_ap') ? { spots: window.plantHiding.hideables.get('ca20_kit_rogue_ap').spots } : null, hidden: [...window.plantHiding.hidden.keys()], planted: window.gameState?.plantedItems })), plants: {} };
const plants = only ? [only] : ['cafe_planter', 'cafe_plant_dressing', 'cafe_window_plant'];
for (const id of plants) {
  const rec = { id };
  for (let k=0;k<5;k++){ const a=await ev(()=>window.__test.getState().activeMinigame); if(!a) break; await ev(()=>window.__test.minigame.close()).catch(()=>{}); await sleep(800);} 
  rec.before = await snap(id);
  rec.moveNear = await ev(i => window.__test.moveToNear(i), id).then(r => ({ ok: r?.ok, reason: r?.reason }));
  await sleep(400); await drain();
  rec.afterMove = await snap(id);
  rec.pos = await ev(i=>{const s=window.rooms.cafe.objects[i];return {player:{x:window.player.x,y:window.player.y},sprite:{x:s.x,y:s.y}, near: window.__test.getState({radius:200,limit:60}).nearby.filter(n=>n.id===i).map(n=>({dist:n.distance,inRange:n.inRange}))}},id);
  // E key (real keyboard)
  await L.page.keyboard.press('e'); await sleep(1500);
  rec.E = { fired: await drain(), confirm: await confirmDom(), toasts: await toasts() };
  await L.shot(`${tag}_${id}_E`);
  // dismiss: click Leave it if confirm up
  const leave = await L.page.$('button:has-text("Leave it")');
  if (leave && await leave.isVisible()) { await leave.click(); await sleep(700); rec.E.leftIt = true; }
  else { // close whatever else popped (examine/alert)
    await ev(() => { document.querySelectorAll('button').forEach(b => { if (b.offsetParent && /close|ok|×|x/i.test((b.innerText||'').trim()) && (b.innerText||'').trim().length < 6) b.click(); }); }); await sleep(500);
    await ev(() => { try { window.__test.minigame?.close?.(); } catch(e){} });
  }
  await drain();
  // real pointer click through bridge interact
  rec.click = await ev(i => window.__test.interact(i), id).then(r => ({ ok: r?.ok, mode: r?.mode, reason: r?.reason, via: r?.via, picked: r?.picked, aim: r?.aim, targetUnverified: r?.targetUnverified }));
  await sleep(1500);
  rec.click.fired = await drain(); rec.click.confirm = await confirmDom(); rec.click.toasts = await toasts();
  await L.shot(`${tag}_${id}_click`);
  const hide = await L.page.$('button:has-text("Hide it")');
  if (hide && await hide.isVisible()) {
    await hide.click(); await sleep(2500);
    rec.hide = { posts: invResp.slice(), fired: await drain(), toasts: await toasts() };
    await L.shot(`${tag}_${id}_hidden`);
    rec.afterHide = await snap(id);
    rec.afterHide.state = await ev(() => ({ hidden: [...window.plantHiding.hidden.values()], overlay: !!window.rooms.cafe.objects.ca20_planted_ap, inv: (window.inventory?.items||[]).map(i=>i.scenarioData?.id), g: Object.fromEntries(Object.entries(window.gameState.globalVariables).filter(([k]) => /ca20_(twin|trap|planted|cafe_open)|plant_the_box/.test(k))) }));
    // tap plant again: console
    rec.reclick = await ev(i => window.__test.interact(i), id).then(r => ({ ok: r?.ok, reason: r?.reason, via: r?.via }));
    await sleep(1500); rec.reclick.fired = await drain(); rec.reclick.mg = await ev(() => window.__test.getState().activeMinigame ?? null);
    await L.shot(`${tag}_${id}_console`);
  }
  R.plants[id] = rec;
  console.log(JSON.stringify(rec).slice(0, 2500));
}
R.tasks = await ev(() => { try { const o = window.__test.getState().objectives; return JSON.stringify(o).slice(0, 1500); } catch (e) { return String(e); } });
R.errs = L.errs; R.consoleErrors = L.log.filter(l => /\[(error|warning|pageerror)\]/.test(l)).slice(0, 40); R.posts = L.posts; R.invResp = invResp;
L.save(`result_${tag}.json`, R);
await L.browser.close();
console.log('DONE');
