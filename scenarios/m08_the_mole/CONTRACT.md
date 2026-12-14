> **Rename (2026-10-16):** Agent 0x23 'Cipher' is now 'Vector' (user's decision). Ids, globals, the ink file and routes were renamed with him (`agent_vector`, `accused_vector`, `vector_*`, `m08_suspect_vector.ink`). This file predates the rename and still says Cipher.

# m08 "The Mole" — Identifier Contract

> Sections 1–8 predate passes 2 and 3. Where they differ, the "PASS 2 amendments" and
> "PASS 3 amendments" at the end win.

Authoritative list of every fixed identifier in this mission. Anything in
`scenario.json.erb` or the ink that names an NPC, room, object, global, flag,
task or knot is fixed here. **Do not rename without updating this file.**

Continuity: m08 opens on the m07 closer (`found_mole_evidence` → "the leak was
the agent"). The traitor is **Agent 0x47 "Nightshade"**, a placed insider of
ENTROPY's **Insider Threat Initiative** (see
`story_design/universe_bible/03_entropy_cells/insider_threat_initiative.md`).

---

## Imported globals (carry-over, 2026-10-17)

Source: `docs/agents/CARRY_OVER_PLAN.md` ("Built"). Declared in `scenario.json.erb` `importGlobals`, not in `globalVariables`; the server writes them into the game's globals when it is created. **Read-only:** no ink, tag, mapping or task may assign them.

- `m07_team_assignment` (string, from m07 `team_assignment`: `fracture` / `trojan_horse` / `meltdown` / `""`).
- `m07_team_redirected` (bool, from m07 `team_redirected`).
- `m07_completed` (bool): a finished m07 run exists. Tells "sent nobody" apart from "never played".
- Read by `m08_opening_briefing` `start` (ATHENA's "Portland happened" line). A player who never finished m07 hears the original line.

---

## 1. NPCs

| id | displayName | type | room | sprite | voice | role |
|---|---|---|---|---|---|---|
| `opening_briefing_cutscene` | ATHENA | person (hidden) | main_lobby | female_office_worker | Kore | opening cutscene, fires on `game_loaded` |
| `receptionist_ai` | ATHENA | person | main_lobby | female_office_worker | Kore | standing console; redundant source for archives pw + safe PIN |
| `agent_0x99` | Agent HaX | phone | main_lobby | (avatar female_hacker_hood) | Aoede | **support hub**, VM hints, field guides, KO acks, flag→global bridges |
| `director_netherton` | Director Magnus Netherton | person | director_office | male_spy | Charon | briefing; gives all-zones keycard; holds safe combo |
| `agent_cipher` | Agent 0x23 'Cipher' | person | operations_floor | male_nerd | Iapetus | red herring (innocent) |
| `background_analyst` | Junior Analyst | person | operations_floor | female_office_worker | Kore | bark, no state |
| `agent_phantom` | Agent 0x88 'Phantom' | person | intel_analysis | male_office_worker (pass 4) | Fenrir | red herring (innocent, off-book hunter) |
| `agent_nightshade` | Agent 0x47 'Nightshade' | person | cryptography_lab | **male_scientist** | Enceladus | the mole, pre-reveal interview |
| `nightshade_confrontation` | Agent 0x47 'Nightshade' | person (hidden) | interrogation_room | **male_scientist** | Enceladus | confrontation; reveals on room entry + `all_flags_submitted` |
| `agent_0x99_person` | Agent HaX | person | break_room | female_hacker_hood | Aoede | in-person emotional beat, no task |
| `background_agent` | Off-Duty Agent | person | break_room | male_hacker_hood (pass 4) | Puck | bark, no state |
| `closing_debrief` | Director Magnus Netherton | person (hidden) | break_room | male_spy | Charon | debrief; reveals on `mission_complete` |

Player: `player` / Agent 0x00 / `male_hacker_hood_down`. Narrator voice: Algenib.

**Nightshade sprite is `male_scientist` in every appearance** (m08 and the
m02–m06 seed briefings), for character consistency.

---

## 2. Rooms and the lock chain

`startRoom: main_lobby`. Connections (all reciprocal):

- main_lobby — N director_office, E operations_floor, W cryptography_lab
- operations_floor — N intel_analysis, E server_room, S security_archives
- cryptography_lab — S interrogation_room, W break_room

### Lock table — every gate has a redundant source (no KO strands the run)

| Lock | Room/object | requires | Primary source | Redundant source |
|---|---|---|---|---|
| rfid | server_room | `server_zone_badge` | Netherton's keycard (briefing) | badge printer clone (main_lobby) |
| password | security_archives | `TrustNoOne` | post-it (break_room) | ATHENA facilities log (main_lobby) |
| pin | director_safe | `2407` | Nightshade personnel record (ops floor) | ATHENA (main_lobby) |
| key | interrogation_room | `interrogation_key` | key inside director_safe | lockpick (start inventory) |

`2407` = Nightshade's service number (a policy-violation default nobody fixed).

---

## 3. Object ids

- main_lobby: `badge_printer` (redundant rfid), `security_notice`
- director_office: `suspect_dossiers` (Vector's flag made concrete, M8-Q5 = c, 14 Dec), `director_safe` (pin) → `interrogation_key`, `nightshade_profile`
- operations_floor: `nightshade_personnel_record` (safe PIN source), `operations_board`
- intel_analysis: `tactical_board` (sets `database_theft_understood`), `phantom_notes` (sets `found_phantom_lead`)
- server_room: `vm_launcher_gitlist`, `flag_station_evidence_relay`, `server_access_logs`
- security_archives: `database_catalog` (sets `found_database_catalog`, `database_theft_understood`), `historical_leaks`
- cryptography_lab: `cyberchef_workstation`, `nightshade_desk` (pc) → `encrypted_backup` (base64+rot13), `deep_state_manual`
- interrogation_room: `evidence_display`, `disposition_terminal` (fate terminal)
- break_room: `password_sticky_note` (archives pw), `timeline_reconstruction`

---

## 4. VM, flags, field guides

SecGen scenario: **`m08_the_mole`**
(`SecGen/scenarios/break_escape/safetynet/m08_the_mole.xml`, derived from the base
`ctf/such_a_git.xml`). VM system_name for flags: **`safetynet_gitlist_server`**.
Attack box: `attack_vm` (Kali). Game `mission.json` → `secgen_scenario: m08_the_mole`.

| flag | narrative | flagReward setGlobal | HaX-derived global |
|---|---|---|---|
| safetynet_gitlist_server:flag_1 | GitList arg-injection RCE (no login) | `flag1_submitted` | `found_gitlist_vuln` |
| safetynet_gitlist_server:flag_2 | stashed credentials in repo history | `flag2_submitted` | `found_leaked_creds` |
| safetynet_gitlist_server:flag_3 | proper login → home-dir ENTROPY mail | `flag3_submitted` | `found_architect_comms` |
| safetynet_gitlist_server:flag_4 | sudo apt-get → root → access logs | `flag4_submitted` | `found_access_logs`, `all_flags_submitted`, `mole_identified` |

> **Flag-order caveat:** the fallback strings render standalone; the real
> per-build order of `flags_by_vm['safetynet_gitlist_server']` **must be verified against a live
> SecGen build** so the right flag completes the right task.

Field guides (HaX `itemsHeld`, exposure-gated via `_guide_offered` eventMappings,
delivered from the hub `{x_guide_offered and not x_guide_hint_given}`):
`m08_recon_field_guide`, `m08_scanning_field_guide`, `m08_infoleak_field_guide`
(→ information-leakage-and-the-pin-oracle; closest real sheet),
`m08_vulnanalysis_field_guide`, `m08_privesc_field_guide`.

---

## 5. Aims and task ids

| aim | tasks (● required, ○ optional) |
|---|---|
| `take_the_brief` | ● `brief_with_netherton` |
| `work_the_suspects` (side) | ○ `interview_cipher` ○ `interview_phantom` ○ `interview_nightshade` |
| `get_into_the_repo` | ● `breach_server_room` ● `recover_gitlist_exposure` ● `recover_stashed_credentials` |
| `correlate_the_evidence` | ● `recover_home_flag` ● `escalate_to_root` ○ `read_the_archives` |
| `confront_the_mole` | ● `open_interrogation_room` ● `confront_nightshade` |
| `close_the_investigation` (missionConclusion, bond_visualiser, requiresCompleted `confront_nightshade`) | ● `decide_the_fate` (terminal) ● `take_the_debrief` |

Critical path: brief → repo → correlate → confront → close.
`work_the_suspects` is **entirely optional** — the case is made on the VM; the
interviews are the investigation's texture and the accusation autonomy layer.

---

## 6. Global variables (grouped)

- **Act:** `briefing_played`, `mission_complete`
- **Investigation/theory:** `cipher_interviewed`, `phantom_interviewed`, `nightshade_interviewed`, `suspect_theory` (""|cipher|phantom|nightshade; pending M8-Q5), `cipher_alibi_known`, `phantom_alibi_known`, `nightshade_suspected`
- **Evidence latches:** `found_gitlist_vuln`, `found_leaked_creds`, `found_architect_comms`, `found_access_logs`, `found_nightshade_profile`, `found_deep_state_manual`, `found_database_catalog`, `database_theft_understood`, `found_phantom_lead`, `found_access_logs_hint`, `found_architect_comms_local`, `evidence_reviewed`, `found_timeline`
- **Lock latches:** `badge_cloned`, `safe_pin_found`, `archives_password_found`
- **VM:** `flag1_submitted`..`flag4_submitted`, `all_flags_submitted`
- **Resolution:** `mole_identified`, `nightshade_confronted`
- **Fate (XOR):** `nightshade_arrested`, `nightshade_triple_agent`; plus `tomb_gamma_location_known`
- **Debrief:** `debrief_stance` (""|defended|owned)
- **KO latches:** `netherton_ko`, `nightshade_ko`, `nightshade_confront_ko`, `cipher_ko`, `phantom_ko`
- **Guide gating:** `<recon|scanning|vulnanalysis|infoleak|privesc>_guide_offered` / `_hint_given`

---

## 7. Consequence wiring

- **Fate** is chosen in `m08_nightshade_confrontation.ink` (`nightshade_arrested`
  XOR `nightshade_triple_agent`, `#set_global`), and a KO of the confrontation NPC
  resolves it to **arrest** via a HaX eventMapping on `nightshade_confront_ko`
  (never left unset).
- **`mission_complete`** is written by the `disposition_terminal` (`decide_the_fate`)
  — a terminal, not a KO-able conversation — and re-asserted in the debrief.
- **Debrief** (`m08_closing_debrief.ink`) branches on fate, `suspect_theory`
  (did the player wrongly accuse an innocent?), `nightshade_suspected` (deduced
  him cold?), `debrief_stance`, and `database_theft_understood`.
- **Music `victory`** cue is held to `conversation_ended:m08_closing_debrief` so
  the `bond_visualiser` opens only after the debrief finishes.

---

## 8. KO resilience

Every named person NPC: `globalVarOnKO` set; every critical conversation-gated
task has `taskOnKO` (`director_netherton`→`brief_with_netherton`,
`nightshade_confrontation`→`confront_nightshade`, `closing_debrief`→`take_the_debrief`)
or an evidence-only path. Suspect interviews are optional (KO closes only side
content). HaX acks each KO and points at the redundant lock source.

---

## 9. Attribution rules

Inline `Speaker:` prefixes matching the `displayName` exactly (`Director Magnus
Netherton:`, `Agent HaX:`, `Agent 0x47 'Nightshade'`, `Agent 0x23 'Cipher'`,
`Agent 0x88 'Phantom'`, `ATHENA:`). Scene beats are `Narrator:`. `You:` for the
player. Choice brackets carry the player's actual words (no `You:` echo).

---

## PASS 2 amendments (supersede the sections above where they differ)

- **New globals:** `fate_decided`, `start_debrief_cutscene`, `debrief_played`, `accused_cipher`, `accused_phantom`, `accused_nightshade`.
- **closing_debrief** moved from `break_room` to `main_lobby` (always loaded). It opens on `conversation_closed:nightshade_confrontation`, `minigame_completed/failed`, or any `room_entered`, gated on `fate_decided` + all four `flagN_submitted`. It also hosts the `all_flags_submitted` latch. It no longer has `taskOnKO`, because it is hidden and can't be knocked down.
- **take_the_debrief** is now `custom` and completes on the debrief's last line. Room-entry backstops on `opening_briefing_cutscene` cover a reload.
- **disposition_terminal** is now a read-only `smartscreen` (textVariants). The fate is chosen in `m08_nightshade_confrontation.ink`, which completes `decide_the_fate` and sets `fate_decided`.
- **badge_printer** is now a PIN-locked `pc` (PIN `0311` on the break-room post-it) holding `printed_server_badge`.
- **Netherton's keycard** id is `netherton_keycard`, given by `#give_item:keycard:netherton_keycard`.
- **Safe PIN** `2407` is the Director's service number, shown in the "Requested by" line of `nightshade_personnel_record`. Nightshade's own number is `4719`.
- **Flag targets:** `flag_station_evidence_relay:safetynet_gitlist_server-flag1..4`.
- **KO reactions** are keyed on `npc_ko:<id>`. `nightshade_confront_ko` resolves to arrest only through HaX's `npc_ko:nightshade_confrontation` safety net.
- **Review round 2:**
  - `open_interrogation_room` deleted.
  - `read_the_archives` moved into `work_the_suspects`.
  - `interview_cipher/phantom/nightshade`, `breach_server_room` and `read_the_archives` are now `custom`, completed by brief-gated mapping pairs.
  - New globals: `brief_taken`, `server_room_entered`, `archives_entered`.
  - The psych evaluator is Dr S. Okafor.

---

## PASS 3 amendments (puzzle-chains pass, 2026-10-01; supersede everything above where they differ)

See `PUZZLE_CHAINS_PLAN.md` (signed off after 3 review rounds).

- **Clock.** The Citadel keeps UTC, and SAFETYNET logs print UTC. Days count from the Portland order
  ("D-n"). T-0 is 10:41 UTC (m07). The plan was opened D-2 10:38–11:25 UTC (47 min) as
  `pnw_contingency.enc`. Later missions should keep this.
- **Start kit:** phone, Lock Pick Kit, RFID Cloner (`rfid_cloner`), Fingerprint Kit (`fingerprint_kit`).
  No PIN cracker. ATHENA names the kit in the opening.
- **Lock table (replaces §2's):**

| Lock | Room/object | requires | Sources |
|---|---|---|---|
| rfid | server_room | `server_zone_badge` | `netherton_keycard` (asked for; drops on a KO) · `printed_server_badge` (badge printer, PIN 0311 on the break-room post-it) |
| password | security_archives | `TrustNoOne` | break-room post-it only (ATHENA hints, never reads it) |
| pin | director_safe | `2407` | the Director's service number on `nightshade_personnel_record` |
| pin | interrogation_room | ERB `suite_code` (5386) | `interrogation_suite_code` card in the safe · Netherton aloud after a correct door-audit reading |
| key | nightshade_locker (break_room) | `nightshade_locker_key` | start-kit picks · `nightshade_locker_key` (Nightshade's itemsHeld; given when asked after his audit or Okafor beat; drops on a KO) |

- **Objects added or changed:**
  - director_safe contents: `interrogation_suite_code` (notes, onRead `suite_code_found`) replaces
    `interrogation_key` (deleted); `nightshade_profile` unchanged.
  - security_archives: `badge_audit_printout` (notes, onRead `found_badge_audit`).
  - cryptography_lab: `nightshade_desk` is a `pc` with no contents (readable locked-session text).
  - break_room: `nightshade_locker` (type `safe`, sprite `staff_lockers1`) holding `encrypted_backup`
    (now "USB Stick -- PERSONAL_BACKUP.enc"), `deep_state_manual` (moved from the desk) and
    `nightshade_go_bag` (notes, onRead `found_go_bag`).
  - agent_nightshade itemsHeld: `nightshade_locker_key`.
  - HaX itemsHeld: `m08_infoleak_field_guide` removed; `m08_cyberchef_field_guide` added.
- **Task added:** `name_the_mole` (custom, optional) in `work_the_suspects`; completed in Netherton's
  ink (`audit_right`).
- **Globals added:** `suite_code` (string, from the ERB; Netherton's ink prints it), `suite_code_found`,
  `found_badge_audit`, `named_on_evidence`, `audit_misread`, `audit_closed`, `cipher_audit_confirmed`,
  `nightshade_audit_confirmed`, `witness_heard`, `found_go_bag`, `hax_ko` (globalVarOnKO on
  `agent_0x99_person`), `cyberchef_guide_offered`, `cyberchef_guide_hint_given`.
- **Globals removed:** `evidence_reviewed`, `safe_pin_found`, `archives_password_found`,
  `infoleak_guide_offered`, `infoleak_guide_hint_given`.
- **Ink knots added:** Netherton `audit_case`, `audit_q1`–`audit_q4` (text), `audit_c1`–`audit_c4`
  (top-level choices knots, each opening with the state check), `audit_wrong`, `audit_right`,
  `repeat_code`; HaX phone `guides_menu`; off-duty agent `return_visit`, `testimony`. Local ink VARs:
  Netherton `audit_misreads`, `audit_reply`, `audit_skip_step4`; suspects `asked_audit`; Nightshade
  `gave_locker_key`; off-duty agent `met`.
- **Voices:** unchanged from the voice audit (Nightshade = Enceladus).

---

## PASS 4 amendments (design stage, 2026-10-02; supersede everything above where they differ)

See `DESIGN_REVIEW.md`, "Changes made (pass 4 design)".

- **Voices (checked):** both Nightshade entries in §1 already read **Enceladus**. The voice bible's
  drift note that this file lists Charon is out of date.
- **Sprites:** `agent_phantom` is now `male_office_worker_v2` (round 2; `male_telecom`'s hi-vis read as
  facilities), so he no longer shares the Director's `male_spy_v2`; `background_agent` moved to
  `male_hacker_hood_v2` (talk sheet only) to free that sprite.
- **Lock table, rfid row (replaces pass 3's):** server_room `server_zone_badge` ← the Director's card
  **cloned** with the start-kit RFID cloner (`director_netherton.rfidCard`: card_id
  `server_zone_badge`, EM4100, name "Director Netherton Keycard"), offered only once all three suspects
  are interviewed or knocked out · `netherton_keycard` (itemsHeld; reaches the player only as a KO
  drop) · `printed_server_badge` (badge printer, the earned early route).
- **Print surface:** `encrypted_backup` (the USB stick in `nightshade_locker`) has `hasFingerprint`,
  owner `Nightshade` (event slug `nightshade`), surface `glossy_dark`, difficulty easy, candidates
  Cipher / Phantom / Director Netherton / Facilities.
- **Task added:** `get_suite_code` (custom, required) in `confront_the_mole`, before
  `confront_nightshade`; completed by four mappings on `closing_debrief`, all waiting for
  `all_flags_submitted`.
- **Globals added (round 2):** `access_nudge_sent`, `cipher_seen`, `phantom_seen`, `nightshade_seen`
  (HaX's one hand-back text), `nightshade_ko_before_fate` (safety-net KO; credit and debrief read it
  instead of `nightshade_confront_ko`). `nightshade_print_lifted` now comes from
  `fingerprint_identified:nightshade`.
- **Globals added:** `netherton_card_cloned` (card_cloned mapping on `agent_0x99`; credits),
  `nightshade_print_lifted` (`fingerprint_collected:nightshade` on `agent_0x99`; confrontation line,
  credits). `netherton_card_taken` now means "has the Director's access": set by the clone and by
  picking up his dropped card. `mission_complete` is also set by the debrief backstop.
- **Ink:** Netherton `take_keycard` removed; `access_request`, `access_offer`, `clone_card`,
  `clone_debrief` and the function `interviews_done()` added; `audit_q1`–`audit_q4` removed (each
  question now sits in its `audit_cN` after the state check); VAR `gave_keycard` removed; local VAR
  `access_offered`; synced VARs `cipher_interviewed`, `phantom_interviewed`,
  `nightshade_interviewed`, `phantom_ko`, `badge_cloned`. Confrontation: VARs
  `nightshade_print_lifted`, `asked_cracker` (local). Cipher: `asked_handle` (local). HaX phone:
  `netherton_card_taken`.
- **Canon:** Netherton has run field operations for five years (director_netherton.md). Nightshade
  has fifteen years' service and **taught the player's intake**; he did not train in the player's
  cohort (m01 has the player on a first mission).

---

## PASS 5 amendments (alignment stage, 2026-10-14; supersede everything above where they differ)

- **Round 1 globals** (already in `scenario.json.erb`): `named_before_box`, `named_by_director`,
  `named_by_hax`, `nightshade_tipped_off`, `nightshade_tidied`, `triple_agent_first_payment`.
  `name_the_mole` is required; `mole_identified` comes from Netherton's `audit_right` or a fallback.
- **Round 2 objects:** break_room has three lockers, side by side on sprite `student_locker1`:
  `cipher_locker` (0x23: `cipher_token_pouch`, `cipher_project_sheet`), `nightshade_locker` (0x47,
  unchanged contents) and `phantom_locker` (0x88: `phantom_boarding_stub`, `phantom_suspect_wall`).
  All three are key locks the start-kit picks open; `cipher_locker_key` and `phantom_locker_key` are
  in each man's itemsHeld, given after his door-audit beat, dropped on a KO. `nightshade_go_bag` is
  named "Holdall -- Locker 0x47" and reads neutral until `mole_identified`.
- **Round 2 globals:** `audit_warned` (Netherton, second misread; HaX's ladder reads it),
  `go_bag_lining_known` (the go-bag's passport and ticket are known: confrontation, HaX in person,
  credits), `go_bag_read_named` (read after the naming, so HaX's lining text is skipped).
  `receptionist_ai` hosts the tidy latch (room entries) and the two go-bag latches.
- **Round 2 ink:** Netherton `name_a_suspect` became the stitch `hub.name_forming` (reopen lands on
  the hub); synced VARs `audit_warned`, `all_flags_submitted`. HaX phone knots `hax_read_1`,
  `hax_read_2`, `hax_read_wrong_time`, `hax_read_wrong_who`, `hax_read_right` (sets `named_by_hax`,
  `mole_identified`, completes `name_the_mole`). Cipher knots `audit_beat`, `locker_key`; Cipher and
  Phantom local VAR `gave_locker_key`. Confrontation VARs `accused_cipher`, `accused_phantom`,
  `go_bag_lining_known`. Off-duty agent VARs `accused_*`. Debrief VAR `nightshade_tipped_off`.

---

## OFFICE LIFE amendments (relief watch, 2026-11-18; supersede the sections above where they differ)

- **NPCs:** `julian_sallow` and `agnieszka_duda`, night-duty officers on `operations_floor`, hidden until `found_badge_audit`. Story file `ink/m08_relief_watch.ink` (knots `julian_start`, `julian_hub`, `agnieszka_start`, `agnieszka_hub`, exchanges `ex_relief_handover`, `ex_lock_it`, `ex_the_suite`). `globalVarOnKO`: `julian_ko`, `agnieszka_ko`.
- **Objects:** `ops_cooler` (water cooler, `offWhen: ops_watch_ko`), `julian_console` (workstation owned by Julian; its upset lock-screen text variant applies only while `julian_console_owner_away` is false, so the text matches the claimable state), decor twins `ops_duty_pc_east` and `ops_analyst_pc`.
- **Globals (local):** `ops_watch_upset` (any trouble on the floor: an officer attacked or knocked down, or the analyst or Vector knocked down; never cleared; it silences both officers' cooler chatter pools and their exchanges and barks, but does not stop their trips), `ops_watch_ko` (an officer knocked down; set only by the `julian_ko` and `agnieszka_ko` mappings on `agent_0x99`, which also set upset; never cleared; it switches the cooler off and ends the trips and the coupling), `julian_console_owner_away`, `julian_console_screen_locked` (set and cleared by the console state). `tipoff_source` gains the value `watch`.
- **Exported globals (D151b):** `julian_ko` and `agnieszka_ko` are in `exportGlobals`, so the officers' knock-downs carry into m10. Both are bounded booleans, set only by `globalVarOnKO`, never cleared. m10 imports them (`m10_imports`, m08 row) and counts them in its bystander knock-down tally.
- **Not required:** no objective, task, lock, key or VM flag reads an office-life global. Julian's and Agnieszka's lines are optional.
- **Change log:** 2026-11-18, `julian_ko` and `agnieszka_ko` added to the m08 exports and to the m10 imports (this contract and the m10 contract updated together).

---

## SLICE 3 amendments (case board verdicts, supersede the audit entries above)

- **Removed:** Netherton `audit_c1`-`audit_c4`, the four-question check and the local VAR `audit_misreads`.
  The `audit_misread` global stays only as a legacy flag; wrong calls now read from `deduction_wrong_calls`.
- **Added:** `audit_report` (name choice; Nightshade is followed by one minute question, the HaX phone
  naming has no time). Reports use `#verdict:report:<npc>`; the engine refuses a second report on the same
  name (it replays the stored verdict).
- **Ladder:** the first wrong name gets a warning, the second closes the board. Both read
  `deduction_wrong_calls`. Declared in `scenario.json.erb` as `deduction_wrong_calls: 0`.
- **Closes:** `#verdict_close` on the unconditional question line in Netherton `audit_right`; HaX
  `hax_read_right` (knots `hax_read_1` with stitch `names`, `hax_read_miss`, `hax_read_right`); the Director
  trigger `t_m08_named_by_director` (Nightshade right_guilty, board closed); and the debrief backstop in
  `m08_closing_debrief` (closes only if no close happened earlier).
- **Unreported suspects:** a close with nobody reported grades Vector and Phantom `right_clear` and
  Nightshade `missed_guilty`.
- **Item:** Netherton gives `m08_leak_inquiry` once (`#give_item:case-file:m08_leak_inquiry`).
- **Route driver:** every m08 route asserts `maxRun` 9 (the longest run of lines without a choice). Slice 3 first set it to 10; `2c6268ea1b` brought it back to 9.

---

## CASE BOARD AND SIGNPOST amendments (13 Dec; supersede earlier entries where they differ)

- **Case board, "Leak Inquiry: Portland".** Inventory item `m08_leak_inquiry` (case-file, sprite `casebook`, `minigameData.mode` "deduction"), given once by Netherton in `start`. Declared in `social.deduction` in `scenario.json.erb`:
  - Slot `door` ("Crypto Lab door, D-2 morning", `perSuspect` exactlyOne).
  - Clues `lab_1015_1143` (Nightshade), `lab_1024_1032` (Vector), `flight_1009_1154` (Phantom). Facts `m08_door_vector`, `m08_door_phantom`, `m08_door_nightshade`, source `badge_audit_printout`.
  - Trigger `t_m08_door_audit` (`global_variable_changed:found_badge_audit`, once) grants all three facts together. The printout is in security_archives, so the board is empty until the player reaches it.
  - Profile `in_the_window` (rule: has `lab_1015_1143`); solution Nightshade `in_the_window`, Vector and Phantom null; `guiltyCount` 1.
  - `earlyCollapse` `{ maxGuilty: 1, minOpen: 0 }`, because the opening rooms hold all three rows by design.
  - Verdicts: report only, any time, `closeBeat` "story". Trigger `t_m08_named_by_director` records the Director's own read as a report on Nightshade and closes the case.
  - Declared globals: `deduction_wrong_calls`, `deduction_closed`, `deduction_verdict_<npc>`, `deduction_outcome_<npc>` for the three suspects. Local ink VAR `heard_reading` (also declared as a scenario global).
- **The decision rests on a clock the board does not hold.** The rows are raw times. The player compares them with the plan's open window (10:38 to 11:25 UTC), read from HaX's Leak Timeline in the break room (`timeline_reconstruction`, found_timeline) or the server access log. The board never shows the window or a conclusion.
- **Netherton hub choices (all route to `audit_case` or its stitches):** "[I can name the leak, sir.]" (when `audit_ready()`), "[About the door audit, sir.]" (same knot, when not ready), "[About when the plan was opened, sir.]" (`named_on_evidence` and not `heard_reading`; goes to `audit_right.when`).
- **`audit_right` stitches:** `when` (minute choices; 10:15 UTC, 10:32 UTC and 11:25 UTC get a line and loop back, 10:38 UTC goes on) and `reading` (sets `heard_reading`). Nothing is gated on the loop. `#verdict_close` sits on the question line, so the case closes before the minute is answered.
- **Analyst's Monitor.** `ops_analyst_pc` on operations_floor is a readable decor PC (`readable`, `readDisplay` gameDisplay, `addToNotes` false). Its text is an unsent facilities chat that points at the break room for the archives passphrase and gives neither the passphrase nor the inquiry. It is not the Junior Analyst NPC (`background_analyst`).
- **M8-Q5 = c (14 Dec):** Vector's dossier flag (`suspect_dossiers`) rewritten to concrete, checkable facts; Nightshade's and Phantom's flags and the Director's instinct option (`name_forming`, `suspect_theory`) unchanged.
- **Voicing:** the changed spoken lines were voiced in train 864 (`fe56261b94`). Player choice text is not voiced.
- **Ink routes:** the second "(Say nothing.)" in `m08_nightshade_confrontation.ink` `opening` is now "(Hold his gaze.)", and every m08 route's confrontation picks use "Hold his gaze" for the second pick. The `m08_closing_debrief.ink` header comment now says the no-coordinates case plays after the KO safety net or after an arrest where the player never asked "Where's The Architect?".
