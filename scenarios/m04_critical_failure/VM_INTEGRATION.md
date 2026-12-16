# m04 Critical Failure: VM Integration and Flag Ordering

How the SecGen VM and this Break Escape scenario relate, and why the four flag slots resolve to the documents they do. Read this before touching the top-level `flags` block, the `submit_*_flag` tasks, the drop-site flag station, the `vm-launcher`, or the SecGen scenario XML. The two sides are coupled by names and by order, and both couplings fail silently.

This file describes flags by role and story meaning only. It carries no flag values, passwords, codes or attack steps.

## The two files

| Side | File |
|------|------|
| SecGen VM definition | `SecGen/scenarios/break_escape/safetynet/m04_critical_failure.xml` |
| Break Escape scenario | `scenarios/m04_critical_failure/scenario.json.erb` |
| Mission pointer | `scenarios/m04_critical_failure/mission.json` (`secgen_scenario`, line 6) |
| Copy of the SecGen XML | `scenarios/m04_critical_failure/secgen/m04_critical_failure.xml` |

The SecGen XML is the source. The `secgen/` copy was byte-identical when this was written (`diff -q`, no output). Refresh it with `cp` after any XML change and check with `diff`. Hacktivity builds the VMs from the path in `mission.json` and matches them to the mission through `sec_gen_batches.scenario`.

## How flags cross over

1. The SecGen XML declares two `<system>`s, each with a `system_name`:
   - `bms_jump_server` (Debian 12 desktop, pinned to 192.168.100.10 in the default build). The OT-side jump host between Albion's corporate LAN and the BMS/SCADA segment. Holds all four flags.
   - `kali` (Kali with the exploitation and scanning tools, 192.168.100.3). The player's console. Holds no flags.
2. On build, SecGen emits the marker file (`flag_hints.xml`). Break Escape parses it in `mission.rb#parse_flag_hints_xml` into `flags_by_vm = { system_name => [flag, ...] }`. The key is the SecGen `system_name`, verbatim.
3. In `scenario.json.erb` the ERB helpers look the flags up by that key:
   - `vm_flags_json('bms_jump_server', [...])` builds the top-level `flags` map (line 130).
   - `flags_for_vm('bms_jump_server', [...])` builds the flag station's `flags` array (line 2068).
   - `acceptsVms` and `acceptsVmLabels` on the flag station use the same key (lines 2066-2067).
4. The console is a separate lookup. `vm_launcher_bms_jump_server` (line 2032) calls `vm_object('kali', {...})` (line 2048), which attaches the terminal to the Kali box. A comment at line 2039 records why: launching the target put the console on the victim and left the attacker unreachable, which made the kill chain unplayable. The launcher's id has the target's name, but its `vm_object` key must be `kali`.
5. The address printed in game for the jump server comes from `jump_server_ip` (line 98), which takes the live address from the VM set and falls back to the pinned default. The fallback must match the pinned address in the XML. The fallback for the Kali console matches the second pinned address.

The second argument to each helper is the standalone fallback only. In Hacktivity the live per-build flags replace it.

Name-match rule: the string in `vm_flags_json`, `flags_for_vm`, `acceptsVms`, `acceptsVmLabels` and the `targetFlags` prefix must equal the SecGen target `system_name`, and the `vm_object` key must equal the console `system_name`. If a flag key is wrong, `flags_by_vm[key]` is `nil`, `vm_flags_json` returns `{}`, and the live flags never reach the station. This only happens in Hacktivity.

## Why document order sets flag order

`flag_1..flag_4` are 1-indexed by array position in `flags_by_vm[system_name]`, which follows the document order of the `<generator type="flag_generator"/>` nodes in the SecGen XML (`system_reader.rb`, `system.rb` and `xml_marker_generator.rb` all preserve it; the m02 doc has the full trace). Random choice only affects the flag format, never position or count. The XML's own description block repeats this and says to update `targetFlags` in the game rather than renumber the XML.

Two flags come from one module. The FTP vulnerability has two `strings_to_leak` encoders, and `leak_files` pairs them with the two `leaked_filenames` entries by position (a `zip`). Encoder 1 is flag 2 and encoder 2 is flag 3, and the filenames must stay in the same order.

## The mapping for `bms_jump_server`

