# m08_the_mole — SecGen/VM consistency review

> SUPERSEDED (16 Dec, VM e2e M10). This review describes an older VM: a per-build ops account name from an organisation lookup, a sudo rule for every user, and flag 3 as a plain mail file. The XML now fixes the account name (svc-planning), scopes the sudo rule to the web account, and seals the flag-3 drop in an archive. Current facts: STORY_FACTS.md and tmp/handover/missions/vm_e2e/m08.md.

Audience: the author. Method: `.claude/skills/mission-secgen-review/SKILL.md` +
`docs/agents/SECGEN_REVIEW_BRIEF.md`. Baseline reference: `m01_first_contact`.
Reviewed statically; no VM was built or booted.

## Verdict

The mission is well wired. The flag-submission form, the `vm_flags_json` key, the
`vm_object` lookup title and the flag-to-global bridging were all already correct and match
the m01 baseline. Two real defects were found and fixed: the `secgen_scenario` binding string
(the confirmed campaign-wide bug) and a console-VM fallback IP on the wrong network. Both are
the smallest change that resolves the mismatch. No new puzzle mechanics introduced.

## The VM

Canonical SecGen scenario:
`/home/cliffe/Files/Projects/Code/SecGen/scenarios/break_escape/safetynet/m08_the_mole.xml`.
There is **no in-mission `secgen/` copy**, so there is no two-copy drift to reconcile.

Two systems:
- `attack_vm` — Kali (`base distro="Kali" name="MSF"`), the console the player works from.
  `IP_addresses` datastore index 0. Description text and the aligned fallback: 172.16.0.3.
- `safetynet_gitlist_server` — Debian 12 KDE desktop, the target that owns all four flags.
  `IP_addresses` datastore index 1. Description text: 172.16.0.2.

Four flags, document order:
1. **Repository exposure (recon)** — `gitlist_040` `strings_to_pre_leak`. Read by the
   unauthenticated GitList 0.4.0 remote command execution (CVE-2014-4511). Exposes the ops-account
   username (`organisation['manager']['username']`).
