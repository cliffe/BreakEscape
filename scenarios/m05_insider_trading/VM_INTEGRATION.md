# m05 Insider Trading: VM Integration and Flag Ordering

How the SecGen VM and this Break Escape scenario relate, and why the four flag slots resolve to the documents they do. Read this before touching the top-level `flags` block, the `submit_flagN` tasks, the evidence flag station, the `vm-launcher`, the portal login card, or the SecGen scenario XML. The two sides are coupled by names, by order and by a shared login, and each coupling fails silently.

This file describes flags by role and story meaning only. It carries no flag values, passwords, codes, badge numbers or attack steps. Where a value must match on both sides, it says so and points at the variable.

## The two files

| Side | File |
|------|------|
| SecGen VM definition | `SecGen/scenarios/break_escape/safetynet/m05_insider_trading.xml` |
| Break Escape scenario | `scenarios/m05_insider_trading/scenario.json.erb` |
| Mission pointer | `scenarios/m05_insider_trading/mission.json` (`secgen_scenario`, line 6) |

There is no copy of the XML inside the scenario folder (m02 and m04 keep one under `secgen/`). The SecGen file is the only source. Hacktivity builds the VMs from the path in `mission.json` and matches them to the mission through `sec_gen_batches.scenario`.

## How flags cross over

1. The SecGen XML declares two `<system>`s, each with a `system_name`:
   - `attack_vm` (Kali, 172.16.0.3 in the default build). The player's console. Holds no flags.
   - `qdc_research_server` (Debian 10 desktop, 172.16.0.2 in the default build). Quantum Dynamics Corporation's Bludit research portal. Holds all four flags. Its addresses come from `network_ip` entries, not pinned values.
2. On build, SecGen emits the marker file (`flag_hints.xml`). Break Escape parses it in `mission.rb#parse_flag_hints_xml` into `flags_by_vm = { system_name => [flag, ...] }`. The key is the SecGen `system_name`, verbatim.
3. In `scenario.json.erb` the ERB helpers look the flags up by that key:
   - `vm_flags_json('qdc_research_server', [...])` builds the top-level `flags` map (line 120).
   - `flags_for_vm('qdc_research_server', [...])` builds the flag station's `flags` array (line 2470).
   - `acceptsVms` and `acceptsVmLabels` on `flag_station_evidence` use the same key (lines 2468-2469).
4. The console is a separate lookup. `vm_launcher_bludit` (line 2450) calls `vm_object('attack_vm', {...})` (line 2457) with the title `kali`. The key (`attack_vm`) is the SecGen system, the title is only a label. The console box and the flag box are different systems.

The second argument to each helper is the standalone fallback only. In Hacktivity the live per-build flags replace it.

Name-match rule: the string in `vm_flags_json`, `flags_for_vm`, `acceptsVms`, `acceptsVmLabels` and the `targetFlags` prefix must equal the SecGen target `system_name`, and the `vm_object` key must equal the console `system_name`. If a flag key is wrong, `flags_by_vm[key]` is `nil`, `vm_flags_json` returns `{}`, and the live flags never reach the station. This only happens in Hacktivity.

## Why document order sets flag order

`flag_1..flag_4` follow the document order of the `<generator type="flag_generator"/>` nodes in the SecGen XML (`system_reader.rb`, `system.rb` and `xml_marker_generator.rb` all preserve it; the m02 doc has the full trace). Random choice only affects the flag format, never position or count.

m05 has two extra rules, both written into the XML at lines 141-155:

- Two generators sit on the same module. SecGen inserts each input generator immediately before the module it feeds and keeps two generators on one module in XML order, so the `strings_to_pre_leak` generator (flag 1) always numbers before the `strings_to_leak` generator (flag 2). Keep the pre-leak input above the leak input.
- The web-exploitation module is first in the system, so its two flags always number before the account module (flag 3) and the sudo module (flag 4). Keep it above them.

The Hacktivity side used to number flags by database row order, which shuffled per VM set and on some sets reversed the story meaning. It now records each flag's document position (`Flag#position`) and numbers by that (`extract_flags_by_vm`), so slots 1-4 are stable. The scenario comments at lines 111-118 say the `submit_flagN` labels, `flagRewards` and per-flag HaX beats are pinned to this order.

## The mapping for `qdc_research_server`

