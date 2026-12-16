# m03 Ghost in the Machine: VM Integration and Flag Ordering

How the SecGen VM and this Break Escape scenario relate, and why the four flag slots resolve to the documents they do. Read this before touching the top-level `flags` block, the `submit_*_flag` tasks, the drop-site flag station, the `vm-launcher`, or the SecGen scenario XML. The two sides are coupled by names and by order, and both couplings fail silently.

This file describes flags by role and story meaning only. It carries no flag values, passwords, codes or attack steps. The scenario's own comment lines and `STORY_FACTS.md` follow the same rule.

## The two files

| Side | File |
|------|------|
| SecGen VM definition | `SecGen/scenarios/break_escape/safetynet/m03_ghost_in_the_machine.xml` |
| Break Escape scenario | `scenarios/m03_ghost_in_the_machine/scenario.json.erb` |
| Mission pointer | `scenarios/m03_ghost_in_the_machine/mission.json` (`secgen_scenario`, line 6) |
| Copy of the SecGen XML | `scenarios/m03_ghost_in_the_machine/SECGEN_PROPOSED_m03_ghost_in_the_machine.xml` |

The SecGen XML is the source. The `SECGEN_PROPOSED_` file is a copy (identical when this was written; checked with `diff -q`). Unlike m02 and m04 there is no `secgen/` folder, so refresh the copy by hand after any XML change and re-run `diff`. Hacktivity builds the VMs from the path in `mission.json` and matches them to the mission through `sec_gen_batches.scenario`.

## How flags cross over

1. The SecGen XML declares two `<system>`s, each with a `system_name`:
   - `attack_vm` (Kali, 192.168.100.2 in the default build). The player's console. It holds no flags.
   - `ghost_in_machine_vm_network` (Debian 12, 192.168.100.3). One host running three services (FTP, a web host, a legacy build daemon on a high port) plus an SSH service for admin. It holds all four flags.
2. On build, SecGen emits the marker file (`flag_hints.xml`). Break Escape parses it in `mission.rb#parse_flag_hints_xml` into `flags_by_vm = { system_name => [flag, ...] }`. The key is the SecGen `system_name`, verbatim.
3. In `scenario.json.erb` the ERB helpers look the flags up by that key:
   - `vm_flags_json('ghost_in_machine_vm_network', [...])` builds the top-level `flags` map (line 108).
   - `flags_for_vm('ghost_in_machine_vm_network', [...])` builds the flag station's `flags` array (line 2160).
   - `acceptsVms` and `acceptsVmLabels` on the flag station use the same key (lines 2157-2158).
4. The console is a separate lookup. `vm_launcher_zero_day` (line 2121) calls `vm_object('attack_vm', {...})` (line 2128), which attaches the player's terminal to the Kali box. Console title and flag key differ on purpose: one is where you work, the other is where the flags live.

The second argument to each helper is the standalone fallback only. In Hacktivity the live per-build flags replace it, and the placeholders only let the scenario render and validate without a VM context.

Name-match rule: the string in `vm_flags_json`, `flags_for_vm`, `acceptsVms`, `acceptsVmLabels` and the `targetFlags` prefix must equal the SecGen `system_name`. If it does not, `flags_by_vm[key]` is `nil`, `vm_flags_json` returns `{}`, and the live flags never reach the station. This happens only in Hacktivity, never in standalone.

## Why document order sets flag order

`flag_1..flag_4` are 1-indexed by array position in `flags_by_vm[system_name]`. That array follows the `<challenge><flag>` order in the marker file, which is the document order of the `<generator type="flag_generator"/>` nodes in the SecGen XML (`system_reader.rb` collects module nodes by XPath in document order; `system.rb` iterates without re-sorting; `xml_marker_generator.rb` emits outputs in that order). Random choice only affects the flag format, never position or count. The m02 doc has the full trace.

m03 has one wrinkle. Flag 1 is generated once, as a system-level datastore (`scan_flag`) at the top of the system, and then read by two services (the FTP login banner and the web index source). It is one generator feeding two places, so it counts once and sits first in document order. Adding a second generator for the banner would silently turn four flags into five and shift everything below it.

## The mapping for `ghost_in_machine_vm_network`

