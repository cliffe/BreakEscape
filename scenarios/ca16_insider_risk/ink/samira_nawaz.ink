// Samira Nawaz, account handler. Seen, not questioned: one kind choice, no suspicion choice.
VAR ca16_samira_asked = false
VAR hub_quiet = false

=== start ===
-> hub

=== hub ===
{ hub_quiet:
    ~ hub_quiet = false
- else:
    { ca16_samira_asked:
        Samira Nawaz: Thanks again. I'm all right. #delivery: tired, warm
    - else:
        Samira Nawaz: Hi. #delivery: tired, polite
    }
}
* [Ask how her week is going]
    ~ ca16_samira_asked = true
    Samira Nawaz: Bit of a week. Thanks for asking. #delivery: tired, touched
    ~ hub_quiet = true
    -> hub
+ [Leave her to it.]
    ~ hub_quiet = true
    #exit_conversation
    -> hub
