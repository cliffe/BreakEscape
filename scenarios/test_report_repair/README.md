# test_report_repair

A probe for `mend.by: "maintenance"` (NPC_NEEDS_SYSTEM 5.13). Office (start) and kitchen.

1. In `office`, take the Salt Pot (`salt`).
2. In `kitchen`, use the Coffee Machine (`kitchen_coffee`) and choose "Tip salt in the coffee".
3. Priya (`priya`) first wants a coffee about 45 s after the start, then about every 1.5 min. Finding
   it salty, Priya says "Ugh, the coffee's salty." and `kitchen_coffee_reported` is set.
4. Dev (`dev`) says a short line, walks over after 5 s, mends for 8 s and goes back.
5. Or tell Dev first: "The coffee machine's broken."

Picking `dev_cabinet` in Dev's sight gets an objection. `dev_spare_key` in the kitchen also opens it,
so nothing closes if the coffee is never broken.

Test: `test/js/test-report-repair-scenario.test.mjs`.
