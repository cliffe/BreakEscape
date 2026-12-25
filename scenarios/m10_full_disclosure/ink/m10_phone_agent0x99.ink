INCLUDE m10_carryover_vars.ink
// ================================================
// Mission 10: Full Disclosure - Agent HaX on the phone (agent_0x99)
// Group B, stage 7b. Contract: scenarios/m10_full_disclosure/CONTRACT.md §1.4.
// Home knot: start. It prints nothing and writes nothing (phone preload,
// PASS2 lesson 36), so the jam check runs on every open.
// Text, never voiced: start, jammed, support_hub and every topic, console.
// Voiced calls (F20; CONTRACT §4): breach_call, inner_door_call,
// tripwire_call, ladder_call, stair_call, gallery_open_call, cut_call. Each ends
// #exit_conversation then -> DONE: a phone thread whose story has ended
// restarts at start on the next open (m09 CONTRACT §455), and no call knot
// diverts into start, support_hub or a hub topic. No printed variable in any
// call knot. M11: the KO cut call's unvoiced Narrator line was removed.
// HaX's own lines take no prefix (phone-self-prefix). Netherton, Malhotra,
// Nightshade and the raid team speak on the net with their prefixes.
// ================================================

// File-locals (hax_ prefix): topics asked once.
VAR hax_how_asked = false
VAR hax_why_asked = false
VAR hax_hour_asked = false
VAR hax_headstart_asked = false
VAR hax_fence_asked = false
VAR hax_power_asked = false
VAR hax_backdoor_asked = false
VAR hax_console_asked = false
VAR hax_vault_asked = false
VAR hax_hatch_asked = false
VAR hax_live_asked = false  // hub gate: What's still live retires after the first ask
VAR hax_alibi_told = false  // scenario design R3: the alibi breakdown has been given (independent of clue_alibi)
VAR hax_monitor_asked = false  // educational R1 (E-m6): the flag-1 concept steer
VAR hax_box_asked = false      // educational R1 (E-m6): the flag-4 concept steer
VAR hax_suspect = ""
VAR hax_last_warned = false  // PX slice 1c A: the second-name warning has been said
VAR cut_ko_told = false   // M11: the KO narrator line was removed; kept for saved games
VAR hax_open_said = false  // PX-m8: "Line stays open." once per thread
VAR tess_text_sent = false  // R5 m7: set by the tesseract_phone mapping when the tunnel text is sent
VAR fingerprint_guide_given = false  // declared here only, so the other m10 inks need no recompile

=== function hax_guide_ready() ===
~ return (keypad_dusted and not fingerprint_guide_given) or (guide1_offered and not guide1_given and not flag1_submitted) or (guide2_offered and not guide2_given and not flag2_submitted) or (guide3_offered and not guide3_given and not flag3_submitted) or (guide4_offered and not guide4_given and not flag4_submitted)

=== function hax_quintero_free() ===
~ return not quintero_ko and officer_out != "quintero"

=== function hax_console_pending() ===
~ return head_start_killed == "" and head_start_out == "" and (share_zero_day == "live" or share_resale == "live")

// Hub gate: while the sleeper chain is unfinished and no officer is out, share topics wait so the hub stays at five. After a wrong name they free only once the alibi and sign-out asks are done.
=== function hax_sleeper_busy() ===
~ return (whodunit_live and not sleeper_closed and ((clue_door_log and not hax_alibi_told) or (clue_bench_log and not signout_read) or (clue_door_log and clue_bench_log and not wren_at_core and accused == "" and officer_out == "")))

// ---------------- home and hub (text) ----------------

=== start ===
{ending == "joined": -> line_dead}
{ending != "": -> after_ending}
{hax_jammed: -> jammed}
-> support_hub

