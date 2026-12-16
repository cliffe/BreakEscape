# m10 Full Disclosure: VM Integration and Flag Ordering

How the SecGen VM set and this Break Escape scenario relate, and why the four flags resolve to the documents they do. Read this before touching the `m10_vms` and `m10_stations` tables, the top-level `flags` block, the `submit_flag_N` tasks, the four flag stations, the console launchers, or the SecGen scenario XML. The two sides are coupled by names, by order and by a few shared values, and each coupling fails silently.

This file describes flags by role and story meaning only. It carries no flag values, passwords, codes, ports or attack steps. Where a value must match on both sides, it says so and points at the variable.

## The two files

| Side | File |
|------|------|
| SecGen VM definition | `SecGen/scenarios/break_escape/safetynet/m10_full_disclosure.xml` |
| Break Escape scenario | `scenarios/m10_full_disclosure/scenario.json.erb` |
| Mission pointer | `scenarios/m10_full_disclosure/mission.json` (`secgen_scenario`, line 6) |

There is no copy of the XML inside the scenario folder (m02 and m04 keep one under `secgen/`). The SecGen file is the only source. Hacktivity builds the VMs from the path in `mission.json`.

## How flags cross over

1. The SecGen XML declares four `<system>`s, each with a `system_name` (XML lines 107, 141, 269 and 415):
   - `attack_vm` (Kali). The player's console. Holds no flags.
   - `bunker_monitor`. The security monitoring host at the Tomb Gamma gate. Holds two flags.
   - `release_host`. The host that runs the release service in a container. Holds one flag.
   - `core_host`. The Architect's own box. Holds one flag.
2. On build, SecGen emits the marker file (`flag_hints.xml`). Break Escape parses it in `mission.rb#parse_flag_hints_xml` into `flags_by_vm = { system_name => [flag, ...] }`. The key is the SecGen `system_name`, verbatim.
3. Unlike m02 to m05, the flags number per system, not across the mission. `bunker_monitor` has `flag_1` and `flag_2`. `release_host` and `core_host` each have only `flag_1`. The game turns this into four mission flags with the `m10_stations` table (scenario lines 77-82), which names the system and the zero-based index within that system for each station.
4. The ERB reads that table and calls the helpers:
   - The top-level `flags` map loops over `m10_vms` (lines 71-75, 1355-1359) and calls `vm_flags_json` for each system.
   - `station_flags` (lines 105-109) calls `flags_for_vm(system, fallback)` and slices out the one flag at the station's index, so each station holds exactly one flag.
   - `acceptsVms` and `acceptsVmLabels` on each station use the same system key (lines 2862-2863, 3962-3963, 4027-4028, 4613-4614).
   - `target_flag` (line 101) builds the task prefix `<station id>:<system>-flag1`. Each task holds the one flag its station accepts.
   - `station_hints` (lines 110-114) lists the other stations' flags as `hintOnlyFlags`, so a flag taken to the wrong station gets a pointer to the right one.
5. The console is a separate lookup. Three launchers call `vm_object` with the console key: `gate_console` (line 2837), `hall_console` (line 3937) and `core_console_vm` (line 4621). The key is the SecGen `attack_vm` system. The title is only a label. The console box and the flag boxes are different systems.

The fallback lists in `m10_vms` are standalone and dev-render values only. In Hacktivity the live per-build flags replace them.

Name-match rule: the strings `bunker_monitor`, `release_host` and `core_host` in `m10_vms` and `m10_stations`, and the console key in the launchers, must equal the SecGen `system_name` values. If a key is wrong, `flags_by_vm[key]` is `nil`, the helper returns an empty list, and the live flags never reach the station. This only happens in Hacktivity. The same three names also feed `vm_ip_for` (lines 95-97), which looks addresses up by VM title.

## Why document order sets flag order

`flag_N` within a system follows the document order of the `<generator type="flag_generator"/>` nodes in that system's XML (`system_reader.rb`, `system.rb` and `xml_marker_generator.rb` all preserve it; the m02 doc has the full trace). Random choice only affects the flag format, never position or count.

Only `bunker_monitor` has two generators, so only it depends on order. The monitoring host's foothold module comes first in the system, so its flag (XML line 166) is `flag_1`, and the `staging` account's flag (XML line 245) is `flag_2`. Moving the account module above the foothold module swaps the two stations' flags. `release_host` and `core_host` have one generator each, so order cannot change them.

The Hacktivity side numbers flags by the document position it records on import, not by database row order, so slots stay stable across VM sets.

## The mapping, per VM

