INCLUDE m10_carryover_vars.ink
// ===========================================
// m10 Full Disclosure: DR ADRIAN TESSERACT, the core.
// NPC id: tesseract (person, koImmune). displayName "Dr Adrian Tesseract".
// Contract: CONTRACT.md §1.3. Every entry goes start -> core_router, which
// routes on globals only (a person-chat restarts after a reload). Every menu
// writes its global on the pick, before any reply line.
// Second speakers in this file: Agent HaX, Director Magnus Netherton (group B's
// voices) and Halina Kowalczyk 'Lantern' (Kowalczyk). No phone call at the core.
// Knots exch_1..exch_3 are the contract's exchange_1..exchange_3: ink won't let
// a knot share a name with a global (group A report).
// ===========================================

// File-locals (tess_ prefix; never a scenario global's name)
VAR tess_quiet = false      // set before every exit, so a reopen of `parked` re-routes
VAR tess_menu = false       // set before every divert into a choices-only menu; a reopen finds it false and re-routes
VAR tess_recap_said = false // L3-3: the which-answers-landed recap is said once
VAR tess_bridge = false     // true only on the first pass through exch_bridge
VAR tess_count_said = false // I6: HaX says once that Seattle's count keeps running on an excursion
VAR tess_console_said = false // I19: the console argument is said once, a reopen gets "Well?"
VAR tess_early_passed = false // R5 m8: set on the two early-check picks; the engine lets them through only once the player has answered "Go on now"
VAR tess_trace_said = false // PX m10 core: the Zero Day trace line was passed in arrival, so arrival_late need not say it again

=== start ===
-> core_router

// Resting point after every #exit_conversation (m02/m03 quiet pattern). The
// first pass after an exit prints nothing; a re-talk that lands here re-routes.
=== parked ===
{ tess_quiet:
    ~ tess_quiet = false
- else:
    -> core_router
}
+ [(Turn back to him.)]
    -> core_router

// OT §4.6, first that holds. No text of its own.
=== core_router ===
{
- m09_recruiter_offer == "double_crossed" and not wren_at_core:
    -> double_cross_open
- release_fired and not tess_fired_said and ending == "":
    -> first_city_gone
- console_stop_pending and console_choice == "" and wren_fight_live and not wren_down and not wren_fight_lost:
    -> wren_fight_wait
- console_stop_pending and console_choice == "" and wren_entering and not wren_at_core and not wren_fight_live and not wren_fight_lost and not wren_down:
    -> wren_resume
- console_stop_pending and console_choice == "" and (wren_held or m09_recruiter_offer == "taken") and not wren_entering:
    -> held_grab
- console_stop_pending and console_choice == "":
    -> stop_lands
// PX m10 core: arrival closed with X, then flag 4 opened the chat. Never back to the finished terminal.
- not core_greeted and flag1_submitted and flag2_submitted and flag3_submitted and flag4_submitted:
    -> arrival_late
- not core_greeted:
    -> arrival
- not (flag1_submitted and flag2_submitted and flag3_submitted and flag4_submitted):
    -> finish_box
- not flag4_heard:
    -> flag4_lines
- not case_heard:
    -> case
- exchange_1 == "":
    -> exch_1
- exchange_2 == "":
    -> exch_2
- exchange_3 == "":
    -> exch_3
- console_choice == "":
    -> console
- database_outcome == "":
    -> database
- ending == "":
    -> his_end
- else:
    -> after_end
}

// MC §6.4, the double-cross. The player walks in on the end of his refusal.
// No Quintero: held, knocked out, sent back, or breached ahead on the tether
// and still on her way (MC §3.1).
=== double_cross_open ===
Narrator: Kowalczyk is standing by the service door, empty-handed. Tesseract hasn't left his chair.
Dr Adrian Tesseract: ...it proves nothing. It has to be one of theirs.
Halina Kowalczyk 'Lantern': Adrian.
agent_0x99: ...Quintero. Core. Now.
{
- quintero_ko or officer_out == "quintero" or (nightshade_tethered and m09_sleeper_named):
    -> double_cross_take
- else:
    ~ quintero_enters_core = true
    ~ wren_at_core = true
    ~ sleeper_caught = true
    Narrator: Quintero comes in from the lock and takes Kowalczyk by the arm. Kowalczyk doesn't fight her.
    -> double_cross_out
}

=== double_cross_take ===
Narrator: Nobody comes. Kowalczyk looks at you, and waits.
+ [Take her.]
    ~ wren_at_core = true
    ~ sleeper_caught = true
    Narrator: You take her by the arm. She doesn't fight you.
    -> double_cross_out

=== double_cross_out ===
Halina Kowalczyk 'Lantern': She told me you'd break it. The Recruiter. She was right about you.
{ m09_kowalczyk_reply == "warm":
    Halina Kowalczyk 'Lantern': You thanked me for the cracker. I nearly stayed for that.
}
Narrator: She goes out through the lock without looking back at him.
-> core_router

// OT §4.5, §4.6 step 2. His release line, then HaX back on the open line as
// the second speaker (she was jammed in the gallery).
=== arrival ===
{
- head_start_out == "both":
    Dr Adrian Tesseract: Two cells have it. Much good may it do them.
- head_start_out == "zero_day":
    Dr Adrian Tesseract: Zero Day has it. You didn't stop that one.
- head_start_out == "ghost":
    Dr Adrian Tesseract: Ghost's buyers have it. Not Zero Day's.
// PX-M4 (c): credit only what the player did. "Thorough" only when the console killed Zero Day's share.
- head_start_killed == "zero_day":
    Dr Adrian Tesseract: Nothing went out at four. You were thorough.
- victoria_gallery == "walked":
    Dr Adrian Tesseract: Victoria called off Zero Day's buy. Clever, letting her go.
- else:
    Dr Adrian Tesseract: Nothing went out at four.
}
// Row 11: outside the chain, so it plays on every route that set the flag (the setter is a mapping on agent_0x99).
{zd_counter_trace:
    // Set before the line it guards: a close on the line keeps it, so arrival_late doesn't say it again.
    ~ tess_trace_said = true
    Dr Adrian Tesseract: Zero Day traced you at that console. They know it was you.
}
Narrator: He turns a small key beside the cover. The readout above it changes to ARMED.
Dr Adrian Tesseract: That's Seattle, my first city. When you've finished on my terminal, its count begins. #delivery: polite only as a threat; no warmth, no amusement; every word measured and final
~ release_armed = true
Dr Adrian Tesseract: The rest go at six, whatever we say. Or all of it now, if someone presses this. I'd rather it was you. #delivery: cold, low and unhurried, quiet menace, every word a threat, no warmth
// FA row 72; alignment A6 moved it here from his case: the freeze.
{ m06_assets_seized:
    Dr Adrian Tesseract: You froze my bank. I had to economise on guards. I expect you noticed.
}
// S4 trim: HaX's return, the trace note (traced runs only; Tesseract's own line has
// already said what went) and the clock instruction share one tap. S4 review: no recap of what
// went at four, since his line just said it.
{
- (head_start_out == "both" or head_start_out == "zero_day") and share_zero_day == "traced":
    { m09_recruiter_offer == "double_crossed":
        agent_0x99: 0x00. The line's clear again, and I'm on Zero Day's share. Get on his box.
    - else:
        agent_0x99: ...back. 0x00. I'm on Zero Day's share. Get on his box.
    }
- m09_recruiter_offer == "double_crossed":
    agent_0x99: 0x00. The line's clear again. Get on his box.
- else:
    agent_0x99: ...back. 0x00. Get on his box.
}
{ m04_voltage_captured:
    agent_0x99: Voltage told you nobody above Blackout was a person you could arrest. He's sitting right there.
}
// PX R6 t5: his "You've done well with this one" is cut; the arrival ran eight auto lines before the first menu.
// R38: the reason first. I3/PX-m11: the clock is said once, in his own arrival line.
~ core_greeted = true
~ tess_menu = true
-> arrival_menu

// PX m10 core: the arrival was closed with X (core_greeted is set on its last step) and
// flag 4 is in. Only the facts a close can have cut, word for word so the voiced clips
// match; "When you've finished on my terminal" is wrong by now and is not said (HaX names Seattle
// and its count in flag4_lines). The head-start line, the m06 freeze, HaX's return and the
// Voltage line are colour and are dropped. Each guard is set before the line it guards, so a
// close on that line never brings it back.
=== arrival_late ===
{ not release_armed:
    { zd_counter_trace and not tess_trace_said:
        ~ tess_trace_said = true
        Dr Adrian Tesseract: Zero Day traced you at that console. They know it was you.
    }
    Narrator: He turns a small key beside the cover. The readout above it changes to ARMED.
    ~ release_armed = true
    Dr Adrian Tesseract: The rest go at six, whatever we say. Or all of it now, if someone presses this. I'd rather it was you. #delivery: cold, low and unhurried, quiet menace, every word a threat, no warmth
}
~ core_greeted = true
-> flag4_lines

=== arrival_menu ===
{ release_fired and not tess_fired_said: -> first_city_gone }
{ tess_menu:
    ~ tess_menu = false
- else:
    -> core_router
}
+ [You were paying them for a head start?]
    { head_start_out == "none":
        Dr Adrian Tesseract: Paying, yes. I'm glad they got nothing for it.
    - else:
        Dr Adrian Tesseract: Two hours for people who'll waste it. They never mattered. #delivery: polite only as a threat; no warmth, no amusement; every word measured and final
    }
    ~ tess_menu = true
    -> arrival_menu_2
