// ===========================================
// m09 Digital Archaeology: Margaret Sorensen at the cage door (person-chat)
// Group B, B5. CONTRACT.md §3.3. Recruited Victoria's route only.
// NPC id: sorensen_door (hidden). Knot `door`, opened by her
// room_entered:restricted_cage mapping (cage_opened && !hatch_talked &&
// !bin_chosen, onceOnly). Sets no hatch_talked.
// The recognition and HaX's bin lines are B3's strings, character for
// character (m09_sorensen_hatch.ink); change both together. One exception
// (R2 B-R2-05): nobody claimed the lease-holder on this route, so her line
// after the recognition is her own. And the player never saw the hatch here,
// so HaX's first bin line opens "One bin is…" (R2 follow-up).
// Stage 8 ruling 1 (m09-R M-02, option a): the default bin reaches the
// notepad on every route. "[Walk past her.]" pulls the file nearest the gate,
// Derek's, through in passing, and she tips the other (P40a: the player takes
// every bin; she only reacts). Knot `handover` is the hatch route's
// default: a second mapping on room_entered:restricted_cage with
// cage_opened && hatch_talked && !bin_chosen, onceOnly, opens it on the first
// cage entry when no hatch button was pressed. One beat, no choice: the player
// pulls Derek's file clear; her reply says the other bin went in while the
// player was at the gate.
// ===========================================

INCLUDE m09_carryover_vars.ink

// Scenario globals (CONTRACT §5.3).
VAR bin_chosen = false
VAR cage_bin = ""

=== door ===
Narrator: Sorensen looks up from the feed table as the gate swings open.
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
Margaret Sorensen: You came in by the maintenance code, not my hatch. You're the one the Architect writes about.
-> placed

// Blind m09 m4: same beat as the hatch (m09_sorensen_hatch.ink); change both together.
=== placed ===
+ [The Architect writes about me?]
    Margaret Sorensen: In some detail. I read it before I stamp it.
    -> after_placed
+ [Then you know who I am.]
    Margaret Sorensen: I know what's on the page. The rest is paperwork.
    -> after_placed

=== after_placed ===
// Without m01 the player has never met Derek, so say who he is (r109 to r111). The hatch and the door match.
{m01_completed:
    agent_0x99: One bin is Derek Lawson's file, written up by whoever ran him. It's the only place anyone wrote down why he did what he did.
- else:
    agent_0x99: One bin is Derek Lawson's file. We arrested him for planning a panic that would have killed people. That file's the only place that says why.
}
{m08_nightshade_tidied:
    agent_0x99: The other's what Nightshade cleared from his locker. His own words on what he took. One of them's ash in a minute.
- else:
    agent_0x99: The other's the Social Fabric letters. Last one's about Teresa Villanueva, a union rep in Butte. They're about to ruin her. One of them's ash in a minute.
}
+ [Pull Derek's file through.]
    #give_item:notes:derek_file
    #set_global:cage_bin:derek_file
    #set_global:bin_chosen:true
    Margaret Sorensen: Put that down.
    Narrator: You keep hold of it.
    Margaret Sorensen: Then take it. He'd want to be read.
    Narrator: She tips the other bin into the feed without looking at it.
    -> box_warning
+ {not m08_nightshade_tidied} [Pull the letters through.]
    #give_item:notes:letters
    #set_global:cage_bin:letters
    #set_global:bin_chosen:true
    Margaret Sorensen: Put that down.
    Narrator: You keep hold of them.
    Margaret Sorensen: Then take them. You'd rather save someone who's still walking around.
    Narrator: She tips Derek Lawson's file into the feed.
    agent_0x99: Our US liaison's ringing Butte. She'll hear it from us first.
    -> box_warning
+ {m08_nightshade_tidied} [Pull Nightshade's copy through.]
    #give_item:notes:nightshade_copy
    #set_global:cage_bin:nightshade_copy
    #set_global:bin_chosen:true
    Margaret Sorensen: Put that down.
    Narrator: You keep hold of it.
    Margaret Sorensen: Then take it. His own words. He always did write a careful note.
    Narrator: She tips Derek Lawson's file into the feed.
    agent_0x99: So that's what he had time to clear.
    -> box_warning
+ [Walk past her.]
    #give_item:notes:derek_file
    #set_global:cage_bin:derek_file
    #set_global:bin_chosen:true
    Narrator: Derek Lawson's file is on top of the nearer bin. You pull it through as you pass.
    Margaret Sorensen: Put that down.
    Narrator: You don't.
    Margaret Sorensen: Then take that one. The other's going in.
    Narrator: She tips the other bin into the feed without looking at it.
    -> box_warning

=== handover ===
// Hatch route, cage opened with no bin chosen (see header). Same three tags
// as B3's Derek button, so the default matches a chosen derek_file.
#give_item:notes:derek_file
#set_global:cage_bin:derek_file
#set_global:bin_chosen:true
Narrator: One bin by the feed is already empty. Derek Lawson's file is still in the other. You pull it clear before she reaches it.
Margaret Sorensen: Put that down.
Narrator: You keep hold of it.
Margaret Sorensen: Then take it. You should have chosen at the hatch.
-> box_warning

=== box_warning ===
// This chat opens over HaX's texts about the box, and the second is dropped
// before it is drawn (overlap play, 23 Dec), so she says it here, before the
// player can reach the cabinet. Every way out of this conversation ends here.
agent_0x99: That box behind Sorensen is the legacy files. Go for the cabinet or leave the cage, and she'll shred it.
#exit_conversation
-> DONE
