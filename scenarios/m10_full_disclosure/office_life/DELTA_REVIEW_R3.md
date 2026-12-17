# m10 office delta plan: review R3 (orchestrator, inline)

Checked at 3c4b48a692 against the R2 findings.

- M1 (warning count): fixed. Plan and handover now expect 79 warnings, the base 77 plus two intended CHECK 5 warnings on the `npc_attacked:darren_price` and `npc_attacked:sofia_marchetti` patterns. A node test pins the struck setters as non-once with `cooldown: 0`. CHECK 5 read at `scripts/validate_scenario.rb:2674-2692`: it warns on any onceOnly handler that overlaps another handler on the same pattern, as R2 said.
- m1 (credits after Restart): fixed. L1 gains (e), reading the credits after a Restart with no second hit.
- m2 (citation): fixed. The plan cites m10's own hall-guard clearers at `scenario.json.erb:1819-1821` (confirmed present).

Counts: Blocker 0, Major 0, minor 0. CLEAN. The plan goes to build.