+ [(Go to his terminal.)]
    Dr Adrian Tesseract: The core host terminal, nearest the door you came in by. Not the field console beside it. I'll be here.
    ~ tess_quiet = true
    #exit_conversation
    -> parked

=== arrival_menu_2 ===
{ release_fired and not tess_fired_said: -> first_city_gone }
{ tess_menu:
    ~ tess_menu = false
- else:
    -> core_router
}
+ [(Go to his terminal.)]
    Dr Adrian Tesseract: The core host terminal, nearest the door you came in by. Not the field console beside it. I'll be here.
    ~ tess_quiet = true
    #exit_conversation
    -> parked

// I5: the count reached zero. Once, whatever menu the player was in; the router
// and every choice knot divert here, then it goes back to the router.
=== first_city_gone ===
~ tess_fired_said = true
~ tess_menu = false
Narrator: The readout flips to RELEASED. Somewhere in Seattle, a list goes out.
Dr Adrian Tesseract: Seattle's gone. The rest go at six, or if you press it.
-> core_router

// OT §4.6 step 3: walked up before flag 4.
=== finish_box ===
// A close before the count starts: say so, and what starts it (the count begins when the box is done).
// MI1 minor 2: the loop names the first missing station (gate terminal, release console, sealed section hatch, core host terminal).
{
- not flag1_submitted:
    Dr Adrian Tesseract: The gate terminal isn't done. Go back to it. I'll keep.
- not flag2_submitted:
    Dr Adrian Tesseract: The release console isn't done. Go back to it. I'll keep.
- not flag3_submitted:
    Dr Adrian Tesseract: The hatch in the sealed section isn't done. Go back to it. I'll keep.
- release_armed and not flag4_heard:
    Dr Adrian Tesseract: Finish on the core host terminal first, not the field console. Seattle's count hasn't started. It does when you're done.
- else:
    Dr Adrian Tesseract: Finish on my box first. I'll keep.
}
~ tess_quiet = true
#exit_conversation
-> parked

// SE §3.1 "As flag 4 lands"; MC §6.1. HaX inside his conversation. Opened by
// his own mapping on flag4_submitted, or on a walk-up after a reload.
=== flag4_lines ===
// R4 m7: HaX's unsent-notice line is cut from this stack (five lines at the first tap). The notice is a story artefact
// on the core host; it pays off in the debate ("You wrote the notice and kept it") and in the database costs.
// Pace (blind 1218 round 3): no "Only try?" / "Understood." stop. The console limit and the vault line are said once, in plain words.
// PX m10 core: set before HaX's first line, so a close on it still starts Seattle's count.
~ flag4_heard = true
agent_0x99: I'm on his box. I can try to kill the release feed, but I can't see what he's wired behind his console.
agent_0x99: Our vault's line is open from here, so whatever you decide reaches our copy too. His first city is Seattle, and it goes in eight minutes. Anything you do elsewhere comes out of that.
-> core_router

