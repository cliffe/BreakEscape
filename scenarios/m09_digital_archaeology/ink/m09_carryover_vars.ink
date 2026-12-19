// ================================================
// Mission 9: Digital Archaeology - carry-over imports
// imports: read-only, never assigned; FA §3.1
// Every m09 ink that reads an import starts with
//   INCLUDE m09_carryover_vars.ink
// and declares no import itself (a second VAR is a compile error).
// Never write `~ mNN_... =` anywhere: the engine reverts it and the
// validator errors. Strings default "", booleans false (CONTRACT §5.2).
// No knots, no logic in this file.
// ================================================

// ---- Tier 1 (19) ----
VAR m06_architect_identity_found = false
VAR m07_teacher_discussed = false
VAR m07_architect_echo_heard = false
VAR m08_nightshade_triple_agent = false
VAR m08_nightshade_arrested = false
VAR m08_nightshade_ko_before_fate = false
VAR m08_tomb_gamma_location_known = false
VAR m05_recruiter_deal_accepted = false
VAR m05_recruiter_deal_confessed = false
VAR m05_found_pipeline_list = false
VAR m05_torres_turned = false
VAR m05_final_choice = ""
VAR m03_victoria_fate = ""
VAR m02_gary_protected = false
VAR m01_maya_ko = false
VAR m06_monitoring_enabled = false
VAR m02_insider_asset_arrested = false
VAR m02_reeves_fate = ""
VAR m08_nightshade_tidied = false

// ---- Tier 2 (24) ----
// Stage 8: m04_voltage_escaped and m07_team_redirected dropped (read
// nowhere, ruling 17); m06_assets_seized added for the wall's seized-fund
// card (BP F-03).
VAR m01_final_choice = ""
VAR m04_crew_lost = false
VAR m01_kevin_ko = false
VAR m01_sarah_ko = false
VAR m02_patient_assaulted = false
VAR m02_exposed_hospital = false
VAR m02_ghost_deal_accepted = false
VAR m02_ghost_keys_used = false // S2: the deal counts only if the keys were used
VAR m02_paid_ransom = false
VAR m03_danny_fate = ""
VAR m03_danny_ko = false
VAR m03_directive_decoded = false
VAR m04_disclosure_choice = ""
VAR m04_voltage_captured = false
VAR m04_lore_safehouse_address_found = false
VAR m06_irina_recruited = false
VAR m06_minder_walked = false
VAR m06_assets_seized = false
VAR m07_team_assignment = ""
VAR m07_debrief_stance = ""
VAR m07_found_tomb_gamma = false
VAR m08_debrief_stance = ""
VAR m08_netherton_ko = false
VAR m08_netherton_hostile = false
VAR m08_hax_ko = false
// Alignment R1 m9 (stage 9): m08's mole hunt.
VAR m08_accused_vector = false
VAR m08_accused_phantom = false
VAR m08_named_on_evidence = false
// MI2 (PX m08 #170): HaX's "we count it after" was said to the player in m08.
VAR m08_nightshade_line_heard = false

// ---- Completed (8) ----
VAR m01_completed = false
VAR m02_completed = false
VAR m03_completed = false
VAR m04_completed = false
VAR m05_completed = false
VAR m06_completed = false
VAR m07_completed = false
VAR m08_completed = false
