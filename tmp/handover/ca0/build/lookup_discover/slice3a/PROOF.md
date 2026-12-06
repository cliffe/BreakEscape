# Look-up slice 3a: live proof (browser slot B)

Branch feat/ca-lookup-build, head 9f608855e7 at start. Keyless server on :3480 (pid 286326, stopped; port free afterwards). Sprite BE_SPRITE=female_office_worker_v2. Headless Chromium, throttleFps(20). Screenshots are in `proof/` in this folder.

Result summary: ca20 Skip PASS, ca20 Go PASS with the engagement simulated, ca15 Skip PASS, ca15 Go BLOCKED (not reached the engagement step, see below).

## Games used

| Game | Use | Status |
|---|---|---|
| 15792 | ca20 Skip, final run | used for the Skip proof |
| 15793 | ca20 Go, final run | used for the Go proof |
| 15789 | ca15 Skip, final run | used for the Skip proof |
| 15784 | ca15 Go, final run | stopped at "On it" (see step 4) |
| 15783 | ca15 Skip, first run | superseded by 15789 (no expanded-aim shot) |
| 15785, 15786 | ca20 Skip and Go, first runs | superseded (no close or expanded shot; Go run stopped before the simulation) |
| 15787, 15788, 15790 | exploration runs | not proof |

No game rows were edited. Games were created with tools/playtest/new-game.sh --imports=none.

## Step results

### 1. Objectives panel at spawn: PASS (ca20), PARTIAL (ca15)

- ca20: `proof/ca20_go_spawn.png` and `proof/ca20_skip_spawn.png`. The panel shows "The attacker's morning" with "When the kiosk sends you: plant the box in the café and copy its Wi-Fi". I viewed the spawn screenshot from the exploration run (same build and state), and the aim is visible.
- ca15: `proof/ca15_skip_spawn.png`. The spawn text in the log has the new aim, but I did not view this image, so the visual check is open.

### 2. Attack beat card: PASS (ca20), PARTIAL (ca15)

- ca20: `proof/ca20_skip_attack_card.png` (viewed). Role tag "Attacker's side", heading "Before opening", go button "Plant the box", skip "Skip the attacker's side", time "About 3 minutes".
- ca15: `proof/ca15_skip_attack_card.png` and `proof/ca15_go_attack_card.png`. The DOM text shows "Drop the stick" and "Skip the attacker's side". I did not view the images and did not check the role tag text on this card.

### 3. Skip: PASS (both)

- ca20 (game 15792): the attacker aim shows ✓ and the task "plant the box" shows SKIPPED. Globals: ca20_trap_done true, ca20_trap_on false. No ending warning over the kiosk (`proof/ca20_skip_after_skip.png`, the kiosk shows the "Everyday choices" card). The expanded aim with the task status is in `proof/ca20_skip_objectives_skipped.png`.
- ca15 (game 15789): both tasks show SKIPPED and the aim shows ✓, with an "Objective Complete!" toast. Globals: ca15_drop_done true, the others false. The kiosk moves to "Six months later" (Where it led) with no ending warning. The Continue button sits partly under the bottom edge of the kiosk frame at 1920x1080. See `proof/ca15_skip_after_skip.png`.

### 4. Go and engagement: PASS with simulation (ca20), BLOCKED (ca15)

- ca20 (game 15793): pressing "Plant the box" opens Zainab's chat. ca20_trap_on becomes true (`proof/ca20_go_after_go.png`).
  - SIMULATED: the engagement was not played. I set `gameState.globalVariables.ca20_twin_guest = true` and emitted `global_variable_changed:ca20_twin_guest`, which is what the objectives setGlobal path does. `window.setGlobalVariable` is not exposed on the page, and the test bridge no longer sets globals.
  - Result: `proof/ca20_go_task_completed.png` and the log show ✓ "The attacker's morning" after the emit.
  - Not covered: the real step (tuck the box in the plant, open its console) was not played.
- ca15 (game 15784): pressing "Drop the stick" opens Nilesh's chat ("Before we go on, try the attacker's side. One USB stick, no label, no note."). Only "Skip [SPACE]" is on screen, and no "On it" choice appeared within 15 s. The driver could not get past this, so the drop simulation was not reached. Not investigated further (see `proof/ca15_go_after_go.png`, `proof/ca15_go_error.png`).

## Things that looked wrong

- ca20 Zainab's opening line reads "Before we're you, we're them. Half the depot buys its coffee here." It looks like a typo for "Before you're..." or similar. Copy question for the owner.
- ca15 Skip: the Continue button on the Where it led card is clipped at 1080p.
- ca15 Go: Nilesh's chat does not show the "On it" choice after the first line. Either it needs a keypress to advance (Space) or the choice is delayed. A driver change is needed to tell which.
- The objectives panel collapses the aim after it completes, so a skipped task is only visible after expanding the aim.
- Time estimates ("About 3 minutes", "About 4 minutes") were not measured.

## Not done

- ca15 Go engagement (drop and watch) not reached.
- ca15 spawn and attack card images not viewed. The role tag was not checked on the ca15 card.
- The real engagement for ca20 (box placement and console) and ca15 (drop, pick-up, plug in) were not played.
