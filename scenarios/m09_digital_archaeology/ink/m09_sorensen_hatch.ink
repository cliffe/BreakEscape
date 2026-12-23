// ===========================================
// m09 Digital Archaeology: Margaret Sorensen at the hatch (person-chat)
// Group B, B3. CONTRACT.md §3.3. Beat 2.1 steps 1-5; MC §3.1.
// NPC id: sorensen_hatch (static sprite behind the counter). Entry knot: start.
// 66, county clerk twenty years. Unhurried, kind in tone, exact in content.
// US English. SAFETYNET can't arrest. She never says WREN's name.
// Her mapping hides her on cage_opened: nothing here runs after the gate.
// The recognition and HaX's bin lines are the same strings in B5
// (m09_sorensen_door.ink); change both together.
// ===========================================

INCLUDE m09_carryover_vars.ink

// Scenario globals (CONTRACT §5.3).
VAR hatch_talked = false
VAR bin_chosen = false
VAR cage_bin = ""
VAR ledger_read_heard = false
VAR hatch_asked_wren = false

// Ink-local.
VAR hatch_met = false
VAR hatch_leaned = false
VAR hatch_asked_run = false
VAR hatch_asked_kept = false
VAR hub_quiet = false
// Playtest R1 B-M1: the bin is chosen once; this local closes the buttons
// at once (the #set_global reaches the story too late for the next menu).
VAR bin_pulled = false
// Synced scenario global (confirm run): set by HaX on card_cloned for her
// card, so the clone option retires once a read is saved (it stays after a cancel).
VAR stacks_card_cloned = false
// Synced scenario global (dialogue R1 m9): the cover the player gave Noor.
VAR noor_cover = ""
VAR noor_told = false   // Synced scenario global (dialogue R2 m2)

=== start ===
{hatch_met: -> hub}
// Puzzle chains R7 m1: hatch_met and hatch_talked are set at the end of recognition,
// so an Esc and a reload before then replays the whole opening (and Victoria's
// route still gets the door scene).
// Full-route playtest #15: the auditor is her guess, made before the player
// speaks; a narrator beat says so.
// Dialogue R1 m9: a player who told Noor the truth gets that cover back.
{noor_cover == "safetynet":
    Narrator: She looks up before you can say who you are.
    // Dialogue R2 m2: a player who stopped Noor ringing out doesn't hear she rang.
    {noor_told:
        Margaret Sorensen: Noor went home without saying goodnight. She always says goodnight. SAFETYNET, then. There's a chair on your side.
    - else:
        Margaret Sorensen: Noor rang through. SAFETYNET, of course. There's a chair on your side.
    }
    -> recognition
}
// Blind playtest F5: the shredder cover told to Noor reaches her too.
{noor_cover == "contractor" and not noor_told:
    Narrator: She looks up before you can say who you are.
    Margaret Sorensen: Noor says you've come about my shredder. It has never jammed in eleven years. There's a chair on your side.
    -> opening_contractor
}
Narrator: She looks up before you can say who you are.
Margaret Sorensen: The lease-holder's auditor. Of course. There's a chair on your side.
Narrator: She stamps a box DESTROYED and slides it back toward the noise.
-> opening

// Puzzle chains R6 m2: the opening choices own their knot (like Noor's cover), so
// a reopen after an Esc here comes back to them and then recognition, not the hub.
=== opening ===
+ [That's right. They want tonight's run checked against the schedule.]
    Margaret Sorensen: Then you'll find it in order. I've never sent a box anywhere it wasn't due.
    -> recognition
