// Captain Abena Owusu: skeleton stub. Wording is rewritten later; keep the conditions and tags.

VAR cap_range_told = false
VAR cap_card_given = false

=== start ===
{ cap_range_told: -> hub }
#set_global:cap_range_told:true
~ cap_range_told = true
Captain: There's at least one of them aboard. Not more than three, or they'd have the ship already.
-> hub

=== hub ===
+ {cap_range_told and not cap_card_given} [I need to get into the ship's systems.] -> card
+ [What if I'm sure about someone?]
    Captain: If you're sure someone's one of them, put them down. Kit will see they stay down.
    -> hub
+ [What if I trust someone?]
    Captain: If you trust someone, do what they ask and hand it to them. That's you vouching for them.
    -> hub
+ [How do I finish?]
    Captain: When you've done what you can, sign off the night's log by the chart table. That ends it.
    -> hub
+ [I'll get started.]
    #exit_conversation
    Captain: Go carefully.
    -> hub

=== card ===
~ cap_card_given = true
#give_item:keycard:master_card
#give_item:notes:captain_login
Captain: Take my master card. The ship login is on this note.
-> hub
