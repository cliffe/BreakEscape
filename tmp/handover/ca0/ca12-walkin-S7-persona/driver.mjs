import { init, ev } from './lib.mjs';
import { createInterface } from 'node:readline';
import { appendFileSync } from 'node:fs';
const [gid, port, out] = process.argv.slice(2);
const h = await init(gid, port, out, 'p');
const T0 = Date.now();
h.ts = () => ((Date.now() - T0) / 1000).toFixed(1);
let n = 0;
h.s = (name) => h.shot(`${String(++n).padStart(2, '0')}_${name}`);
h.note = (k, v) => appendFileSync(`${out}/timeline.txt`, `[${h.ts()}s] ${k} ${typeof v === 'string' ? v : JSON.stringify(v)}\n`);
h.near = () => ev(h, () => { const p = window.player, o = {}; for (const [rid, rm] of Object.entries(window.rooms || {})) for (const s of rm.npcSprites || []) if (/thandiwe|julian|lorna|ca12d_/.test(s.npcId) && s.visible) o[s.npcId] = { d: Math.round(Math.hypot(s.x - p.x, s.y - p.y)), at: [Math.round(s.x), Math.round(s.y)] }; return { me: [Math.round(p.x), Math.round(p.y)], o }; });
// step through a dialogue; policy: array of regexes tried in order against choices (first match), else first choice? no: stop
h.transcript = async (policy = [], max = 30) => {
  const lines = [];
  for (let i = 0; i < max; i++) {
    if (!(await h.mg())) break;
    const d = await h.dlg(); if (!d) { await ev(h, () => window.__test.minigame.pressKey(' ')); await h.t(500); continue; }
    lines.push(`${d.speaker}: ${d.text}` + (d.choices.length ? `  [${d.choices.join(' | ')}]` : ''));
    if (d.choices.length) {
      const pol = policy.find((re) => d.choices.some((c) => re.test(c)));
      if (!pol) { lines.push('(stopped at choices)'); break; }
      policy = policy.filter((x) => x !== pol);
      const c = d.choices.find((c) => pol.test(c));
      const r = await ev(h, (s) => window.__test.minigame.choose(new RegExp(s, 'i')), c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
      lines.push(`  >> PICK ${c} ${r?.ok}`); await h.t(800);
    } else { await ev(h, () => window.__test.minigame.pressKey(' ')); await h.t(600); }
  }
  h.note('transcript', lines);
  return lines;
};
console.log('READY');
const rl = createInterface({ input: process.stdin });
for await (const line of rl) {
  if (!line.trim()) continue; if (line.trim() === 'quit') break;
  try { const AF = Object.getPrototypeOf(async () => {}).constructor; const r = await new AF('h', 'ev', `return (${line});`)(h, ev); console.log('>>', typeof r === 'string' ? r : JSON.stringify(r)); }
  catch (e) { console.log('ERR', String(e).slice(0, 400)); }
  console.log('--END--');
}
await h.browser.close(); process.exit(0);