// FA §4.1 step 1; SE §2.2; MC §6.2. The Publication, the offer every player
// hears, his record (two lines at most, each answered; alignment A6), then the
// Recruiter beat. A choice at least every three lines. R2-m1: resumes by
// tess_case_step, so a reload never replays the pitch or a finished record.
=== case ===
{ release_fired and not tess_fired_said: -> first_city_gone }
{
- tess_case_step >= 2:
    -> case_recruiter
- tess_case_step == 1:
    Dr Adrian Tesseract: Where was I. Your record.
    -> case_records
- tess_pitch_said:
    Dr Adrian Tesseract: Where was I. Why you.
    ~ tess_menu = true
    -> case_why
}
// Scenario design R1 M1: the ending rule. Once, before the case commits: what this
// starts, at most one loose end from HaX, and a way out that sets nothing.
// Pace (blind 1218 round 3): his opening and the ending rule are one line.
{
- not tess_warned:
    ~ tess_warned = true
    Dr Adrian Tesseract: All four. Good. Now it's my turn. Once I begin, I finish tonight, in this room. If there's something to see to first, go. Seattle won't wait. I will. #delivery: polite only as a threat; no warmth, no amusement; every word measured and final
    // Scenario design R2 M1: one loose end, WREN (or the log that names her). PX-M9: the backdoor is said once,
    // with its cost, at his console (console knot); the ending warning on "Go on" lists it here too.
    {
    - whodunit_live and not wren_held and not kowalczyk_ko and not wren_at_core and accused == "" and clue_door_log and clue_bench_log:
        ~ tess_loose = "wren"
        agent_0x99: We still haven't named WREN.
    - whodunit_live and not wren_held and not kowalczyk_ko and not wren_at_core and accused == "" and clue_door_log:
        ~ tess_loose = "wren"
        agent_0x99: WREN's still unnamed. The bench log's in the workshop, and the count keeps running while you read it.
    - whodunit_live and not wren_held and not kowalczyk_ko and not wren_at_core and accused == "":
        ~ tess_loose = "wren"
        agent_0x99: WREN's still unnamed. The door log's in the security office, and the count keeps running while you go.
    }
    // m10 call friction: one pointer, with its cost. The casualty sheet is optional and its stakes sit in the debrief, so it is no loose end; the second pointer on "Not yet" is gone (tess_loose2_said stays declared, unused).
}
// PX-M5: the one ending warning, here at his "I'll wait", on the two choices that start his case.
// Early: "End the mission now" records the open objectives as agreed but commits nothing, so a
// WREN fight still to come keeps its hostile; the later #ending_check choices find nothing to ask.
+ [Go on, then. #ending_check:early]
    ~ tess_early_passed = true
+ [Step away from the console first. #ending_check:early]
    ~ tess_early_passed = true
    Dr Adrian Tesseract: No. But I'll keep my hand where you can see it.
+ [Not yet. I want to finish something.]
    // Dialogue R2 m1 / scenario design R2 n1: not "I'll keep." twice; reuses his arrival line.
    Dr Adrian Tesseract: I'll be here.
    -> loose_ends(true) ->
    { not tess_count_said and not release_stopped and not release_fired:
        ~ tess_count_said = true
        agent_0x99: Clock's still running. Be quick.
    }
    ~ tess_quiet = true
    #exit_conversation
    -> parked
-
Dr Adrian Tesseract: Your service spent decades hoarding the world's weak points. At six, I publish them. #delivery: calm and reasonable, almost generous
// Pace (blind 1218 round 3): the pitch is three lines with no stops ("You'd kill..." and "And then what?" are gone); the why-question stops are gone from case_why too.
Dr Adrian Tesseract: If you press this, it goes out everywhere at once. Hospitals, dispatch, water go first. I won't pretend otherwise. #delivery: polite only as a threat; no warmth, no amusement; every word measured and final
Dr Adrian Tesseract: Then every vendor on earth patches at once. Your service sits on weaknesses nobody else is told about, and every year of that costs more than this does. I counted.
~ tess_pitch_said = true
{ m02_completed and not tess_lesson_said:
    ~ tess_menu = true
    -> case_lesson ->
}
~ tess_menu = true
-> case_why

// Dialogue R1 M1: the second half of the pitch, its own knot so a reopen resumes
// here ("Where was I. Why you.") and not at "All four. Good."
=== case_why ===
{ release_fired and not tess_fired_said: -> first_city_gone }
{ tess_menu:
    ~ tess_menu = false
- else:
    -> core_router
}
// Pace (blind 1218 round 3): no choice here any more (both buttons led to the same answer); one line says why he needs the player.
Dr Adrian Tesseract: It has to be one of you. I won't press it myself. If you do, SAFETYNET admits it hoards weaknesses. If you won't, I stand trial and say it there. #delivery: polite only as a threat; no warmth, no amusement; every word measured and final
// m01's timed-out route also sets player_launched_attack, so it is checked first.
{
- m01_launch_timed_out:
    Dr Adrian Tesseract: You were there when Shatter went out, on your first day. You know what it costs. #delivery: polite only as a threat; no warmth, no amusement; every word measured and final
- m01_player_launched_attack:
    Dr Adrian Tesseract: You pressed it once, on your first day. You know what it costs, and you know you could.
}
// F7 (playtest 16 Dec): the click-through pair here is gone; his next lines follow at once.
~ tess_case_step = 1
// The m07 callback stays for a player who met the Architect; the cold start loses "I've watched you since your first day".
{ m07_completed:
    Dr Adrian Tesseract: I told you once I prefer to watch. I've watched you since your first day. #delivery: polite only as a threat; no warmth, no amusement; every word measured and final
}
-> case_records

// Alignment A6: two record lines at most, by the arc's priority (Albion and
// his memo, then Derek, then the m07 debrief), each answered in the player's
// own voice with his one-line reply. Satoshi moved to the Join offer, the
// frozen bank to his arrival. A cold start hears nothing m01-specific (A4, m1).
=== case_records ===
{ not tess_rec_albion and (m04_completed or (m09_completed and m09_memo_stance != "")):
    ~ tess_menu = true
    -> rec_albion ->
}
// Pace (blind 1218 round 3): one record at most (was two), so the argument starts sooner.
{ tess_rec < 1 and not tess_rec_derek and m01_completed:
    ~ tess_menu = true
    -> rec_derek ->
}
{ tess_rec < 1 and not tess_rec_debrief and m07_completed and m07_debrief_stance != "":
    ~ tess_menu = true
    -> rec_debrief ->
}
{ tess_rec == 0 and not tess_rec_cold:
    ~ tess_menu = true
    -> rec_cold ->
}
~ tess_case_step = 2
-> case_recruiter

// Record 1: Albion, and what the player told Netherton about his memo (m09 A1).
// Alignment R10-M1: the record knots and case_lesson are tunnels holding choices.
// A reopen re-enters them with no tunnel to return to, so each opens on tess_menu
// (set just before the tunnel call) and otherwise re-routes through core_router.
=== rec_albion ===
{ tess_menu:
    ~ tess_menu = false
- else:
    -> core_router
}
~ temp memo = m09_completed and m09_memo_stance != ""
{
- m04_completed and m04_disclosure_choice == "full":
    Dr Adrian Tesseract: You told them the truth, and they audited every site. You made my argument for me.
- m04_completed and m04_disclosure_choice == "partial" and memo:
    Dr Adrian Tesseract: You told them half. So did we.
- m04_completed and m04_disclosure_choice == "partial":
    Dr Adrian Tesseract: You told them half.
- m04_completed and m04_disclosure_choice == "quiet":
    Dr Adrian Tesseract: You buried it. I'd hoped for better.
- else:
    Dr Adrian Tesseract: Albion. A site left open because someone decided the hole was worth more than the fix. I argued against that, once.
}
{
- memo and m09_memo_stance == "yes_albion":
    Dr Adrian Tesseract: You told Magnus I was right about Albion. Say it to me.
- memo:
    Dr Adrian Tesseract: You told Magnus I was wrong about all of it. Even Albion?
}
// R2-m2: when he asks about the memo, only the memo answer and a decline.
+ { memo and m09_memo_stance == "yes_albion" } [About Albion, yes. About tonight, no.]
    Dr Adrian Tesseract: That's the first honest thing your service has said to me in seven years.
+ { memo and m09_memo_stance == "no" } [Even Albion. You knew, and you kept it nine years.]
    Dr Adrian Tesseract: I did. So did your service. Then we were both wrong.
+ { not memo and m04_disclosure_choice == "full" } [They had a right to know.]
    Dr Adrian Tesseract: They did. So does everyone else, at six.
+ { not memo and m04_disclosure_choice == "partial" } [I told them what they could use.]
    Dr Adrian Tesseract: We said the same, for nine years.
+ { not memo and m04_disclosure_choice == "quiet" } [I bought time to fix it.]
    Dr Adrian Tesseract: So did we. Nine years of it.
+ { memo } [I'm not saying it for you.]
    Dr Adrian Tesseract: No. You said it for Magnus.
+ { not memo } [That was my call. Not yours.]
    Dr Adrian Tesseract: It was. I'm only reminding you.
-
~ tess_rec_albion = true
~ tess_rec = tess_rec + 1
->->

// Record 2: Derek, only for a player who met him (A4).
=== rec_derek ===
{ tess_menu:
    ~ tess_menu = false
- else:
    -> core_router
}
{
- m01_final_choice == "fight":
    Dr Adrian Tesseract: You beat a marketing manager and called it a war.
- m01_final_choice == "recruit":
    Dr Adrian Tesseract: You asked Derek to turn. He had nothing to turn with. I saw to that.
- m01_final_choice == "expose":
    Dr Adrian Tesseract: You put Derek in the papers. The papers did my recruiting for a month.
- m01_final_choice == "surrender":
    Dr Adrian Tesseract: Derek gave himself up because I told him to. You were meant to wonder why. #delivery: polite only as a threat; no warmth, no amusement; every word measured and final
- m01_final_choice == "arrest":
    Dr Adrian Tesseract: You handed Derek over. He kept his promise to me and said nothing.
- else:
    Dr Adrian Tesseract: Your first operation was Derek Lawson. I chose him for you.
}
+ { m01_final_choice == "fight" } [He had his hand on the launch.]
    Dr Adrian Tesseract: He had my launch in his hand. I wanted to see what you'd do.
+ { m01_final_choice == "recruit" } [I gave him a way out.]
    Dr Adrian Tesseract: You did. He wasn't free to take it.
+ { m01_final_choice == "expose" } [People had a right to know what he did.]
    Dr Adrian Tesseract: They read it, and some of them came to me.
+ { m01_final_choice == "surrender" } [I did wonder.]
    Dr Adrian Tesseract: Good. He was a test of you.
+ { m01_final_choice == "arrest" } [He'll talk, in the end.]
    Dr Adrian Tesseract: He won't. He believes. That's why I chose him.
+ [That was my first day.]
    Dr Adrian Tesseract: Yes. I set it up.
-
~ tess_rec_derek = true
~ tess_rec = tess_rec + 1
->->

// Record 3: the m07 debrief, if fewer than two have played.
=== rec_debrief ===
{ tess_menu:
    ~ tess_menu = false
- else:
    -> core_router
}
{
- m07_debrief_stance == "defended":
    Dr Adrian Tesseract: 'I'd make it again.' You would. I counted on it.
- m07_debrief_stance == "owned":
    Dr Adrian Tesseract: You said it was yours. You'll carry this too.
- m07_debrief_stance == "refused":
    Dr Adrian Tesseract: 'Don't ask me to rank them.' I ranked them for you.
- else:
    Dr Adrian Tesseract: You asked your Council for the numbers. They're on the desk outside. Did you look?
}
+ { m07_debrief_stance == "defended" } [I'd make it again tonight.]
    Dr Adrian Tesseract: I know. That's why you're in this room.
+ { m07_debrief_stance == "owned" } [I carry it.]
    Dr Adrian Tesseract: Everyone does. Can you carry hundreds?
+ { m07_debrief_stance == "refused" } [Nobody should rank them.]
    Dr Adrian Tesseract: Somebody always does. Tonight it's you.
+ { m07_debrief_stance == "hardened" } [I looked. I'm still here.]
    Dr Adrian Tesseract: So am I.
+ [That was my call. Not yours.]
    Dr Adrian Tesseract: It was. I'm only reminding you.
-
~ tess_rec_debrief = true
~ tess_rec = tess_rec + 1
->->

// No record to read: the two dead agents, which every player shares.
=== rec_cold ===
{ tess_menu:
    ~ tess_menu = false
- else:
    -> core_router
}
// R2-m10 / PX-t3: the cold start's "Your service has buried agents for less." is cut (third "Your service" in the pitch).
{ m07_completed or m09_completed:
    Dr Adrian Tesseract: Two of yours died at the sites nobody covered, Callum Fraser and Ana Lúcia Ferreira. I've read their names.
}
// Pace (blind 1218 round 3): the three one-line answer buttons are gone; the names moved into his line.
~ tess_rec_cold = true
~ tess_rec = tess_rec + 1
->->

// FA row 31 (ruling 14): Ghost's words in his mouth; HaX's own m02 line back.
// Tesseract quotes Ghost, so the player need not have heard the call.
=== case_lesson ===
{ tess_menu:
    ~ tess_menu = false
- else:
    -> core_router
}
~ tess_lesson_said = true
Dr Adrian Tesseract: Ghost put it best, at St. Catherine's. Not the money. The lesson.
// Educational R1 E-n6: the verdict is left to the exchanges.
agent_0x99: Ghost wasn't wrong about the problem. I said so then. Wrong about the answer.
->->

// MC §6.2: m09's two Recruiter exports, once each, here.
=== case_recruiter ===
~ temp rec = m09_recruiter_secret == "kept" or m09_recruiter_secret == "told" or m09_recruiter_secret == "confessed" or m09_recruiter_secret == "denied" or m09_recruiter_offer == "double_crossed" or m09_recruiter_offer == "taken" or ((m09_recruiter_offer == "named" or m09_recruiter_offer == "refused") and m09_albion_notified)
{ not rec:
    -> case_close
}
{
- m09_recruiter_secret == "kept":
    Dr Adrian Tesseract: You heard the Recruiter's receipt in Helena, Ninety-nine. Your agent never told you whose names were on it.
    agent_0x99: I'll deal with that when this is done.
- m09_recruiter_secret == "told" or m09_recruiter_secret == "confessed":
    Dr Adrian Tesseract: The Recruiter's list, Ninety-nine. Your agent...
    agent_0x99: They told me. Next.
- m09_recruiter_secret == "denied":
    Dr Adrian Tesseract: You heard the Recruiter's receipt in Helena, Ninety-nine. It was her list, and your agent kept every name on it from you.
    agent_0x99: Agent, you told me the Recruiter was fishing.
}
{
- m09_recruiter_offer == "double_crossed":
    Narrator: He glances at the service door.
    Dr Adrian Tesseract: You bought WREN from my Recruiter. You understand prices.
- m09_recruiter_offer == "taken":
    Dr Adrian Tesseract: You bought WREN from my Recruiter. You understand prices.
- (m09_recruiter_offer == "named" or m09_recruiter_offer == "refused") and m09_albion_notified:
    Dr Adrian Tesseract: My Recruiter offered you a name. You wouldn't buy it. I would have.
}
-> case_close

=== case_close ===
~ case_heard = true
Dr Adrian Tesseract: I'll ask you three things. Answer them properly and I'll tell you so.
-> core_router

// ===========================================
// The three exchanges (MC §6.3; SE §2.3; CONTRACT §5.4). Four fixed slots in a
// fixed order: evidence decoy, rebuttal, record pool, record pool (exchange 3:
// evidence decoy, record pool, rebuttal, record pool). The plain decoy fills the
// first empty record slot; a record answer under the wrong claim goes last.
// Cold-start button words: ex1 12/13/14, ex2 13/14/11, ex3 13/11/12, so the
// rebuttal is never the longest or the shortest.
// ===========================================

// Exchange 1. "The cost is acceptable."
=== exch_1 ===
{ casualty_sheet_read:
    Dr Adrian Tesseract: You've seen the sheet. You think the number's obscene. Waiting only makes it higher.
- else:
    Dr Adrian Tesseract: You think the number who will die is obscene. Waiting only makes it higher.
}
Dr Adrian Tesseract: Is the price worth paying?
~ tess_menu = true
-> exch_1_menu

=== exch_1_menu ===
{ release_fired and not tess_fired_said: -> first_city_gone }
{ tess_menu:
    ~ tess_menu = false
- else:
    -> core_router
}
~ temp hard = m07_completed and m07_debrief_stance == "hardened"
~ temp clean = m01_completed and not (m01_maya_ko or m01_kevin_ko or m01_sarah_ko) and not m01_player_launched_attack and not m02_patient_assaulted and ko_pattern() == 0
~ temp bag = m02_bed4_manually_stabilised
~ temp derek = m09_cage_bin == "derek_file"
~ temp slot3 = hard or clean
~ temp slot4 = bag or derek
// slot 1: evidence decoy (order, not price)
+ [Your schedule puts the hospitals first, and you chose that order yourself.]
    ~ exchange_1 = "miss"
    -> exch_1_sting ->
    Dr Adrian Tesseract: I chose the order. I asked whether the price was worth paying.
    -> bridge_in
// slot 2: the rebuttal, sharper once Asante's correction is confirmed
+ { margin_note_read or asante_confirmed_sheet } [Asante corrected your sheet, and you signed your old figure under her initials.]
    ~ exchange_1 = "rebuttal"
    -> exch_1_sting ->
    -> first_landed ->
    Dr Adrian Tesseract: I knew. #delivery: after a pause, conceding, quieter
    -> bridge_in
// Scenario design R1 m4: the correction can be cited only by a player who read the sheet; otherwise slot 2 is a decoy.
+ { (casualty_sheet_read or imran_sheet_explained) and not (margin_note_read or asante_confirmed_sheet) } [Someone corrected your sheet upwards, and you signed your old number under it.]
    ~ exchange_1 = "rebuttal"
    -> exch_1_sting ->
    -> first_landed ->
    Dr Adrian Tesseract: I signed it.
    -> bridge_in
+ { not (casualty_sheet_read or imran_sheet_explained) and not (margin_note_read or asante_confirmed_sheet) } [Your figure's a guess dressed up as sums. Nobody can know that.]
    ~ exchange_1 = "miss"
    -> exch_1_sting ->
    Dr Adrian Tesseract: I can. I did the sums. You didn't read them.
    -> bridge_in
// slot 3: hardened > the clean first day > plain decoy
+ { hard } [Your Council's curve is on the desk outside. It doesn't stop after a month.]
    ~ exchange_1 = "record"
    -> exch_1_sting ->
    -> first_landed ->
    Dr Adrian Tesseract: No. It wouldn't.
    -> bridge_in
+ { not hard and clean } [My first day, I had a choice to hurt people. I didn't.]
    ~ exchange_1 = "record"
    -> exch_1_sting ->
    Dr Adrian Tesseract: One agent is an anecdote.
    -> first_landed ->
    Dr Adrian Tesseract: I'll grant you the anecdote.
    -> bridge_in
+ { not slot3 } [You'll be in a cell long before the first month of this is over.]
    -> exch_1_plain
// slot 4: the bag > Derek's file > plain decoy (when slot 3 took a record)
+ { bag } [I bagged one man by hand for an hour. Your sheet calls him rounding.]
    ~ exchange_1 = "record"
    -> exch_1_sting ->
    -> first_landed ->
    Dr Adrian Tesseract: I had him as rounding. He wasn't.
    -> bridge_in
+ { not bag and derek } [You priced Derek before anyone hired him. You hand your costs out.]
    ~ exchange_1 = "record"
    -> exch_1_sting ->
    -> first_landed ->
    Dr Adrian Tesseract: Derek paid it. I didn't.
    -> bridge_in
+ { slot3 and not slot4 } [You'll be in a cell long before the first month of this is over.]
    -> exch_1_plain
// after slot 4: a record answer under the wrong claim
+ { m04_completed and m04_disclosure_choice == "full" } [I told Albion's public the truth. They audited every site. Nobody died for it.]
    ~ exchange_1 = "miss"
    -> exch_1_sting ->
    Dr Adrian Tesseract: True, and beside the point. I asked what it costs.
    -> bridge_in

=== exch_1_plain ===
~ exchange_1 = "miss"
-> exch_1_sting ->
Dr Adrian Tesseract: That's about me. I asked about a price.
-> bridge_in

// A breath between exchanges, so his response and his next claim never run
// together (the pacing rule). The exchange is already written.
// Pace (blind 1218 round 3): the "Go on." / "And the last one?" stops are gone; the router goes straight to the next claim.
// tess_bridge stays declared (unused) so saved games that carry it still load.
=== bridge_in ===
-> core_router

// Ledger sting (SE §2.1): stings, decides nothing.
=== exch_1_sting ===
// R2-m5: one sting at most between the point and his reply: bed four, else m05.
{
- m02_completed and m02_patient_bed4_deceased:
    Dr Adrian Tesseract: Bed four at St. Catherine's. I have him as one. You were in the building.
// Alignment A3: m05, by Torres's fate. Stings, decides nothing.
- m05_final_choice == "combat_lethal":
    Dr Adrian Tesseract: David Torres lay by his server rack for forty minutes. Twenty would have saved him. I have him as one, too. #delivery: polite only as a threat; no warmth, no amusement; every word measured and final
- m05_final_choice == "turn_double_agent":
    Dr Adrian Tesseract: Torres sends me nothing now. I assume he sends it to you.
// R3-m7: on a funded arrest the credits say her treatment goes on.
- m05_final_choice == "arrest" and m05_elena_treatment_funded:
    Dr Adrian Tesseract: You handed Torres to the police, and your service paid his wife's bills once he was locked up. Cheaper than paying them before.
- m05_final_choice == "arrest":
    Dr Adrian Tesseract: You handed Torres to the police for paying his wife's hospital bills. I count her as well.
- m05_final_choice == "public_exposure":
    Dr Adrian Tesseract: You put Torres's name in the papers. His wife reads them in a hospital bed.
- m05_final_choice == "combat_nonlethal":
    Dr Adrian Tesseract: You put Torres down, then stayed with him till help came. I noticed that too.
}
->->

// The narrator marks the first landed point only (SE §2.1). Called right after
// the pick has written its exchange, so a count of one means this is the first.
=== first_landed ===
{ landed_count() == 1:
    Narrator: He looks at the console for a long moment.
}
->->

// Exchange 2. "Services like yours hoard. Only a shock fixes it."
=== exch_2 ===
{
- exchange_1 == "rebuttal":
    Dr Adrian Tesseract: Then the price is wrong. The reason isn't.
- exchange_1 == "record":
    Dr Adrian Tesseract: Then your record argues with my sums. It doesn't argue with my reason.
- else:
    Dr Adrian Tesseract: Then hear why I'll pay it.
}
Dr Adrian Tesseract: Infusion pumps. A hundred and forty hospitals. Your service has known for three years and calls it an asset.
Dr Adrian Tesseract: Nobody fixes anything until it hurts everyone at once.
Dr Adrian Tesseract: Second. What else works?
~ tess_menu = true
-> exch_2_menu

=== exch_2_menu ===
{ release_fired and not tess_fired_said: -> first_city_gone }
{ tess_menu:
    ~ tess_menu = false
- else:
    -> core_router
}
~ temp full = m04_completed and m04_disclosure_choice == "full"
~ temp exposed = m02_exposed_hospital
~ temp notice = m09_albion_notified
~ temp clean_rec = m09_recruiter_offer == "named" or m09_recruiter_offer == "refused"
~ temp slot3 = full or exposed
~ temp slot4 = notice or clean_rec
// slot 1: the rebuttal (about "only")
+ { core_files_read } [Only a shock? You never tried. You wrote the notice and kept it.]
    ~ exchange_2 = "rebuttal"
    -> first_landed ->
    Dr Adrian Tesseract: No. I didn't send it.
    -> bridge_in
// slot 2: evidence decoy (the price again)
+ [At six every criminal on earth gets the pump flaw. You're arming them.]
    ~ exchange_2 = "miss"
    Dr Adrian Tesseract: I am. That's the price again. I asked whether anything else works.
    -> bridge_in
// slot 3: earlier missions, full disclosure > St. Catherine's > plain decoy
+ { full } [I told Albion's public the truth. They audited every site. Nobody died for it.]
    ~ exchange_2 = "record"
    -> albion_sting ->
    -> first_landed ->
    { m04_crew_lost:
        Dr Adrian Tesseract: None of them died of the truth. I'll grant that.
    - else:
        Dr Adrian Tesseract: No. Nobody did. #delivery: after a pause, conceding, quieter
    }
    -> bridge_in
+ { not full and exposed } [I published St. Catherine's cover-up. Forty hospitals fixed their networks. Nobody died of it.]
    ~ exchange_2 = "record"
    -> first_landed ->
    Dr Adrian Tesseract: Done properly. Yes.
    -> bridge_in
+ { not slot3 } [Those are people in your sums. You can't spend them.]
    -> exch_2_plain
// slot 4: Helena, the notice > the clean record > plain decoy
+ { notice } [I sent your notice from Helena, nine years after you wrote it.]
    ~ exchange_2 = "record"
    -> albion_sting ->
    -> first_landed ->
    Dr Adrian Tesseract: Sooner than I managed.
    -> bridge_in
+ { not notice and clean_rec } [Your Recruiter offered me a name. I wouldn't buy it from her.]
    ~ exchange_2 = "record"
    -> first_landed ->
    { m09_recruiter_offer == "named":
        Dr Adrian Tesseract: No. You'd rather the slow way. It worked.
    - else:
        Dr Adrian Tesseract: No. You'd sooner leave her people in place than pay her for one. I didn't think your service still did that.
    }
    -> bridge_in
+ { slot3 and not slot4 } [Those are people in your sums. You can't spend them.]
    -> exch_2_plain

=== exch_2_plain ===
~ exchange_2 = "miss"
Dr Adrian Tesseract: That's the price again. I've moved on to why.
-> bridge_in

// Ledger sting on an answer argued from Albion (FA row 47).
=== albion_sting ===
{ m04_completed and m04_crew_lost:
    Dr Adrian Tesseract: Nine of the night crew at Albion. I've read the inquiry.
}
->->

// Exchange 3. "Someone has to make it hurt. Better me, with clean hands."
// His one use of the line. The knock-out pattern stings before any response.
=== exch_3 ===
{
- exchange_2 == "rebuttal":
    Dr Adrian Tesseract: I waited nine years. Someone still has to act.
- exchange_2 == "record":
    Dr Adrian Tesseract: Someone still has to force the fix on those pumps.
}
Dr Adrian Tesseract: When I taught, I let students fail and explained afterwards. Tonight failing kills people, and I'd rather the blame was mine than yours.
{ m07_architect_echo_heard:
    agent_0x99: He put it shorter on your handset. Let it hurt afterwards, not during.
}
{ m09_hax_confession_answer == "should_have_told":
    agent_0x99: My agent told me I should have told them about you. They were right.
}
Dr Adrian Tesseract: Last. Who does the hurting, if not me?
~ tess_menu = true
-> exch_3_menu

=== exch_3_menu ===
{ release_fired and not tess_fired_said: -> first_city_gone }
{ tess_menu:
    ~ tess_menu = false
- else:
    -> exch_3_done
}
~ temp speaker = m09_hax_confession_answer == "same_in_your_place" or m09_hax_confession_answer == "afterwards"
~ temp taught = m09_hax_confession_answer == "should_have_told"
~ temp tapes = m09_deck_pulled == "alpha_tapes" and m09_alpha_annotations_read
~ temp helena = m09_completed
~ temp slot2 = speaker or taught
~ temp slot4 = tapes or helena
// slot 1: evidence decoy (the price again)
+ [People die at six. That makes you a murderer.]
    ~ exchange_3 = "miss"
    -> ko_sting ->
    Dr Adrian Tesseract: Call me what you like. You still haven't said who does it instead.
    -> exch_3_done
// slot 2: HaX, by her answer in Helena > plain decoy
+ { speaker } [HaX. You're on speaker.]
    ~ exchange_3 = "record"
    -> ko_sting ->
    { m09_hax_confession_answer == "afterwards":
        agent_0x99: All right. Let him hear it from me.
    }
    agent_0x99: You said it to twenty of us in a room with no windows. I wrote it on the back of my hand.
    agent_0x99: I've said it to every agent I've run since. I never once meant 'so someone else can bleed'.
    -> first_landed ->
    Dr Adrian Tesseract: Ninety-nine.
    -> exch_3_done
+ { taught } [She learned that from you.]
    ~ exchange_3 = "record"
    -> ko_sting ->
    -> first_landed ->
    Dr Adrian Tesseract: Yes. By example. #delivery: after a pause, conceding, quieter
    -> exch_3_done
+ { not slot2 } [Nobody elected you to teach the whole world a lesson.]
    -> exch_3_plain
// slot 3: the rebuttal
+ [Better you? You need my hand on that key so yours stays clean.]
    ~ exchange_3 = "rebuttal"
    -> ko_sting ->
    -> first_landed ->
    Dr Adrian Tesseract: Yes. I need you to be the one who presses it.
    -> exch_3_done
// slot 4 (ruling 5: the notes answer needs the optional annotation read): the Tomb Alpha notes > what HaX does with the line > plain decoy
// Puzzle chains P4: what an m09 player who opened the sheet saw.
+ { tapes } [Your Alpha notes made students work it out. Now you'd hand everyone the answer.]
    ~ exchange_3 = "record"
    -> ko_sting ->
    -> first_landed ->
    Dr Adrian Tesseract: I was younger. I meant it then.
    -> exch_3_done
+ { not tapes and helena } [She carries it so she never hands it on. You never taught that part.]
    ~ exchange_3 = "record"
    -> ko_sting ->
    -> first_landed ->
    Dr Adrian Tesseract: I never said it. She worked it out. #delivery: after a pause, conceding, quieter
    -> exch_3_done
+ { slot2 and not slot4 } [Nobody elected you to teach the whole world a lesson.]
    -> exch_3_plain

=== exch_3_plain ===
~ exchange_3 = "miss"
-> ko_sting ->
Dr Adrian Tesseract: Nobody elected the people who hoard, either. I asked who does the hurting.
-> exch_3_done

// Teaching R2-n7: after exchange 3, the player hears which answers landed.
=== exch_3_done ===
{
- landed_count() >= 3:
    Narrator: All three of your answers landed. He knows it.
- landed_count() == 2:
    Narrator: Two of your answers landed. He hasn't conceded the third.
- landed_count() == 1:
    Narrator: One of your answers landed. The other two he turned.
- else:
    Narrator: None of your answers landed. He turned every one.
}
// Blind leg 3 L3-3: say which ones worked, so the last decision is earned.
{ not tess_recap_said and landed_count() < 3:
    ~ tess_recap_said = true
    { exchange_1 == "rebuttal" or exchange_1 == "record":
        Narrator: You got through to him on the price.
    }
    { exchange_2 == "rebuttal" or exchange_2 == "record":
        Narrator: You got through to him on the reason.
    }
    { exchange_3 == "rebuttal" or exchange_3 == "record":
        Narrator: You got through to him on who should do the hurting.
    }
}
-> core_router

// FA §3.6: the knock-out pattern, by band; 0 says nothing.
=== ko_sting ===
~ temp k = ko_pattern()
{
- k >= 4:
    Dr Adrian Tesseract: Most of the operations I've watched, you put someone on the floor who wasn't armed. Often enough to call it a method.
- k >= 2:
    Dr Adrian Tesseract: More than once, you've put someone on the floor who wasn't armed. Clean hands, Agent?
- k == 1:
    Dr Adrian Tesseract: You put someone on the floor who wasn't armed. Once. I noticed.
}
{ m08_hax_ko:
    Dr Adrian Tesseract: At the Citadel, it was your own handler.
    agent_0x99: He's right. Carry on.
}
->->

// ===========================================
// The console (MC §6.4) and Join (MC §6.7; FA §4.3). Join resumes at the
// furthest step reached, by its menu only, so the casualty figure is said once.
// Blind 1218 F2a: that resume is its own view, so the warning is said on these
// branches too, once, before Stop it. A menu return does not come back here.
// ===========================================
=== console ===
{
- join_step >= 3:
    Dr Adrian Tesseract: The key's where you left it.
    -> last_chance(false) ->
    ~ tess_menu = true
    -> join_2_menu
- join_step == 2:
    Dr Adrian Tesseract: The key's where you left it.
    -> last_chance(false) ->
    ~ tess_menu = true
    -> join_2_menu
- join_step == 1:
    Dr Adrian Tesseract: You were asking how it works.
    -> last_chance(false) ->
    ~ tess_menu = true
    -> join_1_menu
}
// I19: a reopen gets one word, not the argument again.
{ tess_console_said:
    Dr Adrian Tesseract: Well?
    -> last_chance(false) ->
    ~ tess_menu = true
    -> console_menu
}
~ tess_console_said = true
Narrator: His hand is still beside the key.
Dr Adrian Tesseract: That's my argument. The key is yours to use or not.
// I7 (PA A48 a): the cost of "Stop it" is said before the menu, once.
// PX-M9: the one backdoor line in this beat, with its cost and its fix.
~ temp bd_said = false
{ backdoor_channel_live and not backdoor_closed and partial_release == "none":
    ~ bd_said = true
    agent_0x99: If you stop him now, his backdoor's queue goes out. The hall console still closes it.
}
-> last_chance(bd_said) ->
~ tess_menu = true
-> console_menu

// Blind 1218 F2a: one plain line before "Stop it.", naming what is open. Silent when nothing is.
// PX-M9: the "Still open" recap names only what HaX has not just said (the backdoor line above,
// or WREN at his "I'll wait").
=== last_chance(bd_said) ===
// R4 m21: "none" is the default; stop_lands sets small or large when the queue goes, publish sets published.
~ temp bd = backdoor_channel_live and not backdoor_closed and partial_release == "none"
~ temp wr = whodunit_live and not wren_held and not kowalczyk_ko and not wren_at_core and accused == "" and officer_out == ""
~ temp bd_new = bd and not bd_said
~ temp wr_new = wr and tess_loose != "wren"
{ bd or wr:
    // R2-m5: the ending warning has already fired at his "I'll wait"; no "last chance" here.
    agent_0x99: Once you stop it, he's done and so is the clock.
    {
    - bd_new and wr_new:
        agent_0x99: Still open: his backdoor in the hall, and WREN, who is still unnamed.
    - bd_new:
        agent_0x99: Still open: his backdoor in the hall. The console there closes it.
    - wr_new:
        agent_0x99: Still open: WREN is still unnamed.
    }
}
->->

=== console_menu ===
{ release_fired and not tess_fired_said: -> first_city_gone }
{ tess_menu:
    ~ tess_menu = false
- else:
    -> core_router
}
+ [Stop it.]
    -> console_stop
+ [Show me how it works.]
    { join_step < 1:
        -> join_1
    }
    Dr Adrian Tesseract: You were asking how it works.
    ~ tess_menu = true
    -> join_1_menu

// "Stop it" (I8): the count stops on the pick (release_stopped), but the stop has
// not landed. The router sends it to stop_lands, which first lets WREN come for
// the key when she is free. console_choice stays empty until then.
=== console_stop ===
~ console_stop_pending = true
~ release_stopped = true
{
- m09_deck_pulled == "alpha_tapes" and whodunit_live and not wren_held and not kowalczyk_ko and not wren_at_core:
    // The tapes line carries the beat; no disarm narration, to keep the run short.
    {m09_alpha_clip_played:
        agent_0x99: Service door. You heard him on the tape. He always builds his own way out first.
    - else:
        agent_0x99: Service door. He always builds his own way out first.
    }
- release_fired:
    Narrator: You put your hand on the disarm. Seattle's list is out, but the count is over.
- else:
    Narrator: You put your hand on the disarm. The count stops.
}
-> core_router

// I9: the stop lands. The partial release goes now if the backdoor's channel was
// left open (FA §4.2). WREN free and not yet met: she comes first (wren_beat).
=== stop_lands ===
{ whodunit_live and not wren_held and not kowalczyk_ko and not wren_at_core and not wren_entering and m09_recruiter_offer != "taken":
    -> wren_beat
}
~ console_choice = "stopped"
{
- backdoor_channel_live and not backdoor_closed and m07_team_redirected:
    ~ partial_release = "small"
- backdoor_channel_live and not backdoor_closed:
    ~ partial_release = "large"
- else:
    ~ partial_release = "none"
}
{
- wren_down:
    ~ wren_at_core = true
    Narrator: Kowalczyk goes down hard and stays down. The purge key is untouched.
    -> wren_react ->
- wren_fight_lost:
    ~ wren_at_core = true
    {
    - quintero_ko or officer_out == "quintero":
        Narrator: When you come round, the van team has taken Kowalczyk out through the service door. The readout has stopped.
        // F5: what the knock-out cost, said plainly.
        agent_0x99: You went down, 0x00. The van team had to finish it for you.
    - else:
        ~ quintero_enters_core = true
        ~ quintero_wounded = true
        Narrator: When you come round, Kowalczyk has been taken out in cuffs, and Quintero is holding her own shoulder. The readout has stopped.
        Marisol Quintero 'Anchor': Shoulder. Leave it.
        // F5: what the knock-out cost, said plainly.
        agent_0x99: You went down. Quintero finished it for you.
    }
    -> wren_react ->
- wren_held or m09_recruiter_offer == "taken":
    // console_stop already told the disarm; held_grab shows the grab.
- wren_entering:
    // console_stop already told the disarm.
- else:
    Narrator: He watches you do it. He doesn't try to stop you.
}
{
- m09_reading_finished:
    Dr Adrian Tesseract: Then I was wrong about you.
- else:
    Dr Adrian Tesseract: Then we do it the slow way. In court. I've a lot to say.
}
{
- partial_release == "large":
    agent_0x99: That's the backdoor. Its queue went the second you shut him down. Forty-seven million systems.
- partial_release == "small":
    agent_0x99: That's the backdoor. What was left on it just went. Fourteen million systems.
}
{ release_fired:
    Dr Adrian Tesseract: Seattle went anyway. You were slow.
}
-> core_router

// I12: WREN is already held (or the Recruiter's offer was taken), so nobody comes
// through the door and he reaches for the key himself. Narration only.
=== held_grab ===
Narrator: He glances at the service door. Nobody comes through it.
Dr Adrian Tesseract: Halina's not coming. You found her. I wanted it to be one of you. Now it has to be me.
Narrator: He lunges for the key. You catch his wrist, with the disarm already under your other hand.
-> stop_lands

=== join_1 ===
{ join_step < 1:
    ~ join_step = 1
}
~ points_landed = landed_count()
Dr Adrian Tesseract: It's a key. You press it. Everything I've told you happens.
{ points_landed >= 2:
    Dr Adrian Tesseract: You've beaten me. Now you want the key?
- else:
    Dr Adrian Tesseract: You couldn't answer me. Then let it be you.
}
// Alignment A6: Satoshi's stance moved here (FA row 76: it warms or cools the offer).
{
- m06_satoshi_stance == "wondered":
    Dr Adrian Tesseract: You told a man waiting for the police that you sometimes wonder whether we're right. I liked that.
- m06_satoshi_stance == "rejected":
    Dr Adrian Tesseract: You told him murder was murder. Weigh the numbers this time.
- m06_satoshi_stance == "refused":
    Dr Adrian Tesseract: You told him no without thinking. Think now.
}
// m09 A1: the memo answer as a signpost on the Join path.
{ m09_completed and m09_memo_stance == "yes_albion":
    Dr Adrian Tesseract: You said I was right about Albion. Then you already know why this has to go out.
}
Narrator: Pressing it publishes everything, everywhere, at once. You can still step back.
~ tess_menu = true
-> join_1_menu

=== join_1_menu ===
{ release_fired and not tess_fired_said: -> first_city_gone }
{ tess_menu:
    ~ tess_menu = false
- else:
    -> core_router
}
+ [Give me the key.]
    -> join_2
+ [Step back.]
    Dr Adrian Tesseract: As you like.
    ~ tess_menu = true
    -> console_menu
+ [Stop it.]
    -> console_stop

=== join_2 ===
{ join_step < 2:
    ~ join_step = 2
}
agent_0x99: 0x00. Don't.
Narrator: If you take it, the mission ends here, and you work for ENTROPY.
~ tess_menu = true
-> join_2_menu

=== join_2_menu ===
{ release_fired and not tess_fired_said: -> first_city_gone }
{ tess_menu:
    ~ tess_menu = false
- else:
    -> core_router
}
+ [(Put your hand on the key.)]
    -> join_3
+ [Step away.]
    Dr Adrian Tesseract: As you like.
    ~ tess_menu = true
    -> console_menu
+ [Stop it.]
    -> console_stop

// The only button that sets Join's ending.
=== join_3 ===
~ join_step = 3
Narrator: The key console asks once. Publish the database to everyone, now?
+ [Yes. Publish it. #ending_check]
    ~ console_choice = "joined"
    ~ release_stopped = true
    ~ database_outcome = "published"
    ~ partial_release = "published"
    ~ media_story_ran = false
    ~ ending = "joined"
    Dr Adrian Tesseract: Thank you, Agent. #delivery: quietly
    -> join_end
+ [No.]
    Narrator: You take your hand off the key.
    ~ tess_menu = true
    -> join_2_menu

// MC §6.4. WREN free: she comes through the service door for the key, and he
// refuses her. Her copy reveals on wren_entering.
=== wren_beat ===
~ wren_entering = true
Narrator: The service door opens. Kowalczyk comes through it fast and goes for the key.
Dr Adrian Tesseract: Not you, Halina. When they find out what you are, it proves nothing. It has to be one of theirs.
Halina Kowalczyk 'Lantern': Adrian.
{ sleeper_caught and not wren_held:
    Dr Adrian Tesseract: You named her. Too late to keep her out.
}
{
- quintero_ko or officer_out == "quintero":
    ~ tess_menu = true
    -> wren_stop
- m09_deck_pulled == "alpha_tapes":
    ~ quintero_enters_core = true
    ~ wren_at_core = true
    Narrator: Quintero is already through the lock. She has Kowalczyk's wrist before it reaches the key, and hands her out to the van team. The readout has stopped.
    -> wren_react ->
    -> core_router
- else:
    ~ tess_menu = true
    -> wren_choice
}

// I11: Quintero is on duty and can take her, at a cost, or the player goes first.
=== wren_choice ===
{ release_fired and not tess_fired_said: -> first_city_gone }
{ tess_menu:
    ~ tess_menu = false
- else:
    -> core_router
}
// F2 (playtest 16 Dec): the choice says which one is the fight, and what the other costs.
+ [Stay back! I've got her. (You fight her. She hits hard, and you could be knocked down.)]
    -> wren_fight
+ [Quintero! Take her! (She'll be hurt.)]
    ~ quintero_enters_core = true
    ~ quintero_wounded = true
    ~ wren_at_core = true
    Narrator: Quintero comes in from the lock at the shout. They go down hard against the console. Quintero gets up holding her shoulder, and the van team takes Kowalczyk out.
    Marisol Quintero 'Anchor': Shoulder. Leave it.
    -> wren_react ->
    -> stop_lands

// Quintero is down: the player is the only one who can stop her.
=== wren_stop ===
{ tess_menu:
    ~ tess_menu = false
- else:
    -> core_router
}
+ [I've got her. (You fight her. She hits hard, and you could be knocked down.)]
    -> wren_fight

// The fight is the engine's (#hostile + combat). The chat closes and stays closed
// until Kowalczyk is down (wren_down) or the player is (wren_fight_lost); the
// scenario mappings then reopen the chat through core_router.
=== wren_fight ===
// F2: a beat before the first hit; the fight starts on the reply.
Narrator: She turns on you. She means it. She sets her feet and comes at you.
+ [Square up.]
    ~ wren_fight_live = true
    ~ tess_quiet = true
    #hostile:kowalczyk_core
    #exit_conversation
    -> parked

=== wren_fight_wait ===
Dr Adrian Tesseract: She's still standing, Agent.
~ tess_quiet = true
#exit_conversation
-> parked

// Reopened mid-reveal: the menu again, never the fight skipped.
=== wren_resume ===
Narrator: Kowalczyk is still coming for the key.
~ tess_menu = true
{
- quintero_ko or officer_out == "quintero":
    -> wren_stop
- else:
    -> wren_choice
}

// SCRIPT_EDIT_R1 A-03: the reveal gets one reaction. Not when she was already
// named on the line (his "Too late to keep her out." covers that).
=== wren_react ===
{ not sleeper_caught:
    // Blind 1218 F2c: the naming task closes here, and the player is told (merged into the first line: the route run-length cap is 9).
    agent_0x99: Kowalczyk. We never named her. She named herself.
    agent_0x99: When her mum went into care, I sent flowers. #delivery: quietly
}
->->

// Blind 1218 F2a/F2b: what optional work is still open, in plain words. Used before
// the clock-stopping choice (silent when nothing is open) and by both "Not yet" replies.
=== loose_ends(say_none) ===
~ temp bd = backdoor_channel_live and not backdoor_closed and partial_release == "none"
~ temp wr = whodunit_live and not wren_held and not kowalczyk_ko and not wren_at_core and accused == "" and officer_out == ""
{
- bd and wr:
    agent_0x99: Still open: his backdoor in the hall, and WREN, who is still unnamed.
- bd:
    agent_0x99: Still open: his backdoor in the hall. The console there closes it.
- wr:
    agent_0x99: Still open: WREN is still unnamed.
- say_none:
    agent_0x99: Nothing optional is left open. It's the choice now.
}
->->

// ===========================================
// The database (MC §6.5; FA §4.1 step 4). Each cost said before the menu, by
// the person with a reason to say it. Netherton names the first two
// operations that apply, one fixed line each (never a printed name).
// ===========================================
// Dialogue R1 M2: a reopen resumes at the costs or at the choice, not at
// "Netherton's on the line." (the greeting and the costs are said once each).
=== database ===
{ tess_db_costs_said:
    agent_0x99: Netherton's still on the line. Your call.
    ~ tess_menu = true
    -> database_menu
}
{ tess_db_greeted:
    -> database_costs
}
agent_0x99: Netherton's on the line. He wants to hear this.
+ [Put him through.]
+ [Then he can listen.]
-
Dr Adrian Tesseract: Magnus.
Director Magnus Netherton: Adrian.
Director Magnus Netherton: Agent. His copy, and ours in the vault. You decide what happens to both. Hear what each costs first.
~ tess_db_greeted = true
-> database_costs

=== database_costs ===
Director Magnus Netherton: Half of these cannot be patched this year, and the oldest water controllers never. Send them out and every buyer knows where to hit.
+ [And if we keep them?]
+ [Go on, sir.]
-
agent_0x99: Keep them, and the infusion pumps in a hundred and forty hospitals are still live next year.
+ [And if ours go to the vendors?]
+ [(Wait.)]
-
-> database_ops ->
Director Magnus Netherton: Both of them run through holes on that list. Patch the holes and we lose the way in. I will sign it.
// Educational R1 E-m1: coordinated disclosure ends in publication.
agent_0x99: That's coordinated disclosure. Vendors first, with time to fix, then the public. The ones nobody can patch go to the operators, with workarounds.
{
- m09_albion_notified and m09_debrief_notice_before:
    agent_0x99: You sent his notice before anyone asked you to. This is that letter, a thousand times.
- m09_albion_notified:
    agent_0x99: You burned the Critical Mass watch for one letter. This is that letter, a thousand times.
}
// Playtest full 1 m-3: the purge warning is said on both, before the menu.
// Release play 24 Dec: one spoken pick and one silent one, so they no longer read as the same choice twice.
+ [Or I burn both copies.]
    // PX-t6: the label states the decision; nobody names it back.
    agent_0x99: If both copies die, this room purges itself. He'll be ready for it. You won't have him after.
+ [(Wait.)]
    agent_0x99: If both copies die, this room purges itself. He'll be ready for it, and you won't have him after.
-
Director Magnus Netherton: Then nobody has it, and nobody fixes anything either. We both answer for it.
~ tess_db_costs_said = true
~ tess_menu = true
-> database_menu

=== database_menu ===
{ release_fired and not tess_fired_said: -> first_city_gone }
{ tess_menu:
    ~ tess_menu = false
- else:
    -> core_router
}
+ [Secure it. Their copy's evidence. Ours stays in the vault.]
    ~ database_outcome = "secured"
    Director Magnus Netherton: Understood. I will have his collected.
    -> core_router
+ [Coordinated disclosure. Wipe theirs, and send ours to the vendors, on a schedule.]
    ~ database_outcome = "disclosed"
    Director Magnus Netherton: Then it goes to the vendors tonight.
    -> core_router
+ [Wipe both. Theirs and ours. #ending_check]
    ~ database_outcome = "both_wiped"
    ~ release_stopped = true
    ~ media_story_ran = m07_completed and m07_team_assignment != "fracture"
    ~ ending = "scorched"
    -> ending_scorched
// R5 m8: hidden once the early ending check was answered "Go on now"; the warning said there is no coming back.
+ { not tess_early_passed } [Not yet. I want to finish something.]
    Dr Adrian Tesseract: I'll be here.
    -> loose_ends(true) ->
    { not tess_count_said and not release_stopped and not release_fired:
        ~ tess_count_said = true
        agent_0x99: Clock's still running. Be quick.
    }
    ~ tess_quiet = true
    #exit_conversation
    -> parked
+ { not hax_asked_database } [HaX. What would you do?]
    ~ hax_asked_database = true
    agent_0x99: No. This one's yours. If I choose, I'll choose for the wrong reasons.
    ~ tess_menu = true
    -> database_menu

// SCRIPT_EDIT_R1 cut 2: an opener, then the first two that apply, one fixed
// line each. MC §6.5's list: (1) Victoria's watch, (2) Nightshade's channel, (3) the
// HashChain tags, (4) the Critical Mass watch (named by m04's branch), (5) the
// order-book watch (every save), (6) the Zero Day tap (gone only when 1 holds).
// 5 always applies, so the first two are always one of these pairs.
=== function op_live(k) ===
// R4 m23: the one test for which operations go dark. The same function sits in m10_six_oclock.ink
// (dark_ops), so the core's list and the six o'clock count cannot disagree. Keep the two copies identical.
{
- k == "sterling":
    ~ return m03_victoria_fate == "recruited" and (victoria_gallery == "confronted" or victoria_gallery == "refused" or (victoria_gallery == "trusted" and (head_start_killed == "zero_day" or victoria_sold)))
- k == "nightshade":
    ~ return m08_nightshade_triple_agent and not m09_nightshade_shown_file
- k == "torres":
    ~ return m05_final_choice == "turn_double_agent"
- k == "hashchain":
    ~ return m06_monitoring_enabled
- k == "cm":
    ~ return m09_completed and not m09_albion_notified
}
~ return false

=== database_ops ===
~ temp n = 0
Director Magnus Netherton: Send ours to the vendors, and two operations go dark.
{ op_live("sterling"):
    ~ n = n + 1
    Director Magnus Netherton: The watch on Sterling.
}
{ n < 2 and op_live("nightshade"):
    ~ n = n + 1
    Director Magnus Netherton: Nightshade's channel.
}
{ n < 2 and op_live("torres"):
    ~ n = n + 1
    Director Magnus Netherton: Torres's channel.
}
{ n < 2 and op_live("hashchain"):
    ~ n = n + 1
    Director Magnus Netherton: The HashChain tags.
}
{ n < 2 and op_live("cm"):
    ~ n = n + 1
    {
    - m04_voltage_escaped:
        Director Magnus Netherton: The watch on Voltage's people.
    - m04_voltage_captured:
        Director Magnus Netherton: The watch on what's left of Voltage's crew.
    - else:
        Director Magnus Netherton: The Critical Mass watch.
    }
}
{ n < 2:
    ~ n = n + 1
    Director Magnus Netherton: The order-book watch.
}
{ n < 2:
    Director Magnus Netherton: Our tap on Zero Day's brokers.
}
->->

// ===========================================
// The end for him (MC §6.6; FA §4.1 step 5). points_landed is derived here.
// The cold choice is always last, and "Lower the weapon." removes it.
// ===========================================
=== his_end ===
{ tess_reaching:
    -> reach
}
~ points_landed = landed_count()
// Dialogue R1 m10: a reopen after the opening beat goes straight back to the choice.
{ tess_end_said:
    Dr Adrian Tesseract: Well, Agent?
    ~ tess_menu = true
    { points_landed >= 2:
        -> end_menu_standing
    - else:
        -> end_menu_seated
    }
}
~ tess_end_said = true
{ join_step >= 2:
    Dr Adrian Tesseract: You held your hand out for it. I won't forget that.
}
{ points_landed >= 2:
    Narrator: He stands, slowly, and holds his hands out from his sides. They're empty.
    Dr Adrian Tesseract: Ask me, then.
    Director Magnus Netherton: If he cooperates, there is no trial. He gives us cells, and nobody hears his speech. Arrest him, and he makes it in open court.
    ~ tess_menu = true
    -> end_menu_standing
- else:
    Dr Adrian Tesseract: Arrest me, then.
    ~ tess_menu = true
    -> end_menu_seated
}

=== end_menu_standing ===
{ release_fired and not tess_fired_said: -> first_city_gone }
{ tess_menu:
    ~ tess_menu = false
- else:
    -> core_router
}
+ [Then cooperate. All of it. #ending_check]
    ~ media_story_ran = m07_completed and m07_team_assignment != "fracture"
    ~ ending = "surrender"
    -> ending_surrender
+ [No deal. You're under arrest. #ending_check]
    ~ media_story_ran = m07_completed and m07_team_assignment != "fracture"
    ~ ending = "arrest"
    -> ending_arrest
+ { not cold_lowered } [Shoot him where he stands.]
    -> cold_warning

=== end_menu_seated ===
{ release_fired and not tess_fired_said: -> first_city_gone }
{ tess_menu:
    ~ tess_menu = false
- else:
    -> core_router
}
// F3 (playtest 16 Dec): the one ending warning for this path comes here, before the
// reach scene starts. Fire, Hold fire and Brace inside it carry no check.
+ [You're under arrest. #ending_check]
    -> reach
+ { not cold_lowered } [Shoot him where he sits.]
    -> cold_warning

// Fewer than two points: the dangerous moment. His hand goes for the room purge
// key. The visible ten seconds are a display-only timer (purge_reach); the hidden
// purge_disarm sets purge_disarmed at 5 s, which clears the count. The first pass sets
// tess_reaching; a reopen says "Ten seconds, Agent. Decide." or, after the disarm,
// "Well, Agent?".
=== reach ===
{
- tess_reaching and purge_disarmed:
    Dr Adrian Tesseract: Well, Agent?
- tess_reaching:
    Dr Adrian Tesseract: Ten seconds, Agent. Decide.
- else:
    // PX m10 core: both purge timers start on tess_reaching, so it is set only after HaX's line
    // is passed: her cut (5 s) can never come before the player has read that she is on it.
    Narrator: His hand goes under the console to a second key. One turn, and this room seals and purges, with you in it.
    agent_0x99: I'm on the purge controls. Keep your gun on him. Don't stand down till I say it's off.
    ~ tess_reaching = true
    Dr Adrian Tesseract: You have ten seconds.
}
- (choose)
+ [Fire.]
    // R4 M3: once HaX has the purge off he is no threat, so Fire is an execution.
    { purge_disarmed:
        ~ media_story_ran = true
        ~ ending = "executed"
        -> reach_executed
    }
    ~ media_story_ran = m07_completed and m07_team_assignment != "fracture"
    ~ ending = "lethal"
    -> ending_lethal
// PX m10 core: the label says why to hold while the purge is live. Both labels run the same test
// on the pick, so a disarm that lands while the menu is up still gives the right ending.
+ { not purge_disarmed } [Hold fire. (Give HaX time to cut the purge.)]
    -> reach_hold_pick
+ { purge_disarmed } [Hold fire.]
    -> reach_hold_pick

// R4 M1: Hold fire is what HaX asked for (gun still on him, finger off the trigger).
=== reach_hold_pick ===
{ not purge_disarmed:
    -> reach_hold
}
~ fire_held = true
~ media_story_ran = m07_completed and m07_team_assignment != "fracture"
~ ending = "arrest"
-> ending_arrest

// U19: the purge_disarmed mapping jumps the open chat here.
=== reach_purge_off ===
{ ending != "" or not tess_reaching:
    -> core_router
}
agent_0x99: I've cut the purge. He can't hurt anyone now. Take him in.
-> reach.choose

// R4 M1: Hold fire before the purge is off. The gun stays on him, HaX gets the purge off, arrest.
=== reach_hold ===
~ fire_held = true
~ media_story_ran = m07_completed and m07_team_assignment != "fracture"
~ ending = "arrest"
Narrator: You keep the gun on him and your finger off the trigger. His hand stays on the key.
agent_0x99: I've cut the purge. He can't seal the room.
-> ending_arrest

// R4 M3: Fire after HaX said the purge is off. He was no longer a threat.
=== reach_executed ===
Narrator: He lets go of the dead key. His hands are empty.
-> ending_executed

// MC §6.6 steps 2-4, word for word.
=== cold_warning ===
Narrator: His hands are empty and in plain sight. He isn't moving. If you fire now, it's an execution, and HaX is on the line.
+ [Do it. #ending_check]
    ~ media_story_ran = true
    ~ ending = "executed"
    -> ending_executed
+ [Lower the weapon.]
    ~ cold_lowered = true
    Narrator: You lower it. He hasn't moved.
    { points_landed >= 2:
        ~ tess_menu = true
        -> end_menu_standing
    - else:
        ~ tess_menu = true
        -> end_menu_seated
    }

// ===========================================
// The endings' own beats at the core (FA §4.5-4.6; MC §8). Each ends the
// conversation; nothing here completes a task or opens a closing scene.
// ===========================================
=== ending_arrest ===
{ fire_held:
    agent_0x99: That's it. He's done. #delivery: a breath out before the last sentence, relief
    Narrator: He takes his hand off the key and looks at it.
    Dr Adrian Tesseract: Ninety-nine.
    Dr Adrian Tesseract: I wanted to see if you'd shoot. #delivery: after a pause, conceding, quieter
    Narrator: Then he holds out his wrists.
- else:
    Narrator: He holds out his wrists before anyone asks.
    Dr Adrian Tesseract: A courtroom, then. I'm ready.
}
~ tess_quiet = true
#exit_conversation
-> parked

=== ending_surrender ===
Narrator: He sits down at the bunker's terminal and types the cells' contact protocol himself, without hurrying.
Dr Adrian Tesseract: They never knew who I was. They'll work out who you are by Thursday. Be careful.
~ tess_quiet = true
#exit_conversation
-> parked

=== ending_lethal ===
Narrator: His hand is on the purge key. You fire. He falls against the console before it turns.
agent_0x99: I was a second behind you. Log it. I'll sign under you.
~ tess_quiet = true
#exit_conversation
-> parked

=== ending_executed ===
Narrator: He is still looking at you when you fire.
Narrator: The line stays silent for a long time.
agent_0x99: 0x00.
{ quintero_wounded or quintero_ko or officer_out == "quintero":
    Narrator: Two of the van team come in from the lock. One of them takes the weapon out of your hand. Nobody speaks.
- else:
    Narrator: Quintero comes in from the lock and takes the weapon out of your hand. She doesn't say a word.
}
~ tess_quiet = true
#exit_conversation
-> parked

// Scorched Earth: his own dead-man purge (FA §4.5). On taken
// nobody propped the service door, so he goes his own way. SR minor 11: on
// taken only; on double_crossed she came in by that door.
=== ending_scorched ===
Narrator: The wipe goes through. Then the room goes: the lights die, the suppression dumps, and somewhere behind the walls the blast doors start to cycle.
{ m09_recruiter_offer == "taken":
    Narrator: When the emergency lights come up, his chair is empty, and a panel nobody had found stands open. On the console, a card in his handwriting: 'Afterwards, then.'
- else:
    Narrator: When the emergency lights come up, his chair is empty, and the service door is open. On the console, a card in his handwriting: 'Afterwards, then.'
}
agent_0x99: Out, 0x00. The team's at the lock. Follow their torches.
~ tess_quiet = true
#exit_conversation
-> parked

=== join_end ===
Narrator: Every screen in the room changes to the same word. RELEASED.
Narrator: He takes his coat from the back of his chair and holds the service door for you.
~ tess_quiet = true
#exit_conversation
-> parked

// Router step 11: a re-talk after the ending. One fixed line per ending; the
// dead and the gone get none.
=== after_end ===
{
- ending == "arrest":
    Dr Adrian Tesseract: I'll see you in court, Agent.
- ending == "surrender":
    Dr Adrian Tesseract: Thursday, Agent. Remember.
- ending == "lethal" or ending == "executed":
    Narrator: He hasn't moved since.
- ending == "joined":
    Dr Adrian Tesseract: After you, Agent.
}
~ tess_quiet = true
#exit_conversation
-> parked