2. **Stashed credentials** — `gitlist_040` `strings_to_leak`, carrying the generated
   `password` (the mole's committed credential). Both flags 1 and 2 come from the same module;
   their within-module emit order is only confirmable by a build (noted open).
3. **User access (home directory)** — `parameterised_accounts` creates the ops account
   (`super_user:false`) with `leaked_filenames=[flag]` and a `strings_to_leak` concatenate
   block (the ENTROPY correspondence). `leak_files` writes to `/home/<ops>/` at `0600` owned
   by the ops user, so this flag genuinely requires the SSH login with the recovered creds.
4. **Root** — `sudo_root_apt_get`. Its `config.pp` installs
   `ALL ALL=(root) NOPASSWD: /usr/bin/apt-get *` and leaks the flag to `/root` at `0600`
   owned by `root`. Genuine escalation: the ops account (non-super-user) must abuse the
   apt-get sudo rule to read `/root`.

All module paths referenced by the XML exist under SecGen `modules/` (verified):
`gitlist_040`, `parameterised_accounts` (unix), `sudo_root_apt_get`,
`encoders/selector/concatenate`, `encoders/base/base64`.

## Engine wiring (checked against m01 + engine source)

- **`secgen_scenario`** — was the bare name `m08_the_mole`, which is not in Hacktivity's
  `SCENARIOS` set (`Dir["**/*.xml"]` under SecGen `scenarios/`), so it fails
  `validates :scenario, inclusion:` and binds no VM. Fixed to the confirmed path
  `break_escape/safetynet/m08_the_mole.xml`. **(FINDING 1 — fixed)**
- **`vm_object('attack_vm', …)`** — the lookup title `attack_vm` equals the console VM's
  SecGen `system_name`, so Hacktivity mode resolves the real VM. Correct. The standalone
  fallback object carried `ip:"192.168.100.50"`, off the target's 172.16.0.x network; a
  standalone player would get a placeholder IP on the wrong net. Fixed to `172.16.0.3` (the
  attack VM's address, per the XML). Display `title:"kali"` left as-is (cosmetic; matches how
  m01 labels its Kali box). **(FINDING 2 — fixed)**
- **`vm_flags_json('safetynet_gitlist_server', …)`** and the flag-station
  `flags_for_vm('safetynet_gitlist_server', …)` are keyed by the flag-owning `system_name`.
  Correct.
- **`targetFlags` form** — all four `submit_flags` tasks use the matching display form
  `flag_station_evidence_relay:safetynet_gitlist_server-flagN` (station-scoped). None uses the
  never-matching reference form. Correct — no rescue needed.
- **`flagRewards` → globals** — the station sets `flag1_submitted`…`flag4_submitted`
  directly. `agent_0x99` eventMappings on `global_variable_changed:flagN_submitted` then set
  the narrative globals (`found_gitlist_vuln`, `found_leaked_creds`, `found_architect_comms`,
  `found_access_logs`). A per-flag mapping sets `all_flags_submitted` once all four booleans
  are true. Every gate that depends on these globals has an explicit `setGlobal` behind it —
  nothing relies on `flagRewards` setting a global it does not set. Chain complete.

## Solvability

The VM cannot be skipped: the concluding aim `close_the_investigation` has
`concludeRequires.tasksCompleted` = the four flag tasks
(`recover_gitlist_exposure`, `recover_stashed_credentials`, `recover_home_flag`,
`escalate_to_root`). Each flag exists on the VM at the implied location, owned by the right
account, with flags 3 and 4 behind real access/escalation. The crackable/committed credential
is generated by `random_sanitised_word` from the shipped `wordlist` (min length 6); no
in-game text prints a per-build secret (checked ink, notes, mission.json).

## Field guides (shared — report only)

The mission offers generic technique guides (scanning-and-exploitation, secrets-in-git-history,
vulnerability-analysis, privilege-escalation, encoding-and-decoding-with-cyberchef,
reconnaissance). All live in `HacktivityLabSheets/_labs/safetynet/` and are shared across
missions; none hard-codes an m08 account, path or IP, so there is nothing stale to correct and
no m08-specific guide to edit. The XML `lab_sheet_url`
(`.../labs/safetynet/scanning-and-exploitation/`) resolves to an existing guide. No field-guide
changes required or made.

## Round 2 (2026-10-18)

A fresh independent pass. Confirm the Round 1 fixes, decide keep-vs-rebase, apply pedagogy
fixes with judgement. No VM built or booted. Finale: story fit carries extra weight.

### Round 1 confirmation — all held

- `secgen_scenario` = `break_escape/safetynet/m08_the_mole.xml` (mission.json:5). Correct path.
- `vm_object('attack_vm', {title:"kali", ip:"172.16.0.3", …})` (scenario.json.erb:1837) opens
  the **Kali attacker** console (`attack_vm` is the Kali `system_name`), not the gitlist
  target. Fallback IP 172.16.0.3 on the target's 172.16.0.x net. Correct.
- `vm_flags_json('safetynet_gitlist_server', …)` (:144) and `flags_for_vm(...)` /
  `acceptsVms:["safetynet_gitlist_server"]` (:1846-1847) keyed by the flag-owning host. Correct.
- `targetFlags` — all four tasks use the matching display form
  `flag_station_evidence_relay:safetynet_gitlist_server-flagN` (:432, :442, :462, :472). Correct.
- flag→global bridge: station `flagRewards` set `flag1..4_submitted` (:1857-1860); `agent_0x99`
  eventMappings on `global_variable_changed:flagN_submitted` set the narrative globals
  (`found_gitlist_vuln`, `found_leaked_creds`, `found_architect_comms`, `found_access_logs`);
  a per-flag mapping latches `all_flags_submitted` once all four booleans hold (:1328-1332).
  Every story/ink gate behind these has an explicit `setGlobal`. Chain complete.
- `concludeRequires.tasksCompleted` = the four flag tasks (:525-532). The VM cannot be skipped.

Nothing regressed; nothing was missed in Round 1.

### Flag 1 vs 2 emit order — resolved statically (Round 1 open item)

SecGen assigns `flag_generator` numbers in XML **document order** at datastore-resolution
time. In the canonical XML the `strings_to_pre_leak` input (recon / repository exposure)
precedes the `strings_to_leak` input (stashed credentials), so flag1=recon, flag2=creds —
exactly the game's mapping (`found_gitlist_vuln`, `found_leaked_creds`). The within-module
`configure.pp` processing order (flag-leak before file-leak) is about *where* each string
lands, not flag numbering, so it does not change the assignment. Confidence is high on static
grounds; a build-and-solve would be final confirmation but is not required to proceed.

### Rebase decision — KEEP (no rebase)

The current VM is bespoke and a strict superset of the closest catalogue scenario
(`ctf/git_dejavu` = git-committed secrets + `sudo_root_apt_get`). It chains GitList 0.4.0
remote command execution (CVE-2014-4511, no auth) → repository-committed credentials → SSH
login as the mole's ops account → `sudo apt-get` GTFOBins privesc → root-only access logs and
The Architect's authorisation. That covers the full `mission.json` CyBOK map — WAM (injection),
SS (CVE + hard-coded password), NS/AAA (SSH + auth), SOIM (pentest/vuln analysis), OSV (privesc),
F (audit trail), C (base64/concatenate-encoded correspondence), AB (insider threat) — and the
flag payloads are story-tailored (the ENTROPY correspondence to `architect@entropy.onion`, the
root authorisation naming NIGHTSHADE/Agent 0x47 and the two casualties). No stock catalogue
scenario matches the finale's story or improves the kill chain; rebasing would strip the
bespoke narrative and reduce fit. Default-to-keep bar from the brief is not cleared. **Keep.**

### Pedagogy / VM design — reviewed, no fix needed (lesson is already true)

The brief flagged the apt-get `/root` sudo rule scope vs the taught lesson as a candidate fix.
It is not a mismatch here:

- `sudo_root_apt_get/manifests/config.pp` grants a genuinely **scoped** rule
  `ALL ALL=(root) NOPASSWD: /usr/bin/apt-get *` (plus `sudo -l`), not a full `super_user`
  `ALL=(ALL) ALL`. The ops account is `super_user:false`, so this rule is the *only* escalation
  path and it is a real GTFOBins misconfiguration.
- The shared `privilege-escalation.md` field guide teaches exactly this: `sudo -l` → GTFOBins,
  with explicit apt-get shell escapes (lines 219-221). VM and teaching agree.
- flag3 (user access) sits in the ops account's own `/home/<ops>/` at 0600, readable only
  **after** the SSH login with recovered creds — correctly a user-access flag, not a hollow
  escalation reward. flag4 (root) sits in `/root` at 0600 root-owned — genuinely behind the
  sudo escalation. The committed credential (`random_sanitised_word` min 6) is the ops account's
  actual password via the shared `password` datastore, so recon→creds→login is a real chain and
  no cracking is needed (matches the SS "HARD-CODED PASSWORD" keyword). No per-build secret is
  printed in-game.

No VM edit and no teaching-text edit improve the lesson; it is sound. (Had it granted full
sudo while the guide taught scoping, the brief's fix would apply — it does not here.)

### flag4 leak shape — build-confirm note (not a defect)

The canonical XML passes flag4 to `sudo_root_apt_get` as `strings_to_leak` only, with no
`leaked_filenames`. This is the **identical input shape** used by the known-good catalogue
scenario `ctf/git_dejavu.xml`, so the module leaks the flag into `/root` as designed; the exact
filename is build-time. Left as-is (matches a live scenario). A build-and-solve would confirm
the resulting `/root` filename, but no change is warranted statically.

## Round 3 — integration (2026-10-18)

Step 4b: is the VM woven into the mission or bolted on? Traced the four VM challenge/flag
nodes through `dungeon_graph.md` against the m01 benchmark. No VM built or booted.

### The six checks

1. **Motivation — OK.** The entry technique and target are discoverable in-fiction. The
   committed credentials live in the repo history on the box itself (self-contained: the
   mole's opsec failure), so they are "found Derek's note"-equivalent rather than appearing
   from nowhere. The target host is reached by recon from the Kali console (flag 1 = repository
   exposure / recon), the taught skill. Agent HaX names the attack path on the wire
   ("That's the repo box… go for the GitList flaw", scenario.json.erb:1205) and the server
   access log by the rack ties the box straight to the leak ("Root for the account. The doors
   for the person", :1871). Credentials/target/technique are all justified in-game.
2. **Gating — OK.** The server room is doubly gated and both appear on the graph: an RFID lock
   opened by cloning the Director's all-zones keycard (`action_clone_the_director_card` →
   `door_server_room`) and, on the optional path, a badge-printer PIN
   (`lock_badge_printer` → `printed_server_zone_badge` → `door_server_room`). The launcher is
   never in the start area. scenario.json.erb:1363-1386 (printer/PIN), :1449-1457 (keycard).
3. **Diegetic attacker box — CONCERN → fixed.** The launcher's `observations`
   (scenario.json.erb:1835) described only the *target* repo server; nothing explained the
   Kali console the launcher actually opens (`vm_object('attack_vm', …)`, :1837). Against the
   m01 bar ("A Kali Linux system IT have prepared for your security audit"), the attacker box
   was unexplained in-fiction. Fixed by rewording the observations to place a field console at
   the rack, left by Agent HaX (the on-wire support NPC), on a quiet network — diegetic,
   and consistent with the "do it quietly" premise. Now reads as a prepared attacker box.
4. **Flag payoff — OK (exceeds the bar).** Every flag triggers a concrete story beat, not a
   scoreboard: flag 1 → `found_gitlist_vuln` + HaX's RCE beat and offers the git-secrets guide
   (:752-756); flag 2 → `found_leaked_creds`, "log in properly with them" (:760-764); flag 3 →
   `found_architect_comms` + the `architect@entropy.onion` mail tying the account to the
   Portland intercept, offers the privesc guide (:768-772); flag 4 → `found_access_logs`, the
   root-only auth log that places terminal/time. The interrogation-room evidence wall assembles
   the four flags into the case file against Nightshade (:2188-2189). The flags *do* something.
5. **Requiredness & pacing — OK.** `concludeRequires.tasksCompleted` = the four flag tasks
   (:525-532); `all_flags_submitted` latches only when all four booleans hold (:1331-1332) and
   gates the confrontation and debrief. The VM cannot be skipped. Field guides are paced to the
   beat they are needed, not dumped up front: recon on entering the server room (:1190-1194),
   scanning + vuln-analysis on first launcher interaction (:1200-1205), git-secrets on flag 1
   (:755), privesc on flag 3 (:771), CyberChef on recovering the encoded comms (:1026-1029).
6. **Graph coherence — OK.** The integrated graph puts `vmch_*`/`vmfl_*` on the critical path:
   `gitlist_repository_server → vmch_recover_gitlist_exposure → … → vmch_escalate_to_root`,
   with the server-room access chain feeding in and the flag nodes feeding
   `aim_get_into_the_repo` and `aim_correlate_the_evidence` (dungeon_graph.md:449-452), which
   converge through the AND gate into `aim_confront_the_mole`. Prerequisites in, story unlocks
   out — matching the assessment above.

### Mission-local fixes applied

- scenario.json.erb:1835 — `vm_launcher_gitlist.observations`: appended a sentence placing a
  Kali field console at the rack, left by Agent HaX on a quiet network (from: target-server
  description only → to: target description + diegetic attacker console). Resolves Check 3.
  Validator clean; ERB re-renders to valid JSON; no ink touched.

### Author-sized gaps

None. The VM is woven into the finale at or above the m01 bar on every check; the only gap was
the undescribed attacker console, which was a mission-local reword, not new puzzle/room/story
work. No `mission-puzzle-chains` referral needed.

### Shared-file note for the orchestrator

`secrets-in-git-history.md` lives in the shared `_labs/safetynet/` folder but is referenced
only by m08 (`grep` across all missions). No edit was needed this round; flagging only that it
is de facto m08-specific despite its shared location.