| Slot | SecGen XML source (document order) | Where the player finds it | Game flag station entry and task | What it sets or says in the game |
|------|-----------------------------------|---------------------------|----------------------------------|----------------------------------|
| `flag_1` | The `parameterised_website` service, `strings_to_leak`, a comment in the index source of the falsified rack-status page | Mapping the OT network and reading the status page the scan turns up (recon) | `flag_station_dropsite:bms_jump_server-flag1`, task `submit_network_scan_flag` | Sets `flag_network_scan_submitted`. HaX points at the FTP service and offers the ProFTPD guide after 1.5 s. |
| `flag_2` | First `strings_to_leak` encoder of the FTP vulnerability module, the cross-cell coordination notes (leaked under `/root`) | The FTP service, which gives a root shell | `...-flag2`, task `submit_ftp_intel_flag` | Sets `flag_ftp_intel_submitted`. Completes `investigate_compromised_services`. HaX offers the Erlang guide after 2 s, and points at the second root file after 7 s. |
| `flag_3` | Second `strings_to_leak` encoder of the same FTP module, the root-only charge-ceiling override document | The same root shell, one more file | `...-flag3`, task `submit_privesc_flag` | Sets `flag_privesc_submitted`. HaX text on the override after 4 s, skipped if it was the last flag. |
| `flag_4` | `strings_to_leak` of the Erlang/OTP SSH vulnerability module, the maintenance crew's operator notes | A foothold on the jump server through the crew's left-behind control-stack SSH service on a high port (the job card names the port) | `...-flag4`, task `submit_erlang_rce_flag` | Sets `flag_erlang_rce_submitted`. The old HaX mapping on this event is a never-firing placeholder (line 1194). |

Notes on the mapping:

- The tasks in the `map_the_attack` aim are listed scan, FTP, Erlang, then override (lines 387-439), but the slots are scan = 1, FTP = 2, override = 3, Erlang = 4. The `targetFlags` entries carry the slot, so the display order and the flag order differ on purpose. Do not "fix" the task order to match the slot numbers without checking `targetFlags`.
- `flagRewards[i]` pairs with `flags[i]` by position (line 2080) and sets the `flag_*_submitted` globals. The `objective_task_completed` mappings set the same globals (lines 1424-1427), so both routes are harmless duplicates.
- Four mappings each check the other three flags and set `all_flags_in` (lines 1428-1431); only the last flag to arrive passes. Flags can be submitted in any order. Completing all four tasks completes `map_the_attack`, which sets `attack_mechanism_known` and starts the HUD clock (line 1407).
- The ending is gated on all four tasks (`concludeRequires.tasksCompleted`, lines 495-500).
- Flags 2 and 3 are on the same service by design: the FTP stage already gives root, so there is no separate escalation step. An older escalation stage was removed (2026-11-20, see the comments at lines 1180 and 1189). Line 1194 is an index placeholder because the server keys eventMappings by position. Do not delete it.
- The in-game job card (line 2154) prints the foothold port from the `foothold_port` variable (line 86). The XML's `ssh_port` input must carry the same value (the XML comment at lines 217-219 says so).

## If you edit either side

- Reordering or adding a `flag_generator` node, or swapping the two FTP encoders, renumbers the flags. Re-derive the table above and update the four `targetFlags`, the `flagRewards` order and the HaX texts that name "the second file".
- Keep the two FTP `leaked_filenames` in the same order as the two encoders, and keep bare `<value>` entries out of that `strings_to_leak`.
- Renaming `bms_jump_server` needs every matching key on the game side updated: `vm_flags_json`, `flags_for_vm`, `acceptsVms`, `acceptsVmLabels`, the `targetFlags` prefixes, and the `vm_ip_for` lookup that feeds `jump_server_ip`. Renaming `kali` needs the `vm_object` key (and its `title`) updated.
- Changing the pinned subnet or addresses means updating the fallbacks in `jump_server_ip` and the console `ip`.
- Changing the foothold port means changing the XML input and `foothold_port` together.
- Keep the `secgen/` copy in step with the SecGen XML.
- Durable fix, not done here: give each flag an explicit id and key `parse_flag_hints_xml` by name instead of position.

See `README_scenario_design.md` ("How SecGen and Break Escape scenarios relate") and `scenarios/m02_ransomed_trust/VM_INTEGRATION.md` for the general pattern.

## Known mismatches

None found in the flag order, the system names, the console key, the pinned addresses or the foothold port. The game and XML agree on slot 1 = status page, 2 = FTP coordination notes, 3 = root-only override, 4 = Erlang foothold.
