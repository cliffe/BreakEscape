// Ross Garside. Two records share this story and one voice block: ross_garside_intro
// (training_room) and ross_garside (open_plan). Every line carries the "Ross Garside:" prefix.
VAR ca16_w1_placed = false
VAR hub_quiet = false

=== start ===
-> hub

=== hub ===
{ ca16_w1_placed: -> leaving }
{ hub_quiet:
    ~ hub_quiet = false
- else:
    Ross Garside: Can't stop long. HR at four, then that's me. #delivery: friendly, a little flat, north-east England
}
* [How's the last week going?]
    Ross Garside: Strange. Twelve years of work, and you hand it over in an afternoon. #delivery: wry, quiet
    ~ hub_quiet = true
    -> hub
+ [See you, Ross.]
    Ross Garside: Look after yourself. #delivery: warm, brief
    ~ hub_quiet = true
    #exit_conversation
    -> hub

=== leaving ===
Ross Garside: Look after yourself. #delivery: warm, brief
#exit_conversation
-> DONE
