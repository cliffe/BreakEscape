# Review results received at the pause (3 Dec 2026, from BE0; all partial)

## Personal Quests R2 (Opus, on 9fd985dd57): NEEDS R3

### HIGH
1. **Rev 2 conflicts with the owner's clarification.** favourGrants "reward" (erb:4706) means a hand-over reveals nothing, and E-BD defers the backfire. The engine default already runs in the owner's order: reveal the cells, then the reward, then the backfire (dc:491-513).
   - Fix: drop favourGrants and E-BD.
   - Add the doom/tide rise to onBackfire, and re-run the sim.
   - Rewrite the reminder: the tide rises at once.
   - Keep favourClosesOnVerdict.
   - The no-tell rule now applies only to the offer and the "!" states.
2. **Too easy.** A full-row reveal per help may decide the other suspects.
   - Fix: add a sim or lint over every subset of innocents helped, so that at least 2 of the remaining 3 stay undecided.
   - Wrona's tin is the cheapest quest and belongs to an innocent, so the first help is always safe.

### R1 items only partly closed
- **E-GH:** a {fact} gate means "met" only (dc:1033-1046), and a KO room-drop bypasses it (game.rb:2371).
- **E-QT:** POST /objectives/unlock is ungated (games_controller.rb:2433, game.rb:6285). Put quest tasks in serverCompletedOnly.

### MED
- The reveal is a new route, so re-run V-PK.
- The archive key softlocks if Hargreaves is called first. Gate it on the clerk's own step.
- The PQ-D0 stand-in reuses Menon's spare-keys cell.
- The belfry has three sinister props.

### LOW
- DL-Q2's wording.
- A retry reopens quests, and the player gets no warning.
- A reload between accept and close leaves the reminder unshown.
- QG7 warns on all five suspects.
- "Understood" is a second close button.

## Gate 13 build reviews (on 5f8997b2e1)

Gate 13 needs the icon HIGH fixed and the LOWs triaged before it trains, after the deploy.

### Icon board: provisional NEEDS FIXES
- **HIGH:** intel-board-deduction-icons.css:185-187, :311-313 and :273 (.ded-pips, .ded-pip, .ded-pip-on, .ded-bycount, .ded-profile-pick) are scoped only to .ded-root, so they restyle TEXT-view boards.
  - Fix: scope them under .ded-icons, and build the css-scope test's SHARED list from deduction-view.js.
- **LOW:**
  - .ded-radio-word and .ded-body are unscoped.
  - 32 px is hard-coded in notifications.js, in the mark-radio img attributes and in .ded-rowfull. This matters for the 48 px change.
  - The deduction-fight-gate-combat test is flaky.

### Cult penalty: provisional PASS WITH MINORS
- **LOW:**
  - skipsOnComplete skips untrusted (game.rb:7871).
  - The breakdown shows aims 2/2 against the score (score_breakdown ~181).
  - applyServerSkippedTasks re-renders on an empty list (objectives-manager ~952).
  - After lodge_lost, if both POSTs fail, there is no ending on reload (erb:6876).
  - A conclude refusal is deferred (objectives-manager:1479).
- **Left unchecked:** mapping drift on eh_lodge, the CP-D data, the DL33 extension and the schema additions.

### Combat P0, spikes and log-trim: leaning PASS WITH MINORS
- Combat is behaviour-neutral (a shim plus a stats dump).
- **LOW** on clean-logs.sh:
  - the guard root is the file's own folder;
  - CLEAN_LOG_TMP_DIR is unchecked;
  - it is missing from the AGENTS and disk-clean docs.
