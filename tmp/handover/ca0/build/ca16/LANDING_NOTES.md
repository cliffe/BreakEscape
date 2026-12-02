# ca16 landing notes

- New test scenario scenarios/test_receptacle_drop (E1 receptacles + E2 world montage). Dev-DB Mission row created 2 Dec 2026 with BE0's yes: id 317, "Test: receptacles and world montage", via `BREAK_ESCAPE_STANDALONE=true bin/rails runner tools/playtest/ensure-mission-rows.rb --apply test_receptacle_drop` (1 row written, other rows unchanged). The reseed after landing must cover it (it has a mission.json).
- Hacktivity fixtures: Hacktivity tests load BE test scenarios from BE main; this one is new, nothing there depends on it.