+ [I'll stand.]
    Margaret Sorensen: As you like. Most people sit, in the end.
    -> recognition

=== opening_contractor ===
+ [Then you won't mind me looking at the feed.]
    Margaret Sorensen: Look all you like. Keep your sleeves clear of it.
    -> recognition
+ [I'll stand.]
    Margaret Sorensen: As you like. Most people sit, in the end.
    -> recognition

// Sorensen places the player (the scene's turn), then HaX names the bins
// right before the buttons (script edit B-04; B5 runs in the same order).
=== recognition ===
// B-1: one line per m01 value. On expose and surrender she gives the
// archivist's angle (what she filed, what it costs), so the beat isn't a
// third telling of Derek's file and the Reading's page 1 (W6-17).
{
- m01_final_choice == "fight":
    Margaret Sorensen: Viral Dynamics. You put a man on the floor after you'd already won. I filed that myself.
- m01_final_choice == "recruit":
    Margaret Sorensen: You offered Mr. Lawson a job. It's in your file, you know. "A recruiter's instinct."
- m01_final_choice == "expose":
    Margaret Sorensen: Viral Dynamics. I filed the press cuttings myself. Thirty-eight of them, and he asked to see every one.
- m01_final_choice == "surrender":
    Margaret Sorensen: Viral Dynamics. I still pay Mr. Lawson's lawyer, every month. It's the cheapest line in my book.
- m01_final_choice == "arrest" or m01_completed:
    Margaret Sorensen: Viral Dynamics. You handed Mr. Lawson to the police, and he kept his promise and said nothing. He was always good about promises.
- else:
    Margaret Sorensen: Your first days aren't in your file. Somebody in your outfit is careful with you.
}
// Dialogue R1 MJ-2: "the Architect", not "he" (which read as Derek Lawson).
{
- noor_cover == "safetynet":
    Margaret Sorensen: And you're the one the Architect writes about.
- noor_cover == "contractor" and not noor_told:
    Margaret Sorensen: You're not here for my shredder. You're the one the Architect writes about.
- else:
    Margaret Sorensen: You're not from the lease-holder. You're the one the Architect writes about.
}
-> placed

// Blind m09 m4: a short beat for the player to take in "the one the Architect writes about", before HaX reacts.
=== placed ===
+ [The Architect writes about me?]
    Margaret Sorensen: In some detail. I read it before I stamp it.
    -> after_placed
+ [Then you know who I am.]
    Margaret Sorensen: I know what's on the page. The rest is paperwork.
    -> after_placed

=== after_placed ===
#set_global:hatch_talked:true
// Without m01 the player has never met Derek, so say who he is (r109 to r111). The hatch and the door match.
{m01_completed:
    agent_0x99: Bin by the hatch is Derek Lawson's file, written up by whoever ran him. It's the only place anyone wrote down why he did what he did.
- else:
    agent_0x99: Bin by the hatch is Derek Lawson's file. His cell planned a panic that would have killed people. That's the only place anyone wrote down why he did it.
}
{m08_nightshade_tidied:
    agent_0x99: The other's what Nightshade cleared from his locker. His own words on what he took. One of them's ash in a minute.
- else:
    agent_0x99: The other's the Social Fabric letters. Last one's about Teresa Villanueva, a union rep in Butte. They're about to ruin her. One of them's ash in a minute.
}
~ hatch_met = true
-> back

=== back ===
~ hub_quiet = true
-> hub

=== hub ===
{not hub_quiet:
    {bin_chosen:
        Margaret Sorensen: You have your file. I have my boxes.
    - else:
        Margaret Sorensen: Take your time. The shredder won't.
    }
}
~ hub_quiet = false
// The bin choice (MC §3.1). Each button gives the file and tips the other.
+ {not bin_chosen and not bin_pulled} [Pull Derek's file through.]
    ~ bin_pulled = true
    #give_item:notes:derek_file
    #set_global:cage_bin:derek_file
    #set_global:bin_chosen:true
    Margaret Sorensen: Of course. He'd want to be read.
    Narrator: She passes the file through the hatch and tips the other bin into the feed without looking at it.
    -> back
+ {not bin_chosen and not bin_pulled and not m08_nightshade_tidied} [Pull the letters through.]
    ~ bin_pulled = true
    #give_item:notes:letters
    #set_global:cage_bin:letters
    #set_global:bin_chosen:true
    Margaret Sorensen: The letters. You'd rather save someone who's still walking around.
    Narrator: She passes them through the hatch and tips Derek Lawson's file into the feed.
    agent_0x99: Our US liaison's ringing Butte. She'll hear it from us first.
    -> back
+ {not bin_chosen and not bin_pulled and m08_nightshade_tidied} [Pull Nightshade's copy through.]
    ~ bin_pulled = true
    #give_item:notes:nightshade_copy
    #set_global:cage_bin:nightshade_copy
    #set_global:bin_chosen:true
    Margaret Sorensen: His own words. He always did write a careful note.
    Narrator: She passes it through the hatch and tips Derek Lawson's file into the feed.
    agent_0x99: So that's what he had time to clear.
    -> back
// Sticky, before and after the bin: her card is on a reel at her hip.
// Playtest R1 B-M2: the choice says what it is; she answers first, and the
// clone runs on a narrator beat. Sticky so a failed read can be retried.
+ {not stacks_card_cloned} [Lean on the counter, close to her card reel. Ask what's in tonight's run.]
    {hatch_leaned:
        Margaret Sorensen: Less than when you last asked. Careful of the ink. It doesn't come out of a cuff.
    - else:
        Margaret Sorensen: Series R, to the last box.
    }
    Narrator: You lean on the counter, nearer than you need to be. Her card reel is within easy reach of the cloner in your jacket.
    #clone_keycard:stacks_card
    Narrator: She goes on stamping.
    ~ hatch_leaned = true
    -> back
+ {bin_chosen and not hatch_asked_run} [How long have you run this counter?]
    ~ hatch_asked_run = true
    Margaret Sorensen: Long enough. Nobody ever asks me what I kept.
    -> back
+ {bin_chosen and hatch_asked_run and not hatch_asked_kept} [What did you keep?]
    ~ hatch_asked_kept = true
    Margaret Sorensen: A stamp, and every box that went in the feed, by number, in my head.
    -> back
+ {ledger_read_heard and not hatch_asked_wren} [Who's WREN?]
    #set_global:hatch_asked_wren:true
    ~ hatch_asked_wren = true
    Margaret Sorensen: I keep records. I don't read them aloud.
    -> back
+ [I'll leave you to it.]
    Margaret Sorensen: Watch the step on your way.
    #exit_conversation
    -> back