| Slot | SecGen XML source (document order) | Where the player finds it | Game flag station entry and task | What it sets or says in the game |
|------|-----------------------------------|---------------------------|----------------------------------|----------------------------------|
| `flag_1` | `strings_to_pre_leak` of the Bludit module (XML line 168), the IT on-call handover note, which says where the portal login lives (the lockbox in the server room, opened with the on-call admin's badge number) | Recon of the portal | `flag_station_evidence:qdc_research_server-flag1`, task `submit_flag1` | Sets `flag1_submitted`. Completes `access_bludit_vm`. HaX text: the note says where the login lives, go and get it. |
| `flag_2` | `strings_to_leak` of the same Bludit module (XML line 171), the post-exploitation proof | A foothold on the portal's web server through the authenticated upload path | `...-flag2`, task `submit_flag2` | Sets `flag2_submitted`. Completes `access_bludit_vm`. HaX text: you are on the box, find who has been living on it. |
| `flag_3` | Leaked file in the `portaladmin` account home, from the accounts module (XML line 237): the insider's staging manifest and the insider's own notes | User-level access on the box | `...-flag3`, task `submit_flag3` | Sets `flag3_submitted` and `privesc_guide_offered`. HaX text names the staging badge (no name on it) and offers the sudo guide. Sets up the `named_before_portal` check if the player named the insider earlier. |
| `flag_4` | `strings_to_leak` of the sudo-misconfiguration module (XML line 290), the Architect's signed acquisition authorisation, encoded, readable only by root | Root-level access on the box, then decoding | `...-flag4`, task `submit_flag4` | Sets `flag4_submitted` and, if no fate has been chosen yet, HaX rings the player to read the authorisation aloud (`topic_architect`, sets `architect_approval_confirmed`). Declining leaves a callback and a text. |

Notes on the mapping:

- The flags can be submitted in any order. Each `flagN_submitted` mapping ticks `access_bludit_vm`, so that task no longer depends on using the launcher (the launcher emits no event on real use).
- The ending is gated on all four tasks (`concludeRequires.tasksCompleted`, lines 588-595). The fate scene, the nags (lines 1501-1511) and the last-flag call-in texts (lines 1249-1258) all test the four `flagN_submitted` globals.
- `flagRewards[i]` pairs with `flags[i]` by position (line 2471) and only sets the four globals.
- The game's tasks and the XML description say the same thing: slot 1 recon, 2 web exploitation, 3 user access, 4 root.
- The portal admin login is fixed on both sides. The XML pins the Bludit module's `known_username` and `known_password` and the shared OS account (XML lines 177-195) to the same pair that `portal_admin_user` and `portal_admin_password` hold in the scenario (lines 88-89), and the login card in the IT lockbox (`portal_login_card_text`, line 91) prints that pair. If either side changes, the other side must change with it, or the card stops working. This file does not repeat the values.
- The lockbox code is the on-call admin's badge number, which the handover note names as the code. It lives in `oncall_lockbox_code` in the scenario. The VM's handover note must keep pointing at the lockbox and at the badge, not at the login itself (see the comment at line 2503).

## If you edit either side

- Reordering or adding a `flag_generator` node, or moving the `strings_to_pre_leak` input below `strings_to_leak`, or moving the Bludit module below the accounts module, renumbers the flags. Re-derive the table above, then update the `submit_flagN` task labels, `targetFlags`, `flagRewards` order, the per-flag HaX mappings and the `flagN_discussed` ink flags.
- Renaming `qdc_research_server` needs every matching key on the game side updated: `vm_flags_json`, `flags_for_vm`, `acceptsVms`, `acceptsVmLabels` and the `targetFlags` prefixes. Renaming `attack_vm` needs the `vm_object` key updated.
- Changing the portal login on the VM means changing `portal_admin_user` and `portal_admin_password` in the scenario in the same commit.
- Changing the lockbox code or the handover note means checking the badge-reader log, Owen's dialogue and `oncall_lockbox_code` together.
- Changing the staging badge number in the flag-3 manifest means checking HaX's flag-3 text and the ink that discusses it.
- There is no in-folder copy of the XML to refresh. If one is added later, keep it byte-identical with `cp` and `diff`.
- Durable fix, not done here: give each flag an explicit id and key `parse_flag_hints_xml` by name instead of position.

See `README_scenario_design.md` ("How SecGen and Break Escape scenarios relate") and `scenarios/m02_ransomed_trust/VM_INTEGRATION.md` for the general pattern.

## Known mismatches

None found in the flag order, the system names, the console key, the console fallback address, the portal login pair or the lockbox pointer. The game and XML agree on slot 1 = handover note, 2 = web foothold, 3 = staging manifest, 4 = Architect's authorisation.