| System | Slot | SecGen XML source | Where the player finds it | Station and task | What it unlocks in the game |
|--------|------|-------------------|---------------------------|------------------|-----------------------------|
| `bunker_monitor` | `flag_1` | The foothold module's `strings_to_leak` generator (XML line 166), the proof of a foothold on the security monitoring host | A foothold on the monitoring host through its web-exposed console | `gate_terminal` (line 2851), task `submit_flag_1` (line 1539), event `flag_1_in` | Sets `flag1_submitted`. The blast door waits on it (`blast_tunnel`), and HaX's breach call follows. |
| `bunker_monitor` | `flag_2` | The `staging` account's `strings_to_leak` generator (XML line 245), the staging copy of the release schedule | The same host, as a user, behind a staging sign-in card the player finds in the game first | `release_console` (line 3950), task `submit_flag_2` (line 1579), event `flag_2_in` | Sets `flag2_submitted`. With flag 3 and the shutter cut, opens the gallery stair. |
| `release_host` | `flag_1` | The container-escape module's `strings_to_leak` generator (XML line 392), the proof of a way out of the release service's container onto its host | Root on the host beneath the container, in root's home beside the arming and kill configuration | `sealed_hatch` (line 4013), task `submit_flag_3` (line 1580), event `flag_3_in` | Sets `flag3_submitted`. The hatch then reads back an excerpt of the kill config (variant at line 4022) and points the player at the core console. With flag 2, opens the gallery stair. |
| `core_host` | `flag_1` | The sealed archive module's generator (XML line 501), a flag inside an archive that needs the core access code | The Architect's host, once the access code is found in the game | `core_host_terminal` (line 4607), task `submit_flag_4` (line 1595), event `flag_4_in` | Sets `flag4_submitted`. Starts the Seattle countdown and Tesseract's flag-4 lines. Opens the core host's file index (`core_files`, line 4635). |

Notes on the mapping:

- The mission-level flag numbers (1 to 4) are the game's. They are not SecGen slots. Station 2 reads `bunker_monitor` index 1, and stations 3 and 4 read index 0 of their own systems.
- Each station accepts one system only (`acceptsVms`), so a flag from the wrong box is refused.
- `flagRewards[i]` pairs with `flags[i]` by position. Each station has one flag and one reward, and each only emits the matching `flag_N_in` event.
- The ending is gated on all four tasks (`concludeRequires.tasksCompleted`, line 1606).
- The release host's hand-off log names the per-build port the release service listens on. The game does not hand the port out. A `random_unregistered_port` in the XML means it differs per build.
- The core access code is a variable in the scenario (`core_access_key`) and a value in the XML (lines 469 and 492). They must match. This file does not repeat it.
- The staging sign-in pair and the release host's duty-sheet password are likewise pinned in the XML and held in the scenario's Codes block. They must match on both sides. Values are not repeated here.
- The monitoring host's console port is pinned in the XML and held in the scenario's `monitor_console_port` variable. Keep them equal.
- The console login on the three launchers' post-it matches the base Kali account. If the base image changes, update all three notes.

## If you edit either side

- Reordering or adding a `flag_generator` node in `bunker_monitor` swaps flags 1 and 2. Re-derive the table, then update `m10_stations` (the `index` values), the task labels, the `flagRewards` events and the per-flag HaX mappings and ink flags.
- Adding a second flag to `release_host` or `core_host` changes nothing until `m10_stations` points at it. Changing which flag a station reads means changing its `index`.
- Renaming any of the four systems needs the key updated in `m10_vms`, `m10_stations`, `bunker_monitor_ip`, `release_host_ip` and `core_host_ip` (lines 95-97), and the launcher keys. Renaming `attack_vm` needs the `vm_object` key updated in all three launchers.
- Changing the staging login, the duty-sheet password, the core access code or the console port in the XML means changing the matching scenario variable in the same commit.
- Changing where a flag sits (which account, which file) means checking the matching hint text in the scenario, the in-game documents that point at it, and the `hintOnlyFlags` wording.
- There is no in-folder copy of the XML to refresh. If one is added later, keep it byte-identical with `cp` and `diff`.
- Durable fix, not done here: give each flag an explicit id and key `parse_flag_hints_xml` by name instead of position.

See `README_scenario_design.md` ("How SecGen and Break Escape scenarios relate") and `scenarios/m02_ransomed_trust/VM_INTEGRATION.md` for the general pattern.

## Known mismatches

- The XML description says flag 4 is submitted "after the clock is stopped" (XML:40). In the game the Seattle count starts when flag 4 is heard, and the core console stops it afterwards (`flag4_heard` and the `seattle_release` timer, `STORY_FACTS.md` lines 419-420; flag 4 gates only `submit_flag_4`, scenario:1595).
