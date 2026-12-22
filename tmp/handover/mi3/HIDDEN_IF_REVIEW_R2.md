# hiddenIf R2 delta review (e0b0bc9f94 on 89240ac3be)

Counts: B 0, M 0, m 0. **clean**

## R1 findings
- M1 (demo brief): fixed. Brief now says the condition is read once at register; steps match register-only semantics. Ana's mapping is gone, her condition is `moved === true && !recalled`; `recalled` and `moved` are declared (scenario.json.erb:10-11).
- M2 (state hide + event reveal): fixed. README and schema say to put the return in the condition; validator warns on hiddenIf plus setVisible true / walkIn on `global_variable_changed:`. Unit test covers it (warns once, ignores setVisible false and non-global events).
- m1 (docs, example global): fixed. "Read once" is in README and schema; the nightshade example is replaced by `guard_moved`.
- m2 (includes plus comparison): fixed. HIDDEN_IF_TERM makes includes and comparison alternatives; `globalVars.x.includes('a') === true` is an error (tested). Regex checked against evaluateSingle (npc-manager.js:88-112): same forms.
- m3 (unreadable term only a warning): fixed, now an ERROR, tested for `==`, `=`, `!...=`, bare name, `.length()`.
- m4 (negation wording): fixed, neutral wording, tested.
- m5 (detached comment): fixed, comment block back above check_action_conditions.
- m6, m7 (lighting, walkOut noop): left as engine behaviour, now documented in README (and walkOut in the schema). Sound reason: m6 is pre-existing, m7 is m08 wiring advice.

## Regression checks
- Only test_hidden_if uses hiddenIf (scenario_grep: no other scenario), and check_npc_hidden_if returns early for NPCs without the key, so the stricter validator cannot error on any other scenario's mapping conditions, and the new warning cannot fire on any existing scenario.
- Validator counts on m01_first_contact, m02_ransomed_trust, m08_the_mole, test_access_doors, test_hidden_if, test_npc_visibility, test_needs_sims. Run in place the new validator gives 0 errors on all seven (warnings 37/48/43/1/2/4/38). A copy of origin/main's validator needed a copy of scripts/ (relative requires), and in that copy paths resolve differently, so absolute counts are skewed. Same-copy control, main validator vs the new validator: identical counts on all seven (errors 28/51/45/15/7/6/49, warnings 73/121/100/14/3/4/57). No delta.
- `node test/js/npc-hidden-if.test.mjs`: 8/8 pass. `test/unit/validate_npc_hidden_if_test.rb`: 8 runs, 48 assertions, 0 failures.
- Running the validator rewrote the test_hidden_if dungeon graph files byte-identically (git status clean).

Not done: no live proof (out of scope for this delta; m08 not wired).
