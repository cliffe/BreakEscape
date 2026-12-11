// ca12 walk-in S4 proof library. Real mouse taps, real page reloads.
import { open, load, dismiss, ev } from '/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca12-s7/tools/playtest/m01-ol-lib.mjs';
import { writeFileSync } from 'node:fs';
export async function init(gid, port, out, tag, viewport = { width: 1400, height: 1000 }) {
  const h = await open(gid, port);
  await h.page.setViewportSize(viewport);
  await ev(h, () => window.__test.throttleFps?.(20));
  await dismiss(h);
  h.out = out; h.tag = tag; h.R = { gid, tag, steps: [] };
  h.log = (k, v = {}) => { h.R.steps.push({ k, ...v }); console.log(k, JSON.stringify(v).slice(0, 600)); };
  h.shot = (n) => h.page.screenshot({ path: `${out}/${tag}_${n}.png` });
  h.save = () => writeFileSync(`${out}/result_${tag}.json`, JSON.stringify(h.R, null, 1));
  h.G = (n) => ev(h, (n) => window.gameState.globalVariables[n], n);
  h.until = async (fn, ms = 60000, step = 250) => { const t0 = Date.now(); for (;;) { const v = await fn(); if (v) return v; if (Date.now() - t0 > ms) return false; await h.t(step); } };
  h.mg = () => ev(h, () => window.__test.minigame.isActive());
  h.dlg = () => ev(h, () => { const d = window.__test.minigame.getState()?.dialogue; return d ? { speaker: d.speaker, text: (d.text || '').slice(0, 200), choices: (d.choices || []).map((c) => c.text) } : null; });
  h.where = () => ev(h, () => {
    const o = {};
    for (const [rid, rm] of Object.entries(window.rooms || {})) for (const s of rm.npcSprites || []) if (/ca12d_|lorna/.test(s.npcId)) o[s.npcId] = { room: rid, x: Math.round(s.x), y: Math.round(s.y), vis: !!s.visible };
    const p = window.player; return { npcs: o, player: [Math.round(p.x), Math.round(p.y)], room: window.__test.getState().room };
  });
  h.globals = () => ev(h, () => { const g = window.gameState.globalVariables, o = {}; for (const k of Object.keys(g)) if (/^ca12d_/.test(k) && !/_t_/.test(k)) o[k] = g[k]; o.pct = g.episode_e12_visitor_tailgater_defend_defend_percent; o.complete = g.episode_e12_visitor_tailgater_defend_defend_complete; return o; });
  h.tapWorld = async (wx, wy) => {
    const c = await ev(h, ([wx, wy]) => { const g = window.game, cam = (g.cameras ? g : g.scene.scenes[0]).cameras.main, r = (g.canvas || document.querySelector('#game-container canvas')).getBoundingClientRect(); const sc = r.width / cam.width; return { x: r.left + (wx - cam.scrollX) * sc, y: r.top + (wy - cam.scrollY) * sc }; }, [wx, wy]);
    await h.page.mouse.move(c.x, c.y); await h.page.mouse.click(c.x, c.y); return c;
  };
  h.reload = async () => { await load(h, h.url); await ev(h, () => window.__test.throttleFps?.(20)); await h.t(1500); };
  h.tapNpc = async (id, { frontDy = 0 } = {}) => {
    const w = await h.where(); const n = w.npcs[id];
    if (frontDy) { await h.tapWorld(n.x, n.y + frontDy); await h.until(async () => { const a = (await h.where()).player; await h.t(400); const b = (await h.where()).player; return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) < 2; }, 12000, 100); }
    const before = (await h.where()).player;
    const c = await h.tapWorld(n.x, n.y);
    let opened = false, cant = false;
    for (let i = 0; i < 100; i++) { await h.t(100); cant = cant || await ev(h, () => /Can.t reach/i.test(document.body.innerText)); if (await h.mg()) { opened = true; break; } }
    await h.t(600);
    const d = await h.dlg();
    const after = (await h.where()).player;
    return { id, npcAt: [n.x, n.y], click: [Math.round(c.x), Math.round(c.y)], playerBefore: before, playerAfter: after, opened, cantReach: cant, speaker: d?.speaker, text: d?.text, choices: d?.choices };
  };
  h.walkAway = async () => { await h.tapWorld(140, 150); await h.until(async () => { const a = (await h.where()).player; await h.t(400); const b = (await h.where()).player; return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) < 2; }, 8000, 100); await h.t(300); };
  h.closeChat = async () => { for (let i = 0; i < 6; i++) { if (!(await h.mg())) break; await ev(h, () => window.__test.minigame.pressKey(' ')).catch(() => {}); await h.t(400); if (!(await h.mg())) break; const d = await h.dlg(); if (!d || !d.choices.length) { await ev(h, () => window.__test.minigame.close()).catch(() => {}); await h.t(400); } } };
  h.pickRe = async (re) => {
    for (let i = 0; i < 16; i++) {
      const d = await h.dlg(); if (!d) return { ok: false, why: 'no-dialogue' };
      if (d.choices.some((c) => re.test(c))) { const r = await ev(h, (s) => window.__test.minigame.choose(new RegExp(s, 'i')), re.source); await h.t(900); return { ok: r?.ok, chose: r?.chose }; }
      await ev(h, () => window.__test.minigame.pressKey(' ')); await h.t(500);
    }
    return { ok: false, why: 'no-matching-choice', last: await h.dlg() };
  };
  h.pickIdx = async (i) => {
    for (let k = 0; k < 16; k++) {
      const d = await h.dlg(); if (!d) return { ok: false, why: 'no-dialogue' };
      if (d.choices.length >= 4) { const t = d.choices[i]; const r = await ev(h, (s) => window.__test.minigame.choose(new RegExp(s, 'i')), t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')); await h.t(900); return { ok: r?.ok, chose: t }; }
      await ev(h, () => window.__test.minigame.pressKey(' ')); await h.t(500);
    }
    return { ok: false, why: 'no-4-choices', last: await h.dlg() };
  };
  h.kioskText = async (stopRe = /Visitors seen/i, max = 8) => { await ev(h, () => window.__test.interact('training_kiosk')); await h.until(() => h.mg(), 10000); await h.t(1500); for (let i = 0; i < max; i++) { const t = await ev(h, () => document.body.innerText); if (stopRe.test(t)) break; const b = await h.page.$('.epr-next, .epr-start, .tri-start'); if (!b) break; await b.click({ timeout: 4000 }).catch(() => {}); await h.t(900); } return ev(h, () => (document.querySelector('.epr-root, .minigame-container, #minigame-container') || document.body).innerText.slice(0, 2500)); };
  h.logPicks = async (picks) => { // picks: array of regexes on tell choices; ends with That's it / Nothing
    const res = [];
    for (const re of picks) { res.push(await h.pickRe(re)); await h.t(300); }
    res.push(await h.pickRe(picks.length ? /That's it/ : /Nothing|That's it/)); await h.t(300);
    return res;
  };
  return h;
}
export { ev, dismiss, load };
