# Lodge spike S0d results (phone NPCs on the quay, resume into the foyer)

Scenario `scenarios/test_resume_foyer` (a quay start room with two phone contacts and a patrolling net-mender, a one-way gate
door into a foyer, a vestry beyond; `resumeSpawn` and `combat.respawnCheckpoint` as lists keyed on `test_inside` and
`test_gone_below`). Live proof `tools/playtest/lodge-s0d-proof.mjs` (keyless server :3123, game 1722, headless Chromium,
Node 22), 22 of 22 checks passed; data test `test/js/lodge-s0d-resume-scenario.test.mjs`. No engine change was needed.

| # | Claim | Result |
|---|---|---|
| 1 | Start-room phone NPCs register at boot; the `game_loaded` timedConversation rings on a fresh game | PASS (ring offer logged, `.incoming-call-answer` on screen; answering sets `test_briefed`) |
| 2 | After the one-way walk-in and a reload: resumes in the foyer; the foyer is served; phone NPCs answer | PASS (spawn 2.0, 6.0; no refused-room fallback; server `unlockedRooms` = quay, foyer; handler thread restored as an answered call and replies to a choice; the foyer phone dials Siobhan's line and the call connects) |
| 3 | A start-room walking NPC shows no duplicate or ghost sprite after a resume | PASS (fresh: one sprite in the quay; after resume, KO respawn and vestry resume: registered, **no sprite at all**, none in the foyer or vestry) |
| 4 | `respawnCheckpoint` as a list: a KO respawns at the right entry | PASS (foyer once inside: 2.0, 6.0; vestry once `test_gone_below` is set: 4.0, 4.0; full HP; a plain reload also resumes in the vestry, so the list form of `resumeSpawn` works) |
| 2c | The one-way door still bars the way back out | PASS |

Notes for T0:
- The net-mender is not built on a resume (the quay room is not built), so after a resume he does not exist until the player
  could return to the quay, which the one-way door forbids. Nothing in the plan needs him after entry.
- The brief call, once answered, shows in the thread as "Incoming call, 0:01" with the knot's lines; a call that rang with
  nobody answering shows as a missed call. Test harness: the DOM ringer's answer button is `.incoming-call-answer` (the
  `.phone-incoming-call-answer` class is the in-phone one), and a generic `dismissBlockingUi` during the ring declines it.
- A `call` entry's `unavailable` must be `no_answer` or `hidden` (validator rule); the desk line needs a `no_answer` knot.