// Stage 9 follow-up: once his ending is chosen the hub is closed. One rest
// line by ending and the exit; on Join, nothing at all from her.
=== after_ending ===
{
- ending == "executed":
    Not now.
- ending == "scorched":
    Get out with the team. We'll talk at the hearing.
- else:
    It's done. Come up when you're ready.
}
+ [That's all.]
    #exit_conversation
    -> DONE

=== line_dead ===
+ [Hang up.]
    #exit_conversation
    -> DONE

// OT §5 "The jam": one line and the exit, nothing else.
=== jammed ===
+ [Hang up.]
    #exit_conversation
    -> DONE

// Scenario design R1 n2: the console and vault topics retire once flag4_lines has said both in the scene.
// OT §5. Choices only (phone resting knot). Newest topics first; each retires
// on its own guard or when its aim is done. Where are we? and That's all. stay.
// Hub gate: at most five choices on screen.
=== support_hub ===
// A thread parked here never re-runs start, so its three tests are repeated
{ending == "joined": -> line_dead}
{ending != "": -> after_ending}
{hax_jammed: -> jammed}
+ {flag4_submitted and not flag4_heard and not hax_console_asked} [The console.] -> console_fact
+ {flag4_submitted and not flag4_heard and not hax_vault_asked} [The vault line.] -> vault_line
+ {outer_lock_open and not hax_jammed and not what_went_out_given and not core_greeted} [What went out?] -> what_went_out
// Fix round 4: after the player refuses Vos, the way through the outer lock, in plain words. Retires when the lock opens.
+ {vos_outcome == "refused" and not outer_lock_open and not hax_jammed} [How do I get through the outer lock now?] -> outer_lock_way
+ {flag2_submitted and not hax_jammed and not outer_lock_open and not hax_live_asked and not hax_sleeper_busy() and not (power_room_entered and cut_by_hand and not gallery_shutter_cut)} [What's still live?] -> whats_live
// PX-M3c: "[What's still live?]" no longer diverts into the backdoor, so the
// hub offers "[The backdoor.]" from flag 2, not only after the outer lock.
// Hub gate: the backdoor waits until What's still live has been asked.
+ {flag2_submitted and backdoor_channel_live and not backdoor_closed and not hax_backdoor_asked and hax_live_asked and not hax_sleeper_busy() and not (power_room_entered and cut_by_hand and not gallery_shutter_cut)} [The backdoor.] -> backdoor_topic
// Alignment m12: recalls after the accusation, and gone once past the gallery stair.
// PX-M8: Malhotra comes back only on the right name. Every accusation needs the bench log
// already read, so the right name is the one piece of evidence still to bring.
// R2-m14: hatch stays while an officer is out. MS2 wiring: recalls no longer wait for the hatch ask (a player who skips it still gets them).
+ {officer_out == "malhotra" and sleeper_caught and not gallery_open and (signout_read or not clue_bench_log) and not (power_room_entered and cut_by_hand and not gallery_shutter_cut)} [Bring Malhotra back.] -> recall_malhotra
+ {officer_out == "quintero" and clue_bench_log and not gallery_open and signout_read and not (power_room_entered and cut_by_hand and not gallery_shutter_cut)} [Bring Quintero back.] -> recall_quintero
+ {officer_out == "arakawa" and clue_alibi and not gallery_open and signout_read and not (power_room_entered and cut_by_hand and not gallery_shutter_cut)} [Bring Arakawa back.] -> recall_arakawa
+ {officer_out == "vector" and clue_alibi and not gallery_open and signout_read and not (power_room_entered and cut_by_hand and not gallery_shutter_cut)} [Bring Vector back.] -> recall_vector
+ {officer_out == "phantom" and clue_alibi and not gallery_open and signout_read and not (power_room_entered and cut_by_hand and not gallery_shutter_cut)} [Bring Phantom back.] -> recall_phantom
+ {flag2_submitted and not flag3_submitted and not hax_hatch_asked} [The hatch?] -> hatch_topic
// Educational R1 (E-m6): concept steers for flags 1 and 4 (wording checked against the VM plan by the VM agent).
+ {outer_lock_open and not flag4_submitted and not hax_box_asked} [His box.] -> box_topic
// Puzzle chains P1: only once the cut has fallen to the player, so it never goes round Wendell's choice or Voltage's scene.
+ {power_room_entered and cut_by_hand and not gallery_shutter_cut and phone_voice_is_hax and (flag3_submitted or hax_hatch_asked or not flag2_submitted or officer_out == "")} [Talk me through the shutter.] -> shutter_topic
+ {clue_door_log and clue_bench_log and whodunit_live and not wren_at_core and accused == "" and not sleeper_closed} [I know who WREN is.] -> accuse
// Hub gate: sleeper topics one at a time, door log then sign-out then ten past (r52 order).
+ {clue_bench_log and whodunit_live and not signout_read and (not clue_door_log or door_log_given or hax_alibi_told)} [Who signed for the case?] -> signout
// Scenario design R3 ruling: the breakdown shows on m09 shortlist saves too (the shortlist sets clue_alibi at the aside).
+ {clue_door_log and door_log_given and whodunit_live and not hax_alibi_told and (not clue_bench_log or signout_read)} [Who was where at ten past?] -> alibi
+ {clue_door_log and whodunit_live and not hax_alibi_told and not door_log_given} [The door log.] -> door_log
+ {flag1_submitted and not flag2_submitted and not power_room_entered and not hax_power_asked} [The power room?] -> power_room_topic
+ {door_scene_done and not flag1_submitted and not hax_monitor_asked} [Their monitoring. Where do I start?] -> monitor_topic
+ {flag1_submitted and m06_assets_seized and not workshop_entered and not hax_fence_asked and (hax_power_asked or power_room_entered) and not (power_room_entered and cut_by_hand and not gallery_shutter_cut)} [The fence.] -> fence
+ {briefing_played and not flag1_submitted and not breach_open and not hax_why_asked} [Why does he want me?] -> why_me
+ {briefing_played and not flag1_submitted and not breach_open and not hax_hour_asked and (not door_scene_done or hax_why_asked)} [The hour.] -> the_hour
+ {briefing_played and not flag1_submitted and not breach_open and not hax_headstart_asked and (not door_scene_done or hax_hour_asked)} [The head start.] -> the_head_start
+ {briefing_played and not flag1_submitted and not hax_how_asked and hax_why_asked and hax_hour_asked and hax_headstart_asked} [How are you?] -> how_are_you
+ [Where are we?] -> where_are_we
+ {hax_guide_ready()} [Field guide.] -> field_guide
+ [That's all.]
    {not hax_open_said:
        ~ hax_open_said = true
        Line stays open.
    }
    #exit_conversation
    -> DONE

// OT §5's ladder, first that holds. After a reload it names where to walk back to.
=== where_are_we ===
{
- ending != "" and ending != "joined":
    It's done. Come up when you're ready.
// Scenario design R3 m1: the core stage names the room, for a player who reloaded at the post.
- database_outcome != "":
    The core. It's him now.
- console_choice != "":
    The core. The database, then him.
- exchange_3 != "":
    The core. Your call on his console.
- flag4_submitted:
    The core. Hear him out.
- outer_lock_open:
    // Dialogue R4 m3: true after a reload at the post; names the find.
    // Scenario design R5 n2: the word "key" stays Tesseract's. Teaching R2-n3: flag 4's find is an access code (a single token), not a login account, so HaX and the envelope both say "access code".
    The core. His box first. The access code's beside his terminal.
// R2-m2: while the console still has a share to stop, it comes before the stair.
- gallery_open and hax_console_pending():
    The share controls on the release console are your call. They kill their head start. The stair's the way on.
- gallery_open:
    Up the stair. The lock's at the end.
    {not hax_stair_told:
        ~ hax_stair_told = true
        The gallery jams my signal, so for one room you're on your own.
    }
// Stair rung (m10-stair): flags 2 and 3 and the cut are in, but after an m02 refusal Ghost holds the Gallery Stair lock until their second call is done; without this rung the hatch rung below goes stale.
- flag3_submitted and gallery_shutter_cut and not gallery_open and m02_ghost_deal_refused and not ghost_second_done:
    Ghost holds the Gallery Stair lock. Hear them out.
// Dialogue R3 n8: the pull waiting, whatever else is done.
- cut_step == 2 and not gallery_shutter_cut:
    Third from the left in the power room. Go and pull it.
- flag2_submitted and flag3_submitted and not gallery_shutter_cut:
    The shutter's still live. Power room.
- flag2_submitted:
    // Dialogue R4 m3: names the find.
    Get under the release service. The hatch in the sealed section. The duty sheet from the east racks has the login.
- server_hall_entered:
    // Handoff B7: flag 2's find, by its station. Teaching R2-n9: the staging copy sits on the monitoring host already held, behind its own sign-in; one box, separate stores.
    The console takes the staging copy. It sits on their monitoring host, behind its own sign-in. The card's tucked under the console's edge.
- gallery_shutter_cut:
    Server hall's through there.
// Dialogue R1 m15, puzzle chains P1: in the power room, the job is the shutter, and who does it.
// Puzzle chains R2 m2: captured Voltage's own talk-through counts as by hand.
- power_room_entered and not gallery_shutter_cut and not cut_by_hand and voltage_outcome != "by_hand":
    The shutter's on whoever runs that room. Talk to them first.
- power_room_entered and not gallery_shutter_cut and (cut_by_hand or voltage_outcome == "by_hand"):
    The shutter's ours now.
    {
    - cut_step == 2:
        Third from the left. Go and pull it.
    - voltage_outcome == "by_hand":
        He's talking you through it.
    - phone_voice_is_hax:
        Ask me and I'll talk you through it.
    - else:
        Go to the isolator. They'll ring.
    }
- workshop_entered:
    Get to the power room. Then the shutter.
- ghost_call_done:
    The stair down to the workshop's open.
- security_office_entered:
    The handset. Answer it.
- tripwire_tripped and not inner_door_open:
    The ladder at the guard post. Up and round.
- breach_open:
    Through the tunnel.
// Release play 24 Dec: pair_back is the pair home from the tunnel; until breach_open, Netherton's breach call is still to come.
- door_scene_done and flag1_submitted and pair_back:
    Quintero's back. Netherton calls it next.
- door_scene_done and flag1_submitted:
    Quintero's on her way back.
- door_scene_done:
    // Scenario design R4 m2, dialogue R4 m3: the rung names the find.
    // VM pass 2026-11-11: the tag carries no login (the foothold is unauthenticated); it names the host and the console port.
    Their monitoring. Gate terminal. The host's on the maintenance tag.
- flag1_submitted:
    Netherton won't call it till the table's settled.
- else:
    The table first, then the gate terminal.
}
-> support_hub

// One button for every guide; it gives the guide for the stage the player is
// on, once that stage's console has been used. Working ids (CONTRACT §7 item 5).
=== field_guide ===
{
- keypad_dusted and not fingerprint_guide_given:
    ~ fingerprint_guide_given = true
    #give_item:lab-workstation:m10_guide_fingerprint
    Sending you the guide to dusting, lifting and comparing fingerprints. Workstation.
- guide1_offered and not guide1_given and not flag1_submitted:
    ~ guide1_given = true
    #give_item:lab-workstation:m10_guide_flag1
    Sending you the guide for their monitoring host. It's in your inventory.
- guide2_offered and not guide2_given and not flag2_submitted:
    ~ guide2_given = true
    #give_item:lab-workstation:m10_guide_flag2
    Sending you the guide for the staging copy. Workstation.
- guide3_offered and not guide3_given and not flag3_submitted:
    ~ guide3_given = true
    #give_item:lab-workstation:m10_guide_flag3
    Sending you the guide for the release service's container. Workstation.
- guide4_offered and not guide4_given and not flag4_submitted:
    ~ guide4_given = true
    #give_item:lab-workstation:m10_guide_flag4
    Sending you the guide for his box. Workstation.
- else:
    Nothing new to send. You've got what I've got.
}
-> support_hub

// ---------------- the briefing's questions, and Act 1 ----------------

// SE §3.1, by m09_hax_confession_answer; the neutral form on a cold start or
// an m09 save with no answer.
=== how_are_you ===
~ hax_how_asked = true
{
- m09_hax_confession_answer == "should_have_told":
    I said everything from now on. So: I haven't slept, and I'd rather it was anyone else in that chair.
- m09_hax_confession_answer == "same_in_your_place":
    Better for having told you. Ask me again at six.
- m09_hax_confession_answer == "afterwards":
    In Helena you told me to save it for afterwards. Ask me at six.
- else:
    I'm going to watch someone I used to admire be arrested. I'll manage.
}
-> support_hub

// The briefing's three questions (arc §3 beat 8; OT §5). They retire at flag 1.
=== why_me ===
~ hax_why_asked = true
He wants one of ours to join him. He's watched every job you've done since your first day, and he thinks you'll say yes.
+ [He's wrong.]
    Then tell him no, to his face. He'll want to hear it.
    -> support_hub
+ [Why would he think that?]
    Because he's read everything you've ever signed. Most of it twice.
    -> support_hub

=== outer_lock_way ===
Dust the keypad faceplate for prints: worn keys give you the digits, not the order.
{m03_victoria_fate == "recruited" and (victoria_gallery == "" or victoria_gallery == "refused"):
    Or take Fonoti's card, or ask Sterling in the gallery to open it.
- else:
    Or take Fonoti's code card.
}
-> support_hub

=== the_hour ===
~ hax_hour_asked = true
Six o'clock UTC, city by city. Hospitals first, in his own order.
-> support_hub

=== the_head_start ===
~ hax_headstart_asked = true
How it goes out is on their system somewhere below. Find it before four and we can do something about it.
-> support_hub

=== fence ===
~ hax_fence_asked = true
Two posts are empty. Our freeze on his bank left him short of pay.
-> support_hub

=== power_room_topic ===
~ hax_power_asked = true
// Dialogue R1 m16: not the flag-1 text's words again.
Your lights and the gallery's blast shutter both run off that room.
The shutter has to be dead before you reach him.
-> support_hub

// ---------------- the whodunit ----------------

// Clue 1 (arc §8.2). HaX volunteers the same read as a bark on the log's first
// read; this topic is for a player who missed it.
=== door_log ===
{ door_log_given:
    That's the read I texted you. Ask me what you like.
- else:
    Ten past two, the core's service door opened to one of our badges.
    The log says Malhotra's badge. Malhotra was on with me at ten past.
}
~ door_log_given = true
+ [Is there a camera on that door?]
    That camera's a box on a bracket. Never wired.
    -> support_hub
+ [So somebody has a copy.]
    // Educational R1 E-M4: what a door log proves.
    That's how I read it. A door log proves a card was there. Not who held it.
    -> support_hub

// Clue 2 (PX-M7): HaX asks, the player names. A wrong name gets the one fact
// that places that person, and only once the player has named them. clue_alibi
// (and so the task) is written on the right answer, never on entry. The
// arakawa_ko form holds whether he went down before his call or after it.
// Same name order as accuse_who, so the order gives nothing away.
=== alibi ===
Ten past two. Who was somewhere nobody could see them?
-> alibi_pick

=== alibi_pick ===
* [Malhotra.]
    No. He was talking to me at ten past. Someone had a copy of his badge.
    // Scenario design R3 n2, Dialogue R4 n7: Nightshade's hint, where it belongs.
    {ns_borrow_hint:
        Nightshade said they always borrow a badge. That's the one they borrowed.
    }
    -> alibi_pick
* [Arakawa.]
    {
    - arakawa_ko:
        No. He was at the gate with you at ten past, upright or not.
    - else:
        No. You had him at the gate, on the phone to his daughter.
    }
    -> alibi_pick
+ [Kowalczyk.] -> alibi_right
+ [Quintero.] -> alibi_right
* {vector_on_team} [Vector.]
    No. Netherton had Vector at the table.
    -> alibi_pick
* {phantom_on_team} [Phantom.]
    No. Netherton had Phantom at the table.
    -> alibi_pick
+ [Let me think about it.]
    Think fast. It's a short night.
    -> support_hub

=== alibi_right ===
~ clue_alibi = true
~ hax_alibi_told = true
Yes. Kowalczyk and Quintero were in the tunnel, out of sight. Both forks come out by the service door.
-> support_hub

// Clue 3's second half, read off the sheet on the table (S4-14).
=== signout ===
~ signout_read = true
Opened one fifty-two. Kowalczyk and Arakawa.
-> support_hub

// The line accusation (MC §5; CONTRACT §1.4). Same outcomes as face to face.
// The cost of a wrong name is said before "[Yes. Them.]", for every name
// alike, so the confirmation gives nothing away.
=== accuse ===
Go on. Who?
-> accuse_who

// Order carries no hint (SCRIPT_EDIT_R1 B-01): Malhotra, the name on the
// log, first; Kowalczyk neither first nor last.
=== accuse_who ===
# keep_open
+ {officer_out != "malhotra"} [Malhotra.]
    ~ hax_suspect = "malhotra"
    -> accuse_confirm
+ {officer_out != "arakawa" and not arakawa_ko} [Arakawa.]
    ~ hax_suspect = "arakawa"
    -> accuse_confirm
+ [Kowalczyk.]
    ~ hax_suspect = "kowalczyk"
    -> accuse_confirm
+ {officer_out != "quintero" and not quintero_ko} [Quintero.]
    ~ hax_suspect = "quintero"
    -> accuse_confirm
+ {vector_on_team and officer_out != "vector" and not vector_ko} [Vector.]
    ~ hax_suspect = "vector"
    -> accuse_confirm
+ {phantom_on_team and officer_out != "phantom" and not phantom_ko} [Phantom.]
    ~ hax_suspect = "phantom"
    -> accuse_confirm
+ [Not yet.]
    Then keep looking.
    -> support_hub

=== accuse_confirm ===
// PX slice 1c A: while an officer is out, every name goes through. The warning
// is said once, before the per-name cost, so the confirmation still gives nothing away.
// R2-m11: on a second name, the real cost (accuse_two) for every name alike. hax_last_warned is kept declared, unused.
{
- officer_out != "":
    One more name. If you're wrong, I stop working WREN tonight.
- hax_suspect == "kowalczyk":
    Kowalczyk breaches for us. If you're wrong, we lose our doors till you can clear her.
- hax_suspect == "quintero":
    Quintero leads on the ground. If you're wrong, nobody's at your back at the end.
- hax_suspect == "arakawa":
    Arakawa holds the county for us. If you're wrong, the sheriff starts asking questions.
- hax_suspect == "malhotra":
    Malhotra runs my relay. If you're wrong, I lose it till you name the right one.
- hax_suspect == "vector":
    Vector's at the table with Netherton. If you're wrong, Netherton's a pair of hands short.
- else:
    Phantom's at the table with Netherton. If you're wrong, Netherton's a pair of hands short.
}
+ [Yes. Them.]
    {hax_suspect == "kowalczyk": -> accuse_right}
    {officer_out != "": -> accuse_two}
    -> accuse_wrong
+ [Not yet.]
    Fine. It keeps.
    -> support_hub

// Second wrong name: HaX will not pull anyone else off the line. The sleeper
// side objective closes without completing (mapping skipTask on sleeper_closed).
=== accuse_two ===
~ sleeper_closed = true
That's two. I'm not pulling anyone else off the line tonight. WREN stays unnamed.
-> support_hub

// Right. Written on the pick. wren_held when someone can hold her before the
// core: Quintero sent by the service side, or Kowalczyk already down in the van.
=== accuse_right ===
~ accused = "kowalczyk"
~ sleeper_caught = true
Kowalczyk. I'll put it to Netherton.
{
- kowalczyk_ko:
    ~ wren_held = true
    Director Magnus Netherton: She is already in the van. She stays there, and now she stays cuffed.
- hax_quintero_free():
    ~ wren_held = true
    Director Magnus Netherton: Agent Quintero. The service side. Detain Agent Kowalczyk, quietly.
    Marisol Quintero 'Anchor': Copy. Going.
- else:
    Director Magnus Netherton: I have nobody to send. Quintero is off the raid.
    Then she's heading for the core. You'll meet her there.
}
-> support_hub

// Wrong. Written on the pick. The officer's line on the net is also a hint
// (SE §3.4); Netherton's cost line where MC §5 has one.
=== accuse_wrong ===
~ officer_out = hax_suspect
~ wrong_accusation = true
I'll put it to Netherton.
{
- hax_suspect == "malhotra":
    Director Magnus Netherton: Officer Malhotra. Headset off, and sit in the van, please.
    Officer Dev Malhotra: Fourteen years. Check the log again.
    That's my relay gone. When the gallery opens, you'll lose me halfway through.
- hax_suspect == "quintero":
    Director Magnus Netherton: Agent Quintero, come back up to the post. Now, please.
    Marisol Quintero 'Anchor': I took the drain. I didn't pack the case. Read the sign-out.
- hax_suspect == "arakawa":
    Director Magnus Netherton: Officer Arakawa, back to the post. The county will have to manage without you.
    Officer Kenji Arakawa: You were standing right next to me. Think.
- hax_suspect == "vector":
    Director Magnus Netherton: Vector, step away from the table, please.
    {m08_accused_vector:
        Agent 0x23 'Vector': You've done this to me once. Check it properly, then say sorry properly.
    - else:
        Agent 0x23 'Vector': Check it properly. Then say sorry properly.
    }
    Director Magnus Netherton: Then I am a pair of hands short. Carry on.
- else:
    Director Magnus Netherton: Phantom, step away from the table, please.
    Agent 0x88 'Phantom': Two names signed for that case. Neither is mine.
    Director Magnus Netherton: Then I am a pair of hands short. Carry on.
}
// Scenario design R3 m2, R4 m4: where the recall comes from (Quintero's is the bench log).
// PX R4 m25: accusing needs the bench log, so Quintero's old "go and read it" branch could never fire; it is gone.
// The alibi topic waits on the sign-out topic, so HaX points at the sign-out first.
{
// PX-M8: Malhotra clears only on the right name.
- hax_suspect == "malhotra":
    He's back when you've named the right one.
// R5 t9: the pointer names a topic the hub shows. The sign-out topic waits on the door log when the log was read while the phone was jammed.
- not signout_read and (not clue_door_log or door_log_given or hax_alibi_told):
    Ask me who signed for the case. That's how we clear them.
- not signout_read:
    Tell me what the door log showed. That's how we clear them.
- hax_suspect != "quintero" and clue_door_log and not clue_alibi:
    Ask me who was where at ten past. That's how we clear them.
}
-> support_hub

// Recalls (MC §5, S6-12): Netherton over HaX's channel, the officer's answer.
=== recall_malhotra ===
~ officer_out = ""
~ malhotra_recalled = true
Director Magnus Netherton: Officer Malhotra, you are cleared. Headset on, please.
Officer Dev Malhotra: Back on. Relay's up.
-> support_hub

=== recall_quintero ===
~ officer_out = ""
Director Magnus Netherton: Agent Quintero, you are cleared. Go back down.
// The player can name Quintero again after a recall.
{quintero_recalled:
    Marisol Quintero 'Anchor': That's twice. Find the right name.
- else:
    Marisol Quintero 'Anchor': Good. Don't do that to me twice.
}
~ quintero_recalled = true
-> support_hub

=== recall_arakawa ===
~ officer_out = ""
~ arakawa_recalled = true
Director Magnus Netherton: Officer Arakawa, you are cleared. Back to it.
Officer Kenji Arakawa: You heard me on the phone to my daughter. And you still thought it was me?
-> support_hub

=== recall_vector ===
~ officer_out = ""
~ vector_recalled = true
Director Magnus Netherton: Vector, you are cleared. Back to the table.
Agent 0x23 'Vector': I'll take the apology when you're out of there.
-> support_hub

=== recall_phantom ===
~ officer_out = ""
~ phantom_recalled = true
Director Magnus Netherton: Phantom, you are cleared. Back to the table.
Agent 0x88 'Phantom': Noted. It's going on the list.
-> support_hub

// ---------------- Act 2 and the core ----------------

// SE §3.1 "[What's still live?]": both shares by state, and what can still
// stop each. head_start_killed tells a spent console from an unused one.
=== whats_live ===
~ hax_live_asked = true
{
- release_fired:
    Seattle's out. Nothing else has gone.
- release_armed and not release_stopped:
    He's armed Seattle. Stop it at his console, or it goes.
- share_zero_day == "traced":
    {
    - share_resale == "live":
        We're following Zero Day's. It goes at four, and we watch who catches it.
        The resale goes with it. The console's done its one thing.
    - else:
        We're following Zero Day's. Nothing else goes.
    }
- share_zero_day == "stopped":
    {
    - share_resale == "live" and head_start_killed != "":
        Zero Day's is dead. The resale's still live, and the console's done its one thing.
    - share_resale == "live":
        Zero Day's is dead. The resale's still live. That one's the console or nothing.
    - share_resale == "stopped":
        Both stopped. Nothing goes at four.
    - else:
        Zero Day's is dead, and nobody else is buying. Nothing goes at four.
    }
- else:
    {
    - head_start_killed == "":
        Zero Day's is live. Either the release console stops it, or whoever's waiting in the gallery can.
    - else:
        Zero Day's is live. The console's spent, so only whoever's waiting in the gallery can stop it.
    }
    {share_resale == "live" and head_start_killed == "":
        The resale's live as well. Only the console stops that one.
    }
}
{m03_victoria_fate == "recruited":
    Sterling goes with whoever's winning.
}
-> support_hub

// Her four return lines, word for word (CONTRACT §1.6 "The release, said twice").
=== what_went_out ===
~ what_went_out_given = true
{
- head_start_out == "both":
    Confirmed. Both shares went at four.
- head_start_out == "zero_day":
    Confirmed. Zero Day's share went.
- head_start_out == "ghost":
    Confirmed. The resale went.
- else:
    Confirmed. Nothing went out at four.
}
{share_zero_day == "traced":
    We followed it out. Netherton has the trace.
}
-> support_hub

// C10's pointer, with the count by m07 branch (arc §6.3 item 4).
=== backdoor_topic ===
~ hax_backdoor_asked = true
{
- m07_team_redirected:
    Fourteen million systems on his backdoor channel, still open.
- else:
    Forty-seven million systems on his backdoor channel, still open.
}
If anyone stops his release, the backdoor sends its queue out. Close it at the console first. One action, and it costs you nothing.
-> support_hub

// FA §6.2, in story terms only.
=== hatch_topic ===
~ hax_hatch_asked = true
Sealed section, east end of the hall. A Cold War maintenance hatch, painted over, and somebody's opened it since.
// VM gating F12/F13, handoff B6: the release host holds the kill config (a story artefact); the disarm itself is on
// his console in the core. The steer names its find (the operator's duty sheet). No technique. Puzzle chains R4 n3.
The release service runs in a container on the host under it.
// Dialogue R4 m4: the in-world reason for flag 3.
Get out of the container onto that host. That opens the way up to him.
// Puzzle chains R3 m2 (VM handoff B6), dialogue R5 n1: "in the core", which lies below the gallery's slit windows; "disarm" as on the lamp and the 06:00 screen.
The host holds the release's kill config: how six o'clock is armed, and what stops it. The disarm's on his console, in the core.
// VM pass 2026-11-11: the duty sheet's login opens the shift home, whose handover log names the release service's port.
One of his operators dropped a duty sheet by the east racks.
The login's on it, and the log it points to says where the service listens.
-> support_hub

=== monitor_topic ===
~ hax_monitor_asked = true
Their monitoring watches the cameras and the doors. It's still software, and software has holes.
Get a foothold on it and their own eyes work for us.
// Scenario design R4 n1: the season's lesson, said once.
People leave notes on their kit. Look for them.
// VM gating F12: the steer names its find.
// Puzzle chains R3 m1: the tag hangs off their gate terminal, not our field console.
// VM settled 2026-10-23: the foothold is the platform's own hole; the tag only names the host and the monitoring account, not a login.
// VM pass 2026-11-11: the tag also gives the console's port (8338, pinned in the SecGen XML).
There's a maintenance tag on their gate terminal's lead. It names the host, the port their console listens on, and the account it runs as.
-> support_hub

=== box_topic ===
~ hax_box_asked = true
// Dialogue R2 n4: same concept as the VM agent's checked lines, no new technical detail; leaves "He always builds his own way out first" to the core.
// VM gating F12: the steer names its find.
// Puzzle chains R3 M1: the key is in the core, left out by him.
// Dialogue R4 §5: the envelope first, and one "left".
// Scenario design R5 n2: an envelope, not a key. Teaching R2-n3: its find is an access code (a single token), not a login account.
// Dialogue R5 n2/n4, puzzle chains R4 n4: beside the terminal, on the desk; one "his box".
He's left an envelope beside his terminal, stamped CORE. His access code's in it. He wants you on his box.
His own box is sealed off too, an older kind than the release service used. You've already broken out of one tonight.
He'll have kept himself a way out. Find it.
-> support_hub

// After flag 4 (MC §6.1): the feed, and the vault line with the purge.
=== console_fact ===
~ hax_console_asked = true
I'm on his box. I can try to kill the release feed from here.
-> support_hub

=== vault_line ===
~ hax_vault_asked = true
The line into our vault is open from there. We left it open.
-> support_hub

// The last net for the by-hand cut (OT §4.9). Exits after the cut, as the call does.
=== shutter_topic ===
-> cut_call

// ---------------- the release console (C9, C10; text, not voiced) ----------------

// Opened by the release console controls' mapping (CONTRACT §3.3), text.
// Re-opens on each click and shows only what is still open.
=== console ===
{ending != "": -> console_shut}
{
- head_start_killed == "":
    {share_zero_day == "stopped":
        {vos_secret_used:
            Vos cancelled Zero Day's. Nothing to follow.
        - else:
            Sterling cancelled Zero Day's. Nothing to follow.
        }
    }
    {
    - share_zero_day == "live" and (ghost_sale == "bait" or ghost_sale == "selling") and share_resale == "live":
        Two shares are live and the console only handles one. Kill either, or trace Zero Day's.
    - share_zero_day == "live":
        {console > 1:Still that share. Kill it or trace it?|One share. Kill it or trace it.}
    - (ghost_sale == "bait" or ghost_sale == "selling") and share_resale == "live":
        Ghost's resale is live. I can kill it, and the console only does that once.
    - backdoor_channel_live and not backdoor_closed:
        No share left to touch. His backdoor's still open.
    - else:
        No share left to touch.
    }
- backdoor_channel_live and not backdoor_closed:
    The share's done. His backdoor's still open.
- else:
    That console's done all it can for us.
}
-> console_menu

// Walkthrough R1b-m1: after his ending the console is closed (nothing on Join).
=== console_shut ===
{ending != "joined":
    That console's done all it can for us.
}
+ [Leave it.]
    #exit_conversation
    -> DONE

=== console_menu ===
+ {head_start_killed == "" and share_zero_day == "live"} [Kill Zero Day's.]
    ~ head_start_killed = "zero_day"
    Done. Zero Day's share is dead. Nobody follows it now.
    -> stair_told ->
    -> console_menu
+ {head_start_killed == "" and (ghost_sale == "bait" or ghost_sale == "selling") and share_resale == "live"} [Kill the resale.]
    ~ head_start_killed = "ghost"
    Done. Five buyers just paid for nothing.
    -> stair_told ->
    -> console_menu
+ {head_start_killed == "" and share_zero_day == "live"} [Let it run. Trace who gets it. (Zero Day's buyers get it.)]
    ~ head_start_killed = "trace"
    Following it. It goes at four, and we watch who catches it.
    -> stair_told ->
    -> console_menu
+ {backdoor_channel_live and not backdoor_closed} [Close the backdoor.] -> console_backdoor
+ [{head_start_killed == "": Leave it for now.|Good. Moving on.}]
    {head_start_killed == "":
        It'll be here. Their head start won't wait for it.
    // PX 23 Dec: with the shutter still up, "Fine." left the player without a next step (same rungs as where_are_we).
    - else:
        {
        - cut_step == 2 and not gallery_shutter_cut:
            Now the shutter. Third from the left in the power room.
        - flag2_submitted and flag3_submitted and not gallery_shutter_cut:
            Now the shutter. It's still live. Power room.
        - else:
            Fine.
        }
    }
    -> stair_told ->
    #exit_conversation
    -> DONE

=== stair_told ===
{gallery_open and not hax_stair_told and not outer_lock_open:
    ~ hax_stair_told = true
    Stair, walkway, lock at the far end.
    The gallery jams my signal, so for one room you're on your own.
}
->->

// C10: one action, free. U12: closes on the first pick, no confirmation.
=== console_backdoor ===
~ backdoor_closed = true
Closed. Stopping his release won't send anything out now.
-> console_menu

// ---------------- voiced calls ----------------

// OT §4.1, SE §3.1. Netherton on the net; Nightshade's second word on the
// tether. No narrator.
=== breach_call ===
~ breach_call_done = true
~ breach_go_said = true
#unlock_door:blast_tunnel
Director Magnus Netherton: Breach. Go.
{
- nightshade_tethered:
    Agent 0x47 'Nightshade': Manual.
    He's on the crank. Their reader never saw you.
- override_held:
    It's read your badge. Your key kept it off their board. He knows. They don't.
- else:
    I've let their desk log your badge. They're expecting you.
}
-> hax_close_way

=== inner_door_call ===
// R5 m7: Tesseract's tunnel text has shown (tess_text_sent, set by the tesseract_phone mapping).
{tess_text_sent:
    He's got your number. Don't answer him.
}
Inner door's on their monitoring. I've got it.
-> hax_close_got

// OT §4.3: named as Nightshade's doing, with the way round in the same breath.
=== tripwire_call ===
{
- door_branch() == "shown" or door_branch() == "unshown":
    That's Nightshade's entry.
- else:
    That door's wired.
}
It's locked from their side, and they know we're coming.
There's a ladder at the guard post. Up and round.
-> hax_close_way

=== ladder_call ===
Up the shaft. The door lever's on the corridor wall. Throw it and come back down.
Door's yours.
-> hax_close_way

=== stair_call ===
Stair's open. Workshop floor's below you.
-> hax_close_way

// OT §4.4, arc §6.3 item 8 and §6.5. Named gallery_open_call: the contract's
// "gallery_open" is also a global, and ink rejects the clash. Rung, not forced (x and End call are
// available), lines only, so a re-open replays it. The warnings she owes, then the sweep line and the next
// door, unless Malhotra's relay is gone: then static after the warnings.
=== gallery_open_call ===
// lint: call-knot
{head_start_killed == "" and head_start_out == "":
    Fifteen minutes to four. Sooner, if that lock opens first.
    {share_zero_day == "live" or share_zero_day == "traced" or share_resale == "live":
        The share controls on the release console are the sure way to stop it.
    }
}
{m03_victoria_fate == "recruited":
    Sterling goes with whoever's winning. Show her the order, and she'll know we read Zero Day's mail.
}
{officer_out == "malhotra":
    Netherton sweeps the... I'm losing y...
    -> hax_close_und
}
{m03_victoria_fate == "arrested" and not victoria_line_done:
    Sterling's still on the line. She has something on Vos.
}
At six, Netherton's sweep picks up anyone in the gallery you haven't dealt with.
// PX R4 m2: no closing "console first" here; "That console's the sure way to stop it." has said it, and the tracker holds the task ahead of the stair.
{not hax_console_pending():
    ~ hax_stair_told = true
    Stair, walkway, lock at the far end. The gallery jams my signal, so for one room you're on your own.
}
-> hax_close_und

// The by-hand cut (CONTRACT §1.6), HaX's voice. Her own guarded resume knot:
// it routes on cut_step, so a re-ring, the hub topic or a reload lands on the
// first unanswered step. No resume on the mapping (§4.3).
=== cut_call ===
{gallery_shutter_cut:
    Shutter's already dead. Nothing left to do in there.
    -> hax_close_right
}
{
- cut_step >= 2:
    -> cut_step_2
- cut_step == 1:
    -> cut_step_1
- else:
    -> cut_step_0
}

=== cut_step_0 ===
// Alignment R10-m2: a reopened step re-runs this knot, so a shutter cut meanwhile ends the call.
{gallery_shutter_cut:
    -> cut_call
}
// R5 m3: the key and the breaker are the player's own clicks on the isolator (erb mappings on object_interacted); this call is one line.
~ cut_step = 1
{
- voltage_outcome == "ko":
    Then it's us. The isolator's on the wall by the old board. Key first, then the breaker.
- else:
    Then we cut it ourselves. The isolator's on the wall by the old board. Key first, then the breaker.
}
-> hax_close_way

=== cut_step_1 ===
// Alignment R10-m2: a reopened step re-runs this knot, so a shutter cut meanwhile ends the call.
{gallery_shutter_cut:
    -> cut_call
}
// Teaching R2-n4: local control before isolation. R5 m3: the turn is a click on the isolator, not a choice here.
Turn the key a quarter right at the isolator. That takes the row off their board, so nobody upstairs can put it back.
-> hax_close_way

=== cut_step_2 ===
// Alignment R10-m2: a reopened step re-runs this knot, so a shutter cut meanwhile ends the call.
{gallery_shutter_cut:
    -> cut_call
}
// R5 m3: the pull and the camera toggle are clicks on the isolator (erb), so this ends on the instruction. Nothing here sets gallery_camera_blinded now.
Top row. The third breaker from the left feeds the shutter. Go and pull it.
-> hax_close_got

// Stage 9 final check (m09 CONTRACT §15 pattern): the phone closes ~3 ms after
// the last line before #exit_conversation, so a call whose last line carries
// information ends on a short unvoiced player reply. Flags are set before it.

=== hax_close_way ===
+ [On my way.]
    #exit_conversation
    -> DONE

=== hax_close_got ===
+ [Got it.]
    #exit_conversation
    -> DONE

=== hax_close_und ===
+ [Understood.]
    #exit_conversation
    -> DONE

=== hax_close_right ===
+ [Right.]
    #exit_conversation
    -> DONE
