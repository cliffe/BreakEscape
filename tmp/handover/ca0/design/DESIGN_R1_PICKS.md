# Owner design picks r1 (feedback/ca_design_r1 via BE0, 1 Dec 2026)

Picks name options in ca13_DESIGN_R1.md, ca16_DESIGN_R1.md and ca20_DESIGN_R1.md (same folder). "default" = the owner accepted the recommended option.

## ca13 (Brightwell, AI assistant)
- p1 A (default): untrusted content in, so check what comes out.
- p2 **B** (changed): A plus an approval step in the assistant window.
- p3 A (default): show what the assistant read and score the mismatch.
- p4 A (default): "the summary is not the source".
- p5 B (default): keep the toggle, make the outcome honest, add the attacker's reasoning.
- p6 **B** (changed): A plus a hallucination beat.
- ca13_copy_same: yes, apply the "authorised exercise"/"red team" replacement in ca13 too.

## ca16 (Quayholt, insider risk)
- p1 A (default): Ross's desk as a step-away after the mistake, before the flip.
- p2 **C** (changed): A and B both.
- p3 A (default): Ross and Craig as NPCs, Samira seen but not questioned.
- p4 **B** (changed): an open-plan second room, as ca15 does. Owner: "Scenarios that play out in multiple rooms will feel less boxed in."
- p5 A, owner note: remove every ", a fictional firm"; players know it's fiction because they're playing a game. Apply everywhere, not just ca16.
- p6 A (default): hold r2 until picks 1–3 are built, then write r3 around the in-room shots.

## ca20 (café, remote and mobile working)
- p1 A (default): a walkable café room.
- p2 A: a Wi-Fi panel on the laptop or phone. Owner: compatible with the physical pentest lab, where the player clicks an access point; with several APs in range the panel lists those in range and picking one acts the same as clicking that AP.
- p3 A: the player sets the trap first. Owner: reuse the rogue access point features already built for lab_physical_pentest.
- p4 A (default): Wi-Fi, the laptop at the counter and the call in the queue.
- p5 A (default): defend twin unchanged.
- p6 **B** (changed): hold the r8 render until the café is built, then re-script.
- p2/p3 are shared engine work with lab_physical_pentest: read its AP code first; PEN01 (uds:/run/user/1000/cc-socks/1481701.sock) knows it; the Wi-Fi panel needs tests and live proof in both scenarios.

## ca02
- ca02_inbox_hint (a) (default): keep Trust/Report/Delete, drop the always-on hint (show it as a hint layer after a wrong choice or a pause). Engine default in triage-kinds.js, so every CA inbox episode.

## Other
- The form's "ca_r6_ca15: Revise — 0:31 NPC dialog cut abruptly" is the ca12 r7 note (BE0 asking owner to confirm). Do not touch ca15.
- PixelLab: no yes yet for ca16 characters or ca20 café props. Send BE0 an exact list (asset, tool, size), one at a time.
- Scope of the fictional-firm removal (main b10b2b50c): ~220 ", a fictional company/practice/firm/haulier/insurer/..." appositives plus "X is a fictional company." scope-note sentences across ca00–ca20 (+ defends), ca_pre/ca_post quizzes, lab_social_engineering, mission.json descriptions, and the planning shells/generator (gen_e8_e17_shells.py, e*/defend.json). No voiced ink line uses it.

## Worktrees (off main b10b2b50c, 1 Dec)
| Worktree | Branch | Work |
|---|---|---|
| b-ca-copy | fix/ca-fictional-copy | fictional-firm removal everywhere; ca13 + ca16 "authorised exercise"/"red team" replacement (JSON/mission.json only; Gwen's ink line goes with the ca13 build) |
| b-ca02-hint | feat/ca02-inbox-hint-layer | inbox triage hint layer (engine) |
| b-ca13-r2 | feat/ca13-design-r1 | ca13 build |
| b-ca16-r2 | feat/ca16-design-r1 | ca16 build |
| b-ca20-cafe | feat/ca20-cafe | ca20 café + Wi-Fi panel + rogue AP reuse |