| Slot | SecGen XML source (document order) | Where the player finds it | Game flag station entry | What it unlocks or sets in the game |
|------|-----------------------------------|---------------------------|-------------------------|-------------------------------------|
| `flag_1` | `scan_flag` datastore, shown in the FTP login banner and in a comment in the web index source | The scan and the service banners (recon, no exploit) | `flag_station_dropsite:ghost_in_machine_vm_network-flag1`, task `submit_network_scan_flag` | Reward item "Training Network Map". HaX text "Scan's in..." after 2 s. Sets `flag_scan_submitted`. |
| `flag_2` | `strings_to_leak` of the FTP vulnerability module (post-compromise, root-only file, with a note on the build) | Getting into the FTP service as root | `...-flag2`, task `submit_ftp_flag` | Reward item "FTP Rehearsal Note". HaX text about the next hospital sale and survey ZD-S-214 (variant if Danny is already KO'd or protected). Sets `flag_ftp_submitted`. |
| `flag_3` | The web service `strings_to_leak`, a letter-shifted price list in the page source comments | Reading the web host's page source, then decoding the shifted text (the shift is mailed in the game, in Sterling's unsent email) | `...-flag3`, task `submit_http_flag` | Reward item "Zero Day Price List". HaX text names Sterling's shift if `draft_seen`, with a neutral twin otherwise. Sets `flag_http_submitted`. |
| `flag_4` | `strings_to_leak` of the legacy build-daemon vulnerability module, the seller's transaction log | Command execution through the legacy daemon | `...-flag4`, task `submit_distcc_flag` | Reward item "Zero Day Transaction Log" (its `onRead` sets `transaction_log_read`, completing `find_operational_logs`). HaX text "Got the distcc logs", then the revelation call two minutes later if the player has not rung first. Sets `flag_distcc_submitted`. |

Notes on the mapping:

- The four tasks sit in the `act2_breach_server_room` aim (lines 327-369), unlocked by `clone_call_done` (the night turn). Each task's `targetFlags` entry names the flag station and flag slot, so a reorder on the SecGen side will not break the tasks. It will swap what each submission means.
- `flagRewards[i]` pairs with `flags[i]` by position on the station (line 2169). Reward order must stay scan, FTP, price list, log.
- The four flags can be submitted in any order. Each `flag_*_submitted` global carries the same all-four check, and only the last one to land sets `night_confrontation_ready` and unlocks the `moral_choices` aim (lines 1274-1300).
- The ending is gated on all four tasks (`concludeRequires.tasksCompleted`, lines 511-517). Missing a flag stops the debrief.
- The attack box has no flag. The `student` account on the target holds orientation notes and a lab journal for immersion only (no flag, no buyer names, no safe code).
- The `ssh_root_login` module in the XML only stands up SSH with a strong root password. There is no SSH flag.
- The transaction log item in the game takes its text from `operational_log_content` (scenario line 80), written to mirror the log on the VM. The flag-4 reward item and the VM file should stay in step.

## If you edit either side

- Reordering or adding a `flag_generator` node, or moving flag 1 away from the top-of-system datastore, renumbers the flags. After any such edit, re-derive the table above and update the flag station `flagRewards`, the four `targetFlags` entries and the tasks' descriptions.
- Renaming `ghost_in_machine_vm_network` needs every matching key on the game side updated: `vm_flags_json`, `flags_for_vm`, `acceptsVms`, `acceptsVmLabels`, the `targetFlags` prefixes, and any `vm_object` lookup if the console system is renamed too.
- Changing the story text of a flag-bearing file (FTP note, price list, transaction log) means updating the matching reward item in `itemsHeld` and `operational_log_content`, and vice versa.
- Changing the letter-shift number means updating Sterling's unsent draft email and the CyberChef text in the game, not just the VM.
- Keep the copy file in step with the SecGen XML (no automatic sync here).
- Durable fix, not done here: give each flag an explicit id and key `parse_flag_hints_xml` by name instead of position.

See `README_scenario_design.md` ("How SecGen and Break Escape scenarios relate") and `scenarios/m02_ransomed_trust/VM_INTEGRATION.md` for the general pattern.

## Known mismatches

- Transaction log discount line differs. SecGen says the 15% ENTROPY affiliate discount was "applied" (`m03_ghost_in_the_machine.xml:320`); the game's `operational_log_content` reads "all prices net of the 15% ENTROPY affiliate discount" (`scenario.json.erb:80`). The code comment at line 2208 calls the text verbatim.
- Price list premium wording differs. SecGen still says the healthcare premium is "applied" on the 25,000 line (`m03_ghost_in_the_machine.xml:286`); the game's price list item now reads "40% premium included" on its own line (`scenario.json.erb:2202`, per `STORY_FACTS.md` NO-10).
- FTP operator note differs. The game's "FTP Rehearsal Note" carries a quoted line telling people not to patch the build (`scenario.json.erb:2192`); the VM's root note has no such line (`m03_ghost_in_the_machine.xml:229-239`).
