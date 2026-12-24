// ================================================
// Mission 9: Digital Archaeology - Agent HaX, phone (group A, CONTRACT §2.1)
// Host: agent_0x99 (phone, currentKnot "start"). HaX speaks unprefixed.
// Voiced start knots (F20): deck_resume, identity_scene, identity_resume,
// tesseract_call. Each ends #exit_conversation then -> DONE and never
// enters start, support_hub, afterwards or any knot the hub uses. No
// Narrator lines anywhere in this file; no printed variables in voiced lines.
// Unvoiced: start, dock, flag1_read, ledger_read, afterwards, hour_read,
// hour_read_resume, support_hub and everything only the hub reaches.
// ================================================

INCLUDE m09_carryover_vars.ink

// ---- m09 globals this file reads or sets (CONTRACT §5.1, §5.3) ----
// Exports
VAR recruiter_offer = ""
VAR deck_pulled = ""
VAR sleeper_named = false
VAR sleeper_shortlist = false
VAR recruiter_secret = ""
VAR hax_confession_answer = ""
VAR albion_notified = false
VAR nightshade_shown_file = false
VAR cage_bin = ""
VAR legacy_files_saved = false
// Story locals and machinery
VAR raid_team_answer = ""
VAR tran_outcome = "left"
VAR reading_told_hax = false
VAR schedule_read = false
VAR hr_choice_offered = false
VAR hr_schedule_taken = false
VAR hr_defences_taken = false
VAR flag1_submitted = false
VAR flag2_submitted = false
VAR flag3_submitted = false
VAR flag4_submitted = false
VAR stacks_entered = false
VAR stacks_card_cloned = false
VAR office_entered = false
VAR hatch_talked = false
VAR cage_opened = false
VAR nightshade_file_held = false
VAR notebook_read = false
VAR legacy_clock_run = false
VAR reading_found = false
VAR reading_finished = false   // scenario design R1 n4: the Reading topic waits for the last page
VAR deed_found = false   // scenario design R1 m3: the lease file's onPickup
VAR flag1_to_hub = false   // playtest round 2 m-1 (ink-local)
VAR catalogue_login_found = false   // VM gating F12: the login slip's onRead
VAR tomb_beta_login_found = false   // VM gating F12: the enrolment binder's onRead
VAR hl_box_opened = false   // scenario design R2 n3: the H&L lid's unlock (HaX latch)
VAR in_cage = false   // Synced scenario global (scenario design R5 m1)
VAR tape_card_held = false   // scenario design R1 n2: the tape room card taken from the safe
VAR salvage_keypad_seen = false
VAR tape_room_entered = false
VAR salvage_opened = false
VAR bin_chosen = false
VAR maintenance_code_used = false
VAR hand_matched = false
// Targeted recheck N1: the file came after flag 3; the scene waits for the hand.
VAR hand_before_name = false
VAR ledger_read_heard = false
VAR recruiter_call_started = false
VAR recruiter_said_yes = false
VAR recruiter_gone = false
VAR deck_choice_made = false
VAR afterwards_heard = false
VAR gary_called = false
VAR identity_scene_started = false
VAR identity_scene_done = false
VAR identity_name_said = false
VAR hour_read_started = false
VAR hour_read_done = false
VAR hour_read_choice_reached = false
VAR tesseract_call_started = false
VAR tesseract_call_done = false
VAR beta_wipe_started = false
VAR beta_uplink_cut = false
VAR beta_wiped = false
// Synced scenario globals (alignment R3): the call's close for the music cue,
// and whether the Albion memo has been read (set by HaX's mapping).
VAR tesseract_call_closed = false
VAR memo_read = false
VAR alpha_annotations_read = false
VAR start_debrief = false
VAR debrief_notice_before = false
VAR report_done = false
VAR status_early_row = 0   // blind m09 m2: the early status rows give a more specific line on a re-ask
VAR catalogue_guide_offered = false
// Synced scenario global (playtest R1 A-M3): set on the dock call's last line,
// so a reload before it rings the call again.
VAR dock_done = false
VAR catalogue_guide_hint_given = false
VAR ledger_guide_offered = false
VAR ledger_guide_hint_given = false
VAR tomb_beta_guide_offered = false
VAR tomb_root_guide_hint_given = false
VAR tomb_beta_guide_hint_given = false
VAR archive_code_guide_offered = false
VAR archive_code_guide_hint_given = false
VAR fingerprint_guide_hint_given = false
VAR stamp_print_lifted = false
VAR plan_cabinet_opened = false

// ---- Ink-local (CONTRACT §5.4; nothing outside this file reads them) ----
VAR dock_heard = false
// Phone calls M3: shadows for the read-outs. Each knot sets its own on its first
// line, because the #set_global tag lands only after the next choice list is built.
// flag1_read_heard is also a scenario global (the tag sets it; the flag 1 text's
// skipIfGlobal reads it), so the shadow and the global share the name on purpose.
VAR flag1_read_heard = false
VAR ledger_read_here = false
VAR flag1_read_done = false   // M3 R2 m1: the read-out has finished (ink-local)
VAR ledger_read_done = false   // M3 R2 m1: the read-out has finished (ink-local)
VAR afterwards_here = false
VAR hour_read_here = false
VAR catalogue_topic_given = false
VAR series_topic_given = false
VAR tran_topic_given = false
VAR tran_reels_told = false // Synced scenario global: HaX has said what the reels are; Tran reads it
VAR tran_asked_reels = false // Synced scenario global: set when Tran says what the reels are (m09_jesse_tran)
VAR tran_topic_heard = false   // Puzzle chains R3 m1: warning and opening line said once
VAR name_topic_given = false
VAR legacy_topic_given = false
VAR alpha_topic_given = false
VAR nightshade_file_decided = false
VAR reading_told_hax_asked = false
// Puzzle chains R1 P1: the keypad topic in three tiers (was a boolean,
// keypad_topic_asked).
VAR keypad_topic_asks = 0
VAR safe_topic_asks = 0   // friction item 1: the opt-in floor safe topic's layers
VAR confession_heard = false
// Shadows for topics that write a global by tag and return to the hub: a
// #set_global reaches this story only after ink has built the next choice
// list, so without these the answered topic shows once more.
VAR notice_sent_here = false
VAR notice_topic_opened = false
VAR notice_held_here = false
VAR notice_held = false
VAR tran_hostile = false
VAR nightshade_sent_here = false
VAR bring_in_said = false
VAR hand_answered_here = false
VAR hand_said_different_here = false

// ================================================
// START (home knot; unvoiced; prints nothing on the normal path)
// ================================================
=== start ===
// Guards in CONTRACT §2.1 order, one block (lint choice-fallthrough).
// Guard 1: a HaX scene is pending. Closing her thread fires the
// conversation_closed:agent_0x99 re-ring (S4 §6).
// Guard 2: the Recruiter's call is pending. Her ring comes back on the next
// room exit, not on this close.
// Phone calls M3: both are plain texts. Guard 1 never promises a ring: for a
// forced voiced scene the call opens at once when this thread closes, but for the
// hour read's silent re-ring it is a text and for the Recruiter's scene (guard 2)
// the ring waits for the next room exit.
{
// Friction batch 2: the identity scene can be left, so a thread opened by hand picks it up
// where it stopped (the call's own re-rings no longer fire on a close).
- identity_scene_started and not identity_scene_done:
    -> identity_resume
- hax_voiced_scene_pending():
    One moment. Something's come in.
    #exit_conversation
    -> DONE
- recruiter_call_started and not recruiter_gone and not deck_choice_made:
    Her call first. I'll be on it with you.
    + [Right.]
        #exit_conversation
    -> DONE
// Phone calls M3: the read-outs (flag1_read, ledger_read, afterwards, hour_read) are
// diverted to from the top of support_hub, which this block reaches and which a
// reopened thread re-runs.
// Stage 8 m-14: a first open after flag 1 (a late first open, or a seeded
// playtest segment) skips the Act 1 dock lines and goes to the hub.
- not dock_heard and not flag1_submitted:
    -> dock
- else:
    ~ dock_heard = true
    -> support_hub
}

