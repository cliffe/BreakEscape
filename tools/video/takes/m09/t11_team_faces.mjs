// t11_team_faces (m09, keyless): the Citadel team flash. Fresh briefing, skipped fast (350 ms per line). Since the briefing trim (e0b0d080b0)
// the default path is start > the_suspect > the_team (Anchor's objection, Netherton, Lantern's cracker) > the_answer; Malhotra and Arakawa
// speak only in the opt-in team topic, so the take then picks [Before I answer, a few questions.] > [Tell me about the team.] (team_topic:
// Netherton "Quintero leads on the ground", Malhotra, HaX, Malhotra, Arakawa). Holds 1.4 s on each portrait as the speaker changes, in this
// order: Anchor (Quintero), Lantern (Kowalczyk), Malhotra, Arakawa. Picture only (the edit uses no audio). Stops after Arakawa, still in team_topic.
// Entry state (new-game): none (the briefing opens by itself on a fresh game; no setup(), it must not be closed).
// Record: BE_SPRITE=female_hacker_hood_v2 tools/video/takes/run-take.sh m09 t11_team_faces "" ""
// Marks: briefing-open, choice:*, face:<speaker> (the portrait is up), team-done. Read the four speaker names from the marks.
import { sleep } from '../lib/lib.mjs';
export default async (page, bridge, mark) => {
  let d = null; for (let i = 0; i < 200; i++) { d = (await bridge.getState()).dialogue; if (d) break; await sleep(100); }
  if (!d) throw new Error('briefing never opened'); mark('briefing-open');
  const want = [/Anchor|Quintero/i, /Lantern|Kowalczyk/i, /Malhotra/i, /Arakawa/i]; const seen = new Set(); const t0 = Date.now();
  const menus = [/^Before I answer, a few questions/i, /^Tell me about the team/i];
  while (Date.now() - t0 < 300000 && seen.size < 4) {
    d = (await bridge.getState()).dialogue; if (!d) { await sleep(150); continue; }
    if (d.awaitingChoice) {
      const re = menus.find(r => d.choices.some(c => r.test(c.text)));
      if (!re) throw new Error('unexpected menu ' + JSON.stringify(d.choices.map(c => c.text)));
      await sleep(300); const ch = await bridge.minigame.choose(re); mark('choice:' + (ch && ch.chose)); continue;
    }
    const idx = want.findIndex(r => r.test(d.speaker || ''));
    if (idx >= 0 && !seen.has(idx)) { seen.add(idx); mark('face:' + d.speaker); await sleep(1400); }
    if (seen.size >= 4) break;
    if (d.canContinue) await bridge.minigame.continue_().catch(() => {});
    await sleep(350);
  }
  if (seen.size < 4) throw new Error('faces seen: ' + seen.size);
  mark('team-done'); await sleep(300);
};
