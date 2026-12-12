// ================================================
// Awareness core_00, first-play brief: Anjali Rao (person, Training Room)
// Quayholt's information security analyst, 30s, Indian, moved from Bengaluru; she receives the
// reports (BRAND_SET.md, E3/E5). Placeholder sprite until PixelLab.
// One welcome line; the kiosk runs the brief. The NPC record carries the mapping that completes
// the task when episode_core_00_first_play_done changes (ENG-10, 11 Part A), so the ink only reads
// that global. No defend set: this is a brief-only episode, nothing is scored.
// Resting point is the hub (m03 hub_quiet pattern): the goodbye parks there quietly, and a re-talk
// re-enters it and says the line that fits the moment.
// The wiring agent moves this to scenarios/ca00_first_play/ink/anjali_rao.ink and
// compiles it; storyPath on the host NPC points at the compiled anjali_rao.json, currentKnot start.
// ================================================

VAR episode_core_00_first_play_done = false
VAR hub_quiet = false
VAR greeted = false
VAR osint_done = false

=== start ===
-> hub

=== hub ===
{ hub_quiet:
    ~ hub_quiet = false
- else:
    { episode_core_00_first_play_done:
        { osint_done:
            Anjali Rao: Unsettling, isn't it? None of it was secret, but it's enough to fake a message from her. That's why we check before acting. You're all set. Go on, finish when you're ready. #set_global:wrap_heard:true
        - else:
            Anjali Rao: One last thing. Have a look at the training terminal on the table. I've pulled up a colleague's posts, so you can see what a stranger could piece together.
        }
    - else:
        { greeted:
            Anjali Rao: Take your time. The kiosk is ready when you are.
        - else:
            Anjali Rao: Welcome. I'm Anjali, I look after security here. The kiosk has a quick brief, and the team here are friendly if you want to say hello first.
            ~ greeted = true
        }
    }
}
+ [Thanks, Anjali.]
    Anjali Rao: Any time.
    ~ hub_quiet = true
    #exit_conversation
    -> hub
+ [I'm a bit worried about getting it wrong.]
    Anjali Rao: Nothing here is real and none of it counts against you. Make the wrong call, see what happens, that is what a training day is for.
    ~ hub_quiet = true
    #exit_conversation
    -> hub