// Tunnel: the m01 warning about Tran, three fixed strings (Beat 1.1).
// Used by hub topic 17 only (unvoiced); the dock call has the warning inline
// since stage 9 (playtest R1 A-m1).
=== tran_warning ===
{
- m01_completed and not m01_maya_ko:
    Maya's list has a Tran on it.
- m01_maya_ko:
    Maya Chen would have flagged him. We don't have Maya's names.
- else:
    Viral Dynamics' staff files have a Tran in them.
}
->->

// ================================================
// DOCK (Beat 1.1; unvoiced; mapping M1 or first open)
// ================================================
=== dock ===
~ dock_heard = true
That noise is a cross-cut shredder. It's been running since before you landed.
North door puts you in the stacks, on the guard's round. The front desk door's quieter, but it's locked.
Night guard. Twenty-four. Not ours, not theirs. Don't hurt him.
{raid_team_answer == "quintero":
    Quintero's going to hate that she was right if this goes badly. Let's not.
}
// Playtest R1 A-M4: both replies say where the way in is.
+ [The front desk. I'll pick it.]
    Good. The front desk is the door in this room's west wall, and nowhere near his torch.
+ [The north door. I'll time his round.]
    It's up on the north side, in the corner. His torch crosses the far end of the floor. Go when it's gone.
-
// Friction batch 2: the way in and the first job are said before any optional pick, so a
// quick tap chain (or an auto-advance that takes the first choice) can't leave without them.
// The done flag rides on the job line. Who is inside, and the Tran warning, are opt-in; the
// hub's tran_warning topic still carries the warning.
// Scenario design R3 m1: the first job, said aloud.
#set_global:dock_done:true
Once you're in, use the laptop in the reading room and get me into their catalogue. It's how we find out what Sorensen's burning.
-> dock_more

= dock_more
// Final playtest: the thread closed ~3 ms after the last line, so the call
// ends on a one-word reply (m01/m05 pattern) and the line can be read.
+ [Who else is inside?]
    Margaret Sorensen runs the place. County clerk for twenty years before this.
    // Playtest R1 A-m1 and confirm run: the Tran warning is one fixed sentence pair
    // per m01 branch, in the same line as the clerk and Tran.
    {
    - m01_completed and not m01_maya_ko:
        A clerk's on tonight, and an IT contractor, Jesse Tran. Maya's list has a Tran on it.
    - m01_maya_ko:
        A clerk's on tonight, and an IT contractor, Jesse Tran. Maya Chen would have flagged him. We don't have Maya's names.
    - else:
        A clerk's on tonight, and an IT contractor, Jesse Tran. Viral Dynamics' staff files have a Tran in them.
    }
    + + [On my way.]
        #exit_conversation
        -> DONE
+ [On my way.]
    #exit_conversation
    -> DONE

// ================================================
// FLAG 1 READ (Beat 1.4; unvoiced)
// ================================================
=== flag1_read ===
// Idempotent: a stale toast tap, or a thread opened before her text arrived, shows the hub.
// M3 R2 m1: a read-out that was started but not finished goes to its choices, a
// finished one to the hub. A reopen with changed globals keeps a thread resting on its
// closing choice; the hub guard below only wins when it newly fires (phone reopen R2 M1).
{flag1_read_done: -> support_hub}
{flag1_read_heard: -> ask}
~ flag1_read_heard = true
#set_global:flag1_read_heard:true
// The stacks door opens on its own mapping (S4 §4 row 1), which can retry,
// so nothing here says the door is open.
// Walkthrough R1 m-01: the salvage line is given on the first line, so a
// player who closes the call at its first choice still holds it.
#give_item:notes:catalogue_salvage_line
{not stacks_entered:
    The list is Sorensen's shred run: Series R, R-114 to R-161, bay ten, behind the cage mesh in the restricted stacks.
    She's in there with them. The boxes on the clerk's trolleys are the next ones for the shredder.
}
The catalogue keeps something else live. Their ledger.
-> ask

= ask
// NP1 m5: the two questions are stale once the player is in the stacks, so a thread
// reopened later (the re-run reads today's globals) offers only the way on.
+ {not stacks_entered} [Ledger or stacks first?]
    The ledger keeps. Her shredder doesn't. Stacks first.
+ {not stacks_entered} [She's shredding Series R?]
    Box by box. The first sixteen are already gone.
    The ledger keeps. Her shredder doesn't. Stacks first.
// Playtest round 2 m-1: a way out of the call's two questions, so a player who
// heads straight for the gate reaches the hub (Victoria's topic) at once.
+ {not stacks_entered} [Something else.]
    ~ flag1_to_hub = true
// NP1 review m8: once the stacks are entered the questions are gone, so the lone button reads as the way on.
+ {stacks_entered} [Go on.]
    ~ flag1_to_hub = true
-
{not stacks_card_cloned:
    Her card's on a reel at her hip. You've done this before.
}
I've picked out one line that doesn't fit: the salvage cage, in the archive's own code.
// Scenario design R3 m2: name Act 3's target where the line is handed over.
// VM e2e M3: the SecGen index file has no such entry; the line is the game's own, so HaX says she picked it out.
That line names what's in there as Tomb Beta. It's still drawing power, and nobody's scheduled it for anything.
~ flag1_read_done = true
// m1 R2: a scenario global so Nightshade's close-mapping ring keys on the card line
// having played, not on flag1_read_heard (set on this knot's first line). A player who
// closes at the first choice (before this) doesn't get him before the card line.
#set_global:flag1_read_done:true
{flag1_to_hub: -> support_hub}
// Final playtest: the thread closed ~3 ms after the last line, so the call
// ends on a one-word reply (m01/m05 pattern) and the line can be read.
+ [Got it.]
    #exit_conversation
    -> DONE

// ================================================
// LEDGER READ (Beat 2.3; unvoiced)
// ================================================
=== ledger_read ===
{ledger_read_done: -> support_hub}
{ledger_read_here or ledger_read_heard: -> ask}
// First line sets ledger_read_heard: the Recruiter's ring (a) and ring (c)
// key on it (CONTRACT §6.2; ring (b) removed at scenario design R4 m3). No pronoun for WREN.
~ ledger_read_here = true
#set_global:ledger_read_heard:true
The ledger's live. Twenty-three placements, forty-seven candidates.
And a legacy section, older than any list we've ever had off them.
One legacy entry, codename WREN. Updated on day ten, in Sorensen's hand. "Assigned TF Null, Montana operation."
Day ten. Before we'd read the order. Someone knew we'd come.
The entry's source is a search firm, Harwick and Lowe.
-> ask

= ask
+ [TF Null. That's the raid team.]
    WREN's on our team. One of the four you met at the briefing.
+ [Who is WREN?]
    The entry doesn't say who. It says where.
    WREN's on our team. One of the four you met at the briefing.
-
I've told the Director. He'll say nothing to them. Neither will you.
// m05, at most one line (CONTRACT §2.1); arrest, combat_nonlethal and
// never played get nothing.
{
- m05_final_choice == "public_exposure":
    The twenty-three are all marked "blown".
- m05_final_choice == "turn_double_agent":
    Torres' entry still reads "live". They never learned he turned.
- m05_final_choice == "combat_lethal":
    // MI2 leg-4 proof: name whose entry it is (after the WREN line it read as WREN's).
    Torres' entry is a closed file. No name on it any more.
}
{m07_found_tomb_gamma:
    You bagged the dossier. "Including the people." This is the people.
}
-
// Alignment R1 m9, moved after the file number (R2 n9): m08's mole hunt,
// echoed in this one, as the next thing on screen.
{
- m08_accused_vector or m08_accused_phantom:
    Last time you named one of ours on a hunch. Do this one on paper.
- m08_named_on_evidence:
    You found Nightshade on paper. Same again.
}
~ ledger_read_done = true
// Final playtest: the thread closed ~3 ms after the last line, so the call
// ends on a one-word reply (m01/m05 pattern) and the line can be read.
+ [Got it.]
    #exit_conversation
    -> DONE

// ================================================
// AFTERWARDS (Beat 2.7; unvoiced; hub topic 7 diverts here)
// ================================================
=== afterwards ===
{afterwards_here or afterwards_heard: -> support_hub}
~ afterwards_here = true
// One loss line, a fixed string per case (A-6): the bin that went, by
// cage_bin (the other bin is Nightshade's copy on m08_nightshade_tidied),
// with the tape that went, by deck_pulled.
{
- (cage_bin == "letters" or cage_bin == "nightshade_copy") and deck_pulled == "none":
    Derek's file is gone. So are the Recruiter's list and the Alpha tapes.
- (cage_bin == "letters" or cage_bin == "nightshade_copy") and deck_pulled == "her_file":
    Derek's file is gone. So are the Alpha tapes.
- cage_bin == "letters" or cage_bin == "nightshade_copy":
    Derek's file is gone. So is the Recruiter's list.
- m08_nightshade_tidied and deck_pulled == "none":
    Nightshade's copy is gone. So are the Recruiter's list and the Alpha tapes.
- m08_nightshade_tidied and deck_pulled == "her_file":
    Nightshade's copy is gone. So are the Alpha tapes.
- m08_nightshade_tidied:
    Nightshade's copy is gone. So is the Recruiter's list.
- deck_pulled == "none":
    The Social Fabric letters are gone. So are the Recruiter's list and the Alpha tapes.
- deck_pulled == "her_file":
    The Social Fabric letters are gone. So are the Alpha tapes.
- else:
    The Social Fabric letters are gone. So is the Recruiter's list.
}
{cage_bin == "letters":
    Our US liaison reached Teresa Villanueva in Butte before they did. She's safe.
}
{recruiter_secret == "told":
    Back in October I'd have kept that between us. Not tonight.
}
{not sleeper_named:
    Harwick and Lowe's box in the open stacks opens with this file number: HL2015-0477. Write that down.
}
The rest of the count waits until after the job.
// On the last line, so a player who closes early still gets hub topic 7.
#set_global:afterwards_heard:true
{not office_entered:
    Sorensen's office is through the west door of the restricted stacks.
}
// Friction batch 2: this ends in the hub, not a close, so the topics (the floor safe
// above all) show on the first reopen instead of the second. X closes the thread.
+ [Understood.]
    -> support_hub

// ================================================
// DECK RESUME (voiced, forced; Recruiter re-ring 3)
// ================================================
=== deck_resume ===
// Voiced. Guard first, no line. The yes-block and no-block are CONTRACT §3.1's
// fixed strings, character for character with B1 (unprefixed here), so one
// audio clip serves both. Never diverts to start, support_hub or afterwards.
{deck_choice_made:
    #exit_conversation
    -> DONE
}
I've paused the deck. It won't hold long.
{recruiter_said_yes:
    -> yes_block
- else:
    -> no_block
}

= yes_block
She's watching the deck. Pull her file and we get half her people. She warns the rest, and Kowalczyk runs.
+ [Leave it. Let it wipe.]
    #set_global:recruiter_offer:taken
    #set_global:deck_pulled:none
    -> office
+ [Pull her file anyway.]
    #set_global:recruiter_offer:double_crossed
    #set_global:deck_pulled:her_file
    First name on it is a handler in Baltimore.
    -> office

= no_block
I can pull one before it wipes. Which?
+ [Her file.]
    #set_global:recruiter_offer:named
    #set_global:deck_pulled:her_file
    First name on it is a handler in Baltimore.
    // Scenario design R4 m4: the H&L sheet already read (identical in the Recruiter's tape_choice).
    {sleeper_shortlist:
        Her file doesn't change it. WREN's still one of two.
    - else:
        WREN's one of the four. Harwick and Lowe's boxes could make it two.
    }
    -> office
+ [The Alpha tapes.]
    #set_global:recruiter_offer:refused
    #set_global:deck_pulled:alpha_tapes
    -> office

= office
#set_global:deck_choice_made:true
#complete_task:answer_the_offer
The Recruiter started the wipe from Sorensen's office. I'm opening that door for you.
Sorensen's card for the tape room will be in there.
// Final playtest: the thread closed ~3 ms after the last line, so the call
// ends on a one-word reply (m01/m05 pattern) and the line can be read.
+ [On my way.]
    #exit_conversation
    -> DONE

// ================================================
// IDENTITY SCENE (voiced, forced; Beats 3.3-3.4)
// ================================================
=== identity_scene ===
-> opening

// Beat 3.3 steps 1-2. Netherton is on the line from the aircraft's forward
// cabin; his three lines are fixed and he says nothing else.
= opening
// VM hint, flag 3: checked against the VM plan. The credential's first
// line is story terms only (CONTRACT §11 item 2): a SAFETYNET staff credential,
// issued before he left, never revoked. The name is said by Netherton below, not
// anywhere the player reads for themselves. Voiced lines kept verbatim (no new audio).
// Script edit R1 A-01: the hand line opens the scene when it is still open,
// so it never interrupts the credential; the start tags go on the first line.
#set_global:identity_scene_started:true
#unlock_task:hear_the_name
{not hand_matched:
    Did you hold his file to my notebook? What did you see?
    -> identity_hand
}
Tomb Beta's owner. It's one of ours. A SAFETYNET staff credential.
Issued before he left us. Never revoked. The name on it is...
#set_global:identity_name_said:true
Director Magnus Netherton: I said we would not name him until we could prove it. We can. Dr Adrian Tesseract.
Director Magnus Netherton: He was our chief strategist until seven years ago. He trained half my field officers.
{recruiter_offer == "double_crossed":
    Director Magnus Netherton: Kowalczyk's on this plane. The Recruiter's call will reach her before I can. I can't hold her at thirty thousand feet.
}
Director Magnus Netherton: HaX. Tell the agent what you know.
-> confession

= identity_hand
+ [Same hand.]
    ~ hand_answered_here = true
    #complete_task:match_the_hand
    #set_global:hand_matched:true
    Those are my notes. That's his pen.
    -> opening_named
+ [Different hands.]
    ~ hand_said_different_here = true
    // R2 m-1: a wrong pick ends the call; "message me" points at the thread, and opening the thread runs identity_resume, which
    // asks again. Elimination stays possible but costs a hang-up and a second look.
    Check the sevens again, then message me.
    #exit_conversation
    -> DONE
+ [I can't tell.]
    Then go and look. Sevens and the g. Message me when you're sure.
    #exit_conversation
    -> DONE

= opening_named
Tomb Beta's owner. It's one of ours. A SAFETYNET staff credential.
Issued before he left us. Never revoked. The name on it is...
#set_global:identity_name_said:true
Director Magnus Netherton: I said we would not name him until we could prove it. We can. Dr Adrian Tesseract.
Director Magnus Netherton: He was our chief strategist until seven years ago. He trained half my field officers.
{recruiter_offer == "double_crossed":
    Director Magnus Netherton: Kowalczyk's on this plane. The Recruiter's call will reach her before I can. I can't hold her at thirty thousand feet.
}
Director Magnus Netherton: HaX. Tell the agent what you know.
-> confession

// Beat 3.3 step 3. At most one recognition line, then one of four openings
// by m06_architect_identity_found x m07_teacher_discussed, then the wall.
// Script edit R1 A-a: three lines a form from nine shared strings.
= confession
{
- m07_architect_echo_heard:
    You heard him say it in Portland. My line. His line.
- m03_directive_decoded:
    You've read him before. Sterling's drive.
}
{
- m06_architect_identity_found and m07_teacher_discussed:
    I gave you his name after HashChain and called it Satoshi's guess. It was mine as well.
    I told you on the phone he taught me. I put his name in a drawer.
    He was mine, and I wanted to be wrong.
- m06_architect_identity_found:
    I gave you his name after HashChain and called it Satoshi's guess. I've been hoping ever since that it was only his.
    // Dialogue R1 n6, R2 m1; PX R6 m5: the margins line only when no hand check has been answered
    // (hand_answered_here is set in the same batch, so it is current here).
    He taught me.
    {not (hand_matched or hand_answered_here):
        The margins in that notebook are his.
    }
    He was mine, and I wanted to be wrong.
- m07_teacher_discussed:
    I told you somebody taught me that line. I didn't say who.
    When I told you to keep it out of your notes, I was keeping him out of mine.
    He was mine, and I wanted to be wrong.
- else:
    There was a file on a crypto fund, with his name in it at eighty-seven per cent. I put it in a drawer.
    He taught me.
    {not (hand_matched or hand_answered_here):
        The margins in that notebook are his.
    }
    He was mine, and I wanted to be wrong.
}
// Fixed (CONTRACT §2.1), split at a sentence break for the 25-word phone cap.
The last two cards on our wall. I had his name the night they died.
I don't know if saying it would have saved them. I didn't say it.
~ confession_heard = true
-> answer

// Beat 3.3 step 4. Choices only, so identity_resume can land here. Each
// answer writes the full set of tags wherever it is answered (CONTRACT §7.3).
= answer
+ {not m06_architect_identity_found} [You should have told me.]
    -> said_should
+ {m06_architect_identity_found} [You should have taken it to Netherton.]
    -> said_should
+ {not m06_architect_identity_found} [I'd have done the same in your place.]
    -> said_same
+ {m06_architect_identity_found} [I'd have sat on it too.]
    -> said_same
// R2 A-R2-08: only quoted once the player has heard it. The other two
// answers always show, so the knot can't starve.
// MI2: m08 counts only when its line was actually heard (m08 exports nightshade_line_heard, PX #170).
+ {afterwards_heard or m07_architect_echo_heard or (m08_completed and m08_nightshade_line_heard)} [You said we count it after.]
    -> said_afterwards

// Script edit R1 A-b: the Reading forms are one line said before the
// normal reply.
= said_should
#set_global:hax_confession_answer:should_have_told
#set_global:identity_scene_done:true
#complete_task:hear_the_name
// Script edit R2 follow-up: the first half of the other answers' Reading
// form, one clip shared. R3 A-R3-01: her own turn after it, so "Yes. I
// should have." reads as not telling.
{reading_told_hax:
    He wrote that I'd cover for you.
    I covered for him.
}
Yes. I should have.
You get all of it from now on.
-> back_to_work

= said_same
#set_global:hax_confession_answer:same_in_your_place
#set_global:identity_scene_done:true
#complete_task:hear_the_name
{reading_told_hax:
    He wrote that I'd cover for you.
    Tonight you covered for me.
}
Don't be kind about it. But thank you. #delivery: a beat's pause before the thanks
-> back_to_work

= said_afterwards
#set_global:hax_confession_answer:afterwards
#set_global:identity_scene_done:true
#complete_task:hear_the_name
{reading_told_hax:
    He wrote that I'd cover for you.
    Tonight you covered for me.
}
...That's mine. You don't get to use it on me. Thank you. #delivery: a beat's pause before the thanks
-> back_to_work

// Beat 3.3 step 5 (milestone M-05).
= back_to_work
// Alignment R3 r3-3: a player who read the folder first isn't sent back to it.
{memo_read:
    Seven years, and nobody turned it off. You've read his memo and the draft.
- else:
    There's more on his box. A memo, and a vendor notice he never sent.
}
// Friction batch 2: the notice detail is opt-in. The hub's "His notice." topic carries it
// either way, and the call can end here.
+ [Tell me about the notice.]
    -> albion
+ [Understood.]
    #exit_conversation
    -> DONE

// Beat 3.4. The hub's notice topic has its own lines and never comes here.
// Script edit R1 A-03/A-04/A-e/A-f: one controller line per form, no
// choice, the inquiry as its own sentence. R2 audio cut 1: the watch and the
// send are one line.
= albion
// PX R6 M1a: send_the_notice opens when the race ends (scenario mappings on
// beta_uplink_cut and beta_wiped), and from the hub's "His notice." row.
{
- m04_disclosure_choice == "full":
    That's Albion's hole. We marked it "retain" nine years ago. The vendor never heard a word from us.
// Stage 8 SC 6: m04's partial branch has an inquest only when crew were lost.
- m04_disclosure_choice == "partial" and m04_crew_lost:
    You told Albion's inquiry half of it. We told the vendor less.
- m04_disclosure_choice == "partial":
    You told the public half of it. We told the vendor less.
- m04_disclosure_choice == "quiet":
    You kept Albion quiet. So did we, about this, for nine years.
- else:
    This is the hole Critical Mass came through at Albion. We'd known about it for nine years.
}
{m04_disclosure_choice == "full":
    They audited every battery site. The controller's still in water works and substations. Four hundred sites.
- else:
    Albion fixed its own plant. That controller also runs water works and substations. Four hundred sites, still open.
}
We've been watching through that hole ever since. Send his notice, the vendor starts a fix, and we lose the view.
{m04_disclosure_choice == "full" or m04_crew_lost:
    And Albion's inquiry gets to ask when we knew.
}
Officially it's Netherton's call. If you send it, don't clear it with me first.
{deck_pulled == "alpha_tapes":
    // Puzzle chains R1 P3: the scene can play in the cage (file fetched late).
    His tapes are on the bench in the tape room. When you want them.
}
// Final playtest: the thread closed ~3 ms after the last line, so the call
// ends on a one-word reply (m01/m05 pattern) and the line can be read.
+ [Understood.]
    #exit_conversation
    -> DONE

// ================================================
// IDENTITY RESUME (voiced, forced re-ring)
// ================================================
=== identity_resume ===
// Guard first, no line. Then route by the scene's own globals (CONTRACT §7.3).
// Cut off before the name: the opening again (it holds the hand line too).
// Cut off after the name but before the wall line: the confession again, so
// the answer buttons never quote a confession the player hasn't heard.
{
- identity_scene_done:
    #exit_conversation
    -> DONE
- not identity_name_said:
    {not hand_matched:
        Did you hold his file to my notebook? What did you see?
        -> identity_scene.identity_hand
    }
    -> identity_scene.opening
- not confession_heard:
    Still here. Netherton too.
    -> identity_scene.confession
- else:
    Still here. Netherton too.
    -> identity_scene.answer
}

// ================================================
// HOUR READ (Beat 3.5; text, forced, not voiced)
// ================================================
=== hour_read ===
// Idempotent. The forced re-rings use hour_read_resume, which enters body directly.
{hour_read_here or hour_read_started: -> support_hub}
-> body

// Beat 3.5. Text, not voiced. UTC only.
= body
~ hour_read_here = true
#set_global:hour_read_started:true
#unlock_task:hear_the_mirror_job
That job on his box still copies to Tomb Gamma. It's the Publication.
He's giving it away. It's scheduled city by city from oh-six-hundred. He can also send it everywhere in one minute, by hand.
// OC8: one disclosure line; the definitions go to the lab sheet.
He'll call it disclosure. Disclosure is one flaw, told to the vendor first. This is every weapon we hold, handed out at once.
The cells get it first. Oh-four-hundred, UTC. Two hours ahead of everyone else.
// VM e2e M1: the box holds a list of his defences grouped by sector, with the flaws we logged and never reported. No addresses or doors.
And a list of his defences at Tomb Gamma is on here, sector by sector.
Every one built from an entry in the stolen database, and the flaws we logged and never reported.
Analysis guessed hundreds dead. They guessed low.
His own estimate, in his papers: one thousand one hundred to two thousand six hundred in the first month. He's signed it.
{m06_minder_walked:
    Kemal Aydin walked out on a smaller number than this.
}
-> realisation

// The realisation, stated once (W-05). On schedule_read the line that sets
// hour_read_choice_reached comes right before the choice, so
// hour_read_resume can land on the choice.
= realisation
{schedule_read:
    #set_global:hour_read_choice_reached:true
    I'm sending this up to Netherton. Anything to add before I do?
    -> realisation_choice
- else:
    #set_global:hour_read_done:true
    #complete_task:hear_the_mirror_job
    Nobody's wiping this box. Not Sorensen, not Tesseract.
    -> read_close
}

= realisation_choice
~ hr_choice_offered = true
// Puzzle chains R1 P3: the schedule ticks the cage; it's his cage it skips.
// Blind leg 2 f3: whichever is taken, the other stays on offer until it is taken too.
+ [Sorensen's schedule ticks every cage but his.]
    ~ hr_schedule_taken = true
    #set_global:hour_read_done:true
    #complete_task:hear_the_mirror_job
    He shredded everyone but himself.
    -> read_close
+ [Read me the defences.]
    ~ hr_defences_taken = true
    #set_global:hour_read_done:true
    #complete_task:hear_the_mirror_job
    They're ours, turned round. We wrote the manuals. He read them more carefully than we did.
    -> read_close

// Final playtest: the thread closed ~3 ms after the last line, so the call
// ends on a one-word reply (m01/m05 pattern) and the line can be read.
= read_close
+ {hr_choice_offered and not hr_schedule_taken} [Sorensen's schedule ticks every cage but his.]
    ~ hr_schedule_taken = true
    He shredded everyone but himself.
    -> read_close
+ {hr_choice_offered and not hr_defences_taken} [Read me the defences.]
    ~ hr_defences_taken = true
    They're ours, turned round. We wrote the manuals. He read them more carefully than we did.
    -> read_close
+ [Understood.]
    #exit_conversation
    -> DONE

// ================================================
// HOUR READ RESUME (text, forced re-ring)
// ================================================
=== hour_read_resume ===
{
- hour_read_done:
    #exit_conversation
    -> DONE
- hour_read_choice_reached:
    -> hour_read.realisation_choice
- else:
    -> hour_read.body
}

// ================================================
// TESSERACT CALL (Beat 3.6; voiced, forced, restarts from the top)
// ================================================
=== tesseract_call ===
// Voiced. He rings HaX and she puts him through, so the player hears him (S4 plan,
// rows S4-2 to S4-4b). His lines carry the tesseract_line: id prefix (a hidden
// registered speaker, like director_netherton); the rest is HaX.
// The phone-chat applies every tag of a batch of lines before any line is spoken, so
// the race clock does not start on a Tesseract line: it starts on the [Understood.] tap
// below, after HaX has named the place. tesseract_call_done stays on his last line.
#set_global:tesseract_call_started:true
That's my other line. Withheld. I'm putting him through. Don't say a word.
tesseract_line: Ninety-nine. Seven years, and you still answer on the second ring.
Nobody's called me that since the course. It's HaX. #delivery: a beat's pause after the first sentence, then firmer
tesseract_line: Your agent is in my building tonight. I know their name, and the doors here will open for it.
tesseract_line: I saw to that.
{recruiter_offer == "taken" or recruiter_offer == "double_crossed":
    tesseract_line: Your agent bought a name from the Recruiter tonight. It's in her ledger, and I've read it.
}
tesseract_line: I'm taking my box back, Ninety-nine.
tesseract_line: When the count reaches nought, Tomb Beta is mine again. The full list of my defences goes with it, sector by sector.
tesseract_line: You'll see the count. Try to be quick. #set_global:tesseract_call_done:true
He's wiping it over the archive's uplink, not from the box. Root can't stop that, so pull the uplink.
It's in the server closet, east of the open stacks. Go.
// Final playtest: the thread closed ~3 ms after the last line, so the call
// ends on a one-word reply (m01/m05 pattern) and the line can be read.
// Alignment R3 r3-1: the music's spy-action cue keys on this, once.
// S4-4b: the tap is the starting gun for the wipe race (timer beta_wipe). A call that
// ends early (a knock-out) never sets it: no race, and the call goes through tesseract_understood, no softlock.
+ [Understood.]
    #set_global:tesseract_call_closed:true
    #set_global:beta_wipe_started:true
    #exit_conversation
    -> DONE

// M13: the call was heard through, but Understood was not tapped.
=== tesseract_understood ===
{tesseract_call_closed or beta_wipe_started:
    #exit_conversation
    -> DONE
}
He's wiping it. The uplink is in the server closet, east of the open stacks.
+ [Understood.]
    #set_global:tesseract_call_closed:true
    #set_global:beta_wipe_started:true
    #exit_conversation
    -> DONE

// ================================================
// SUPPORT HUB (unvoiced; newest topics first; S4 §7.1)
// ================================================
// hax_voiced_scene_pending: a forced HaX scene is pending (start guard 1).
// hax_scene_pending: that, or the Recruiter's call is pending (guard 2) too. A read-out waits for them.
=== function hax_voiced_scene_pending() ===
~ return (recruiter_gone and not deck_choice_made) or (identity_scene_started and not identity_scene_done) or (hour_read_started and not hour_read_done) or (tesseract_call_started and not tesseract_call_done)

=== function hax_scene_pending() ===
~ return hax_voiced_scene_pending() or (recruiter_call_started and not recruiter_gone and not deck_choice_made)

=== support_hub ===
// Phone calls M3: progress never depends on tapping a toast. A thread opened by
// hand, or reopened with a changed global, plays whichever read-out is still
// pending, under the same conditions as its mapping. The voiced scenes' guard comes
// first: while one is pending the hub shows its choices as before.
{
// px B5: each read-out guard also checks its _done flag. flag1_read and ledger_read
// divert straight back here when _done is set, so _done without _heard (a seed, or
// a sync that lands out of order) would loop forever and freeze the page.
- tesseract_call_done and not tesseract_call_closed and not beta_wipe_started:
    -> tesseract_understood
- not hax_scene_pending() and flag1_submitted and not flag1_read_heard and not flag1_read_done:
    -> flag1_read
- not hax_scene_pending() and flag2_submitted and not ledger_read_heard and not ledger_read_here and not ledger_read_done:
    -> ledger_read
- not hax_scene_pending() and deck_choice_made and not afterwards_heard and not afterwards_here:
    -> afterwards
- not hax_scene_pending() and flag4_submitted and identity_scene_done and not hour_read_started and not hour_read_here:
    -> hour_read
}
// Phone resting knot: choices only. Topics use + with not-guards, never *.
// 1. Bring me in. Scenario design R1 M1: a confirm step first (the user's rule:
// warn before the debrief and let the player finish up). Up to two open threads.
// S4-11: hidden while the wipe count runs (started, and neither cut nor wiped yet).
+ {tesseract_call_done and not report_done and not (beta_wipe_started and not beta_uplink_cut and not beta_wiped)} [Bring me in.]
    // R2 M16: the confirm plays first (open threads, "Not yet"); its own button carries #ending_check.
    -> bring_in_confirm
// 2. The notice, from any room (stage 4 P8). Stage 8 M-01: one hub row;
// the send and the hold are its answers (notice_ask).
+ {identity_scene_done and not albion_notified and not notice_sent_here} [His notice.]
    // Educational R1 E-m3: incident disclosure (m04) and vulnerability disclosure, kept apart.
    // Dialogue R2 n5: the cue line last, above the buttons.
    // Scenario design R4 m1: "inquiry" only on the routes that had one (as the albion stitch).
    #unlock_task:send_the_notice
    {
    - notice_topic_opened:
        Say the word and it goes.
    - else:
        His notice to the vendor of the Albion controller. Four hundred water works and substations run it, and every one is open to the hole.
        Send it and the vendor starts a fix, and we stop seeing what Critical Mass does through that hole.
        Hold it and they stay open while we keep watching.
        Say the word and it goes.
    }
    ~ notice_topic_opened = true
    -> notice_ask
// 3. The name (SE §4.4), once.
+ {identity_scene_done and not name_topic_given} [About the name.]
    ~ name_topic_given = true
    He told us to call him Adrian on the course. None of us ever managed it.
    // Educational R1 E-M4 (wording checked against the VM plan by the VM agent).
    When someone leaves, we take back their kit and shut their accounts the same day. Not his.
    That's all I can give you tonight.
    -> support_hub
// 3b. The Alpha decode. Script edit R1 A-05: gated on a read of the annotation
// sheets (alpha_annotations_read, a new stage 9 onRead latch on
// alpha_annotations), not on the clip, so the button never claims a decode
// the player didn't do.
+ {alpha_annotations_read and not alpha_topic_given} [His annotation sheets, with the tapes.]
    ~ alpha_topic_given = true
    That's the cipher he taught us on the course. He never stopped using it.
    -> support_hub
// 4. VM help, flags 3-4: one story-level steer before flag 3, one between 3 and 4.
+ {salvage_opened and not flag4_submitted} [I'm on his box. Where do I look?]
    {flag3_submitted:
        // VM hint, flag 4: checked against the VM plan. Name the target, imply no live link ("set to copy", as hour_read).
        Now all of it. Something on there is set to copy to Tomb Gamma. Take the whole box and we'll see what.
        // Teaching R2-n2: why full control, the mirror job sits where only the box's keeper (root) can read it, as flag 2's ledger did.
        The copy job runs as the box's keeper. To read it, you have to be the keeper.
    - else:
        // VM hint, flag 3: checked against the VM plan. Line kept vague: the owner reveal is the player's to make, not spoken here.
        First, whose box it is. Somebody set it up and never handed it back.
        // VM settled 2026-10-23: Tomb Beta is entered through its old enrolment site, not a login. The binder (BETA crate) points to it.
        Its enrolment site's still live on the web. The binder in the crate stencilled BETA says where.
    }
    -> support_hub
// 5. The salvage keypad. First ask quotes the coded line (S6 §2.3), each its
// own text; the last line is split at its sentence break for the 25-word cap.
+ {salvage_keypad_seen and not salvage_opened} [The keypad on the cage.]
    // Puzzle chains R1 P1 (F1): tier 1 points at the room, tier 2 gives the
    // rule (stage 6 C-02's wording), tier 3 gives the tool. Supersedes S6 §2.3
    // and S4 §7.1 row 5 for this topic.
    ~ keypad_topic_asks = keypad_topic_asks + 1
    {
    - keypad_topic_asks == 1:
        Catalogue line from flag one.
        SALVAGE CAGE ACCESS
        MSJMQAEGDZNVI
        Just the code, not the label. It's their own code. Archives key things to the shelves. Look at the wall by that keypad.
        {gary_called:
            Gary told you how.
        - else:
            If the cipher's new to you, ask me for the archive-code field guide.
        }
    - keypad_topic_asks == 2:
        // Educational R1 E-M2: the season's first keyed cipher, against m02's encodings.
        // Teaching R2-m4: keyed, and still breakable without the key.
        It's Vigenère. A cipher this time: it needs a key, where an encoding doesn't. It can be broken without one, but not tonight.
        The key is the salvage bay's word, on the chart by the keypad.
    - else:
        ROT13 moved every letter thirteen places. This moves each letter by the next letter of the key.
        Vigenère Decode, on your workstation. Key: the salvage bay's word. Capitals in, capitals out.
    }
    -> support_hub
// 5b. The floor safe (friction item 1), opt-in layers. Form only: never a digit,
// and the deduction (which date, which paperwork) stays with the player.
+ {deck_choice_made and not tape_card_held and not tape_room_entered} [The floor safe.]
    ~ safe_topic_asks = safe_topic_asks + 1
    {
    - safe_topic_asks == 1:
        Six digits on the keypad. Everything in her office is dated.
    - safe_topic_asks == 2:
        Look for paperwork where one date turns up again and again. People use the dates they live by.
    - else:
        Month first, as printed on the page, and no slashes. The rest is yours.
    }
    -> support_hub
// 6. The tape room's card.
+ {deck_choice_made and not tape_room_entered} [The tape room.]
    // Dialogue R4 m1: the card already taken.
    {tape_card_held:
        Sorensen's card is in your hand. The tape room's north of the restricted stacks.
    - else:
        Sorensen's card for the tape room will be in the safe.
        It's a floor safe, in her office.
    }
    -> support_hub
// 7. Afterwards, for a player who closed the call early. It also shows while
// hax_scene_pending() holds back the hub's own divert to afterwards.
+ {deck_choice_made and not afterwards_heard} [Afterwards.]
    -> afterwards
// 8. The Reading (MC §4.6).
+ {reading_found and reading_finished and not reading_told_hax_asked} [The Reading.]
    Do you want to tell me what it says?
    -> reading_ask
// 9. WREN and the cross-reference nudge. Stage 8 M-01: retires on the deck
// choice; topic 1 and the debrief carry the unread boxes after that.
+ {ledger_read_heard and not sleeper_named and not sleeper_shortlist and not deck_choice_made} [WREN.]
    Harwick and Lowe's boxes are in the open stacks. The lid takes a file number.
    // Brief 09 (m9c m): the number comes in afterwards, once the Recruiter's call is done.
    I don't have the number yet. I'll text it to you after the Recruiter's call.
    {
    - not cage_opened:
        Get through the gate meanwhile.
    - in_cage:
        Step out into the stacks meanwhile. She'll ring you there.
    - else:
        Stay out in the stacks meanwhile. She'll ring soon.
    }
    {m05_torres_turned:
        Torres is still on their books. He may know how that firm filed its people.
    }
    -> support_hub
// 9b. Brief 09 (m9c m): the box's number, once afterwards has given it (a no-sale call).
// The thread keeps it; the notes don't, so HaX points back up the thread.
+ {(afterwards_heard or afterwards_here) and recruiter_offer != "taken" and recruiter_offer != "double_crossed" and not sleeper_named and not sleeper_shortlist and not hl_box_opened and not start_debrief} [What was the number for Harwick and Lowe's box?]
    It's further up this thread, in my texts after the Recruiter's call.
    -> support_hub
// 10. Nightshade's file (triple-agent branch). Either answer sets
// nightshade_file_decided; after Hold, the send stays until the debrief.
+ {m08_nightshade_triple_agent and nightshade_file_held and not nightshade_file_decided} [Nightshade's file.]
    He doesn't know this exists. Send it, and he stops being theirs. He stops being much use to us after, too.
    Keep it, and he stays useful. He never finds out what his teacher wrote about him.
    -> nightshade_ask
+ {nightshade_file_decided and not nightshade_shown_file and not nightshade_sent_here and not start_debrief} [Send Nightshade his file.]
    -> nightshade_send
// 11. The hand on his file, the honest three-way answer (stage 4 P17).
+ {nightshade_file_held and not hand_matched and not hand_answered_here} [The hand on Nightshade's file.]
    {not notebook_read:
        Read the notebook scan in my case file first, on the desk in the reading room. Then look again.
        -> support_hub
    - else:
        Well? Same hand or not?
        -> hand_ask
    }
// 12. VM help, flag 2.
+ {flag1_submitted and not flag2_submitted} [The ledger. Where is it?]
    // VM hint, flag 2: checked against the VM plan. Same machine as flag 1, going further in; stay off flag 1's "part that isn't public".
    Same box you're already on. The live ledger sits where only the machine's keeper can reach. Get that far and it's yours.
    -> support_hub
// 13. The legacy box (MC §4.3), once. Stage 8 M-01: also gone once his
// file is held, since passing her for the cabinet runs the clock.
+ {cage_opened and not legacy_clock_run and not legacy_files_saved and not legacy_topic_given and not nightshade_file_held} [The box behind her.]
    ~ legacy_topic_given = true
    That's the Initiative's legacy files. Their placements outside SAFETYNET, in her own hand.
    It goes in the shredder the moment you go to the cabinet or step out of the cage. If you want it, it's through her.
    -> support_hub
// 14. Victoria's route (S4 §4 row 2b). No _given flag: if the unlock fails,
// the topic comes back.
+ {m03_victoria_fate == "recruited" and stacks_entered and not cage_opened} [Can Victoria's people get me through that gate?]
    #set_global:maintenance_code_used:true
    Victoria's people pulled the maintenance code out of the building's mail. Sorensen never changed it. I've used it. The gate's open.
    -> support_hub
// 15. The restricted series. Stage 8 M-01: an Act 1 topic, gone once the
// cage is open.
+ {flag1_submitted and not series_topic_given and not cage_opened} [The restricted series.]
    ~ series_topic_given = true
    R-114 to R-161, bay ten. All of it's behind the cage mesh in the restricted stacks.
    Sorensen's in there with it, at the shredder.
    The gate takes her card, the cabinet takes a print.
    -> support_hub
// 16. VM help, flag 1 (fixed).
// Playtest R1 A-m5: retires once asked; the status ladder carries it after.
+ {not flag1_submitted and not catalogue_topic_given} [The catalogue. What am I looking for?]
    ~ catalogue_topic_given = true
    The catalogue's the index. Find the part that isn't public.
    // VM gating F12 (handoff A5): name the account, point at the find.
    It runs on a staff service account. Somebody left its login on a slip at the drop desk.
    -> support_hub
// 17. Tran.
// Alignment R4 r4-2: not once Tran is talked off the wipe or down.
// Puzzle chains R4 m1: past the gate only once the bin is chosen (the default bin reads derek_file before any choice).
// R5 n1: or on the hatch route, where the handover is certain to give Derek's file.
+ {not tran_topic_given and (bin_chosen or hatch_talked or not cage_opened) and tran_outcome == "left"} [Tran.]
    // Puzzle chains R3 m1: retire only once the answer can't change (the bin is chosen,
    // or tidied). Before the hatch a second ask gives the bin's line after it.
    // Puzzle chains R5 n1: hatch talked and gate open means the handover gives Derek's file, so that is final too.
    {bin_chosen or m08_nightshade_tidied or (hatch_talked and cage_opened):
        ~ tran_topic_given = true
    }
    {not tran_topic_heard:
        -> tran_warning ->
        He's wiping tapes from the server closet off the open stacks.
        // Scenario design R4 m5: what the reels are (FINALE_ARC row 847).
        // MI1 (PX m09 Tran reels echo): if Tran has already said what they are, only add what he didn't.
        {tran_asked_reels:
            On them, people this archive placed, in their own voices, saying yes.
        - else:
            // MI1 (PX m09 reels echo, other order): synced, so Tran doesn't explain them again.
            ~ tran_reels_told = true
            #set_global:tran_reels_told:true
            Those reels are old recruiting interviews. People this archive placed, in their own voices, saying yes.
        }
    }
    ~ tran_topic_heard = true
    // Puzzle chains R1 P4: on tidied there is no paper lever (Nightshade burned it).
    // Puzzle chains R2 m1: otherwise the hatch bin decides it. The letters are his lever.
    {
    - m08_nightshade_tidied:
        Nothing on him tonight that I can use. It's a fight, or you leave him to it.
    - cage_bin == "derek_file":
        The letters went in her feed. It's a fight, or you leave him to it.
    - cage_bin == "letters":
        You've got the letters. He's the J.T. in them. Show him.
    - else:
        You'd need paper with his name on it to talk him off it. Otherwise it's a fight.
    }
    -> support_hub
// 18. Field guides, one button.
// PX R5 N10: each guide retires once its step is done, so the option goes when nothing is left to give.
+ {guides_left()} [I need a field guide.]
    -> guides_menu
// 19. Status, always.
+ [Where do I stand?]
    -> status
+ [That's all for now.]
    Line's open.
    #exit_conversation
    -> DONE

// Choices only (phone resting knots), so a re-navigation replays nothing.
=== notice_ask ===
+ [Send it.]
    ~ notice_sent_here = true
    #set_global:albion_notified:true
    #set_global:notice_settled:true
    Gone.
    Vendor's acknowledged. They're saying ninety days for a fix. Getting it onto four hundred sites will take a year.
    Analysis stops watching Critical Mass's channel. It's dark by morning.
    -> support_hub
+ [Hold it for now.]
    // Review R1 m5: answered, so the optional task closes; "His notice." still sends it later.
    #complete_task:send_the_notice
    #set_global:notice_held:true
    #set_global:notice_settled:true
    {notice_held_here:
        Still holding.
    - else:
        ~ notice_held_here = true
        // PX R6 U13: the cost is in the hub row now; this keeps the equities point, in two sentences.
        // Educational R1 E-m2: the equities call, named as a real practice.
        Held. Every service that finds a hole makes this call: keep it to use, or tell the vendor.
    }
    -> support_hub

=== reading_ask ===
+ [All of it.]
    ~ reading_told_hax_asked = true
    #set_global:reading_told_hax:true
    He put me in it. Of course he did.
    Thank you. I'd rather hear it from you than find it.
    -> support_hub
+ [It's about me. It can stay that way.]
    ~ reading_told_hax_asked = true
    Fair. I won't ask again.
    -> support_hub

=== nightshade_ask ===
+ [Send Nightshade his file.]
    ~ nightshade_file_decided = true
    -> nightshade_send
+ [Hold it.]
    ~ nightshade_file_decided = true
    Held. Say the word before the debrief if you change your mind.
    -> support_hub

=== nightshade_send ===
~ nightshade_sent_here = true
#set_global:nightshade_shown_file:true
Sent. He'll read it tonight.
-> support_hub

=== hand_ask ===
+ [Same hand.]
    ~ hand_answered_here = true
    #complete_task:match_the_hand
    #set_global:hand_matched:true
    Those are my notes. That's his pen.
    Hold that. I want it from two directions before anyone says a word.
    // N1: flag 3 already in, so the identity scene rings as this thread closes.
    {flag3_submitted:
        #exit_conversation
        -> DONE
    }
    -> support_hub
+ [Different hands.]
    ~ hand_said_different_here = true
    Look at the loop on the g. Then look again.
    -> support_hub
+ [I can't tell.]
    Start with the sevens.
    -> support_hub

// The status ladder, most advanced first; each row names the next step.
// Script edit R1 A-15: no recruiter_call_started row; start's guards exit
// before the hub while her call is pending. Stage 8: re-checked row by row
// (m-02); a flag already in is never named as the next step.
=== status ===
{
// S4-12: the wipe race rows sit above the old tesseract_call_done row, which stays as the fallback.
- beta_wipe_started and not beta_uplink_cut and not beta_wiped:
    He's wiping his box. Pull his uplink in the server closet, east of the open stacks.
- beta_uplink_cut:
    We kept his box. Tell me when you're ready to come in.
- beta_wiped:
    He took his box back. Tell me when you're ready to come in.
- tesseract_call_done:
    His box has given us all it's got. When you're ready, tell me to bring you in.
- hour_read_done:
    Stay by his box. I don't think he's finished with us.
// Stage 8 m-02 and the truthfulness pass: rows for flag 4 or flag 3 already
// in, so no row names a flag the player has submitted.
- identity_scene_done and flag4_submitted:
    Flag four's in. I'm reading what it gave us. I'll ring you.
- identity_scene_done:
    Flag four. Take the whole box, and we'll see what it still does.
- flag3_submitted and not nightshade_file_held:
    Flag three's in. Bring me Nightshade's file from the plan cabinet in the restricted cage, east of the restricted stacks. Then we say the name.
// N1: file taken after flag 3, hand not matched yet; the scene waits for it.
- hand_before_name:
    Flag three's in. Put his file beside the notebook scan in my case file, in the reading room. Then tell me what you see.
- flag3_submitted:
    Flag three's in. Stay on. I'm ringing you.
// VM settled 2026-10-23: find the enrolment site before anything else on his box (tomb_beta_login_found latches the binder read).
- salvage_opened and not tomb_beta_login_found:
    Flag three. His box runs an enrolment site on the web; the binder in the BETA crate points to it.
- salvage_opened and nightshade_file_held:
    Flag three. Find out whose box that is.
- salvage_opened:
    Flag three. Find out whose box that is. And bring Nightshade's file from the plan cabinet in the restricted cage.
- tape_room_entered:
    The keypad on the salvage cage. The line I picked out for you is in their cipher. The key's on the wall by it.
// Scenario design R1 n2: once the card is in hand, the safe row is stale.
- deck_choice_made and tape_card_held:
    Sorensen's card is in your hand. The tape room's north of the restricted stacks.
- deck_choice_made:
    Sorensen's office. Get the safe open. Sorensen's card opens the tape room, and Tomb Beta's server is past it.
- flag2_submitted and cage_opened:
    // Scenario design R5 m1: with ring (b) gone, a stacks-first player may not be in the cage.
    {in_cage:
        Leave the cage. The Recruiter will ring once you're out in the stacks.
    - else:
        Stay close. The Recruiter's about to ring. Answer her, and I'll open Sorensen's office.
    }
// Scenario design R1 m1 (R2 n4, R3 n1: above the hatch and flag-2 rows): Victoria's m03 payoff,
// until the code is asked for.
- stacks_entered and m03_victoria_fate == "recruited" and not maintenance_code_used and not cage_opened:
    Victoria's people can open that gate. Ask me.
// Dialogue R1 m5: a player who has already talked at the hatch.
- flag2_submitted and hatch_talked and not cage_opened:
    The gate beside her hatch takes her card. If you haven't cloned it, talk to her again and clone it while she's close.
- flag2_submitted:
    The hatch, then the gate. Her card's on that reel.
- cage_opened and nightshade_file_held:
    Flag two. The ledger's still on the catalogue server.
- cage_opened:
    The plan cabinet takes her print. It's on her stamp, on the hatch shelf. Then flag two, the ledger.
// Walkthrough R1 m-04: after the hatch, name the gate and the cabinet.
- hatch_talked and not cage_opened:
    Clone her card at the hatch if you haven't. The gate's beside her, and the cabinet inside takes her print.
- stacks_entered:
    The hatch. Talk to her across the counter, and take what you can off her.
- flag1_submitted:
    The restricted stacks, through the reading room. Series R is in there.
// Playtest R1 A-M2: the laptop's set up (its click offers the guide).
// Playtest round 2: the slip row retires once the slip is read.
- catalogue_guide_offered and not catalogue_login_found:
    The laptop's live. The catalogue's staff login is on the slip at the drop desk. Use it, then bring me what you find.
    {status_early_row == 1:
        // Blind m09 m2: second layer. Where to look, not what to conclude.
        The reading room has a drop desk. The slip's among the papers on it. Read it properly, host, user and all.
    }
    ~ status_early_row = 1
- catalogue_guide_offered:
    The laptop's live. You've got the catalogue's staff login. Use it, then bring me what you find.
    {status_early_row == 2:
        Sign in from the laptop's terminal. Once you're in, look through the catalogue for what isn't public.
    }
    ~ status_early_row = 2
- else:
    Get inside, go to the reading room, use the laptop on the desk, and get into the catalogue.
    {status_early_row == 3:
        The dock and the open stacks lead through to it. Start with the laptop on the desk, and I'll point you at the next thing.
    }
    ~ status_early_row = 3
}
-> support_hub

// ================================================
// BRING-IN CONFIRM (unvoiced; scenario design R1 M1)
// ================================================
=== bring_in_confirm ===
~ temp open_told = 0
{bring_in_said:
    Ready?
    -> bring_in_buttons
}
~ bring_in_said = true
That's Helena done. Once you're on the plane, the archive's closed to us.
// Scenario design R2 m1: the threads that close for good first, at most two.
// MI2 leg-3 proof: a hostile Tran is the live danger, so he comes first and is never cut by the cap.
{tran_hostile and tran_outcome == "left":
    ~ open_told = open_told + 1
    // PX R5: he never leaves the closet, so say where he is.
    Tran's still in the server closet. He'll swing at you on sight.
}
{m08_nightshade_triple_agent and nightshade_file_held and not nightshade_file_decided:
    ~ open_told = open_told + 1
    You haven't said what we do with Nightshade's file.
}
{open_told < 2 and not sleeper_named and not sleeper_shortlist:
    ~ open_told = open_told + 1
    {hl_box_opened:
        Harwick and Lowe's placing sheet is still in their box. You haven't read it.
    - else:
        Harwick and Lowe's boxes are still shut. WREN's name could be in them.
    }
}
{open_told < 2 and not deed_found:
    ~ open_told = open_told + 1
    Her deed and construction file's still in her office.
}
// The notice isn't lost here (the debrief asks), so it is a heads-up outside the cap.
// Playtest phase 5 m-1: notice_sent_here covers a send earlier in this same call.
{not albion_notified and not notice_sent_here and not notice_topic_opened:
    The notice is with us, unsent. Netherton will ask.
}
-> bring_in_buttons

= bring_in_buttons
+ [Bring me in. #ending_check]
    // Copied once, never again, so a replayed debrief reads a stable value.
    {not start_debrief:
        ~ debrief_notice_before = albion_notified
    }
    // The #ending_check on the choice warns before the one-shot debrief if
    // optional objectives are still open. "Keep going" returns before the choice
    // is taken (no bubble, no tags, the buttons stay), so the player can finish
    // up and pick this again later.
    // A tag, so it re-emits even when already true (a reload reopens the debrief).
    #set_global:start_debrief:true
    // Settled either way: the notice reminder still on its way must not land in the debrief.
    #set_global:notice_settled:true
    Bringing you in. Netherton's in the hangar.
    #exit_conversation
    -> DONE
+ [Not yet. I want to finish something.]
    Finish what's still open in the building, then bring me in.
    -> support_hub

// PX R5 N10: each guide retires once its step is done. One list for the hub row and the menu's guard.
=== function guides_left() ===
~ return (catalogue_guide_offered and not catalogue_guide_hint_given and not flag2_submitted) or (ledger_guide_offered and not ledger_guide_hint_given and not flag2_submitted) or (tomb_beta_guide_offered and not tomb_beta_guide_hint_given and not flag3_submitted) or (flag3_submitted and not flag4_submitted and not tomb_root_guide_hint_given) or (archive_code_guide_offered and not archive_code_guide_hint_given and not salvage_opened) or ((hatch_talked or cage_opened) and not fingerprint_guide_hint_given and not stamp_print_lifted and not plan_cabinet_opened)

// ================================================
// GUIDES MENU (choices only)
// ================================================
=== guides_menu ===
// The hint_given writes use ~ rather than #set_global: a tag reaches this
// story only after ink has built the next choice list, so the guide just
// given would show again. ~ on a synced VAR writes the global at once.
// Brief 09 (p9 m): once the last guide is given, back to the hub, so the thread never
// rests on a menu with only "Never mind." (HaX's texts name hub topics).
{not guides_left(): -> support_hub}
+ {catalogue_guide_offered and not catalogue_guide_hint_given and not flag2_submitted} [The catalogue server.]
    ~ catalogue_guide_hint_given = true
    It's in your inventory. Start with the index.
    #give_item:lab-workstation:m09_catalogue_field_guide
    -> guides_menu
+ {ledger_guide_offered and not ledger_guide_hint_given and not flag2_submitted} [The ledger.]
    ~ ledger_guide_hint_given = true
    It's in your inventory. Same server, further in.
    #give_item:lab-workstation:m09_ledger_field_guide
    -> guides_menu
+ {tomb_beta_guide_offered and not tomb_beta_guide_hint_given and not flag3_submitted} [Tomb Beta's server.]
    ~ tomb_beta_guide_hint_given = true
    // VM hint, flag 3: checked against the VM plan. Points at the guide only, no method, no commands.
    It's in your inventory. Read the part about old services nobody shut down.
    #give_item:lab-workstation:m09_tomb_beta_field_guide
    -> guides_menu
+ {flag3_submitted and not flag4_submitted and not tomb_root_guide_hint_given} [Tomb Beta, the last step.]
    ~ tomb_root_guide_hint_given = true
    It's in your inventory. It's for the last step, full control of Tomb Beta's server.
    #give_item:lab-workstation:m09_tomb_root_field_guide
    -> guides_menu
+ {archive_code_guide_offered and not archive_code_guide_hint_given and not salvage_opened} [The archive's code.]
    ~ archive_code_guide_hint_given = true
    It's in your inventory. One worked example, then it's yours.
    #give_item:lab-workstation:m09_archive_code_guide
    -> guides_menu
+ {(hatch_talked or cage_opened) and not fingerprint_guide_hint_given and not stamp_print_lifted and not plan_cabinet_opened} [Lifting a print.]
    ~ fingerprint_guide_hint_given = true
    It's in your inventory. Dusting, lifting and comparing.
    #give_item:lab-workstation:safetynet_field_guide_fingerprints
    -> guides_menu
+ [Never mind.]
    -> support_hub
