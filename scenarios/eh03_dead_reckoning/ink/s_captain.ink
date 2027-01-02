// Captain Abena Owusu. Keep the conditions and tags on the card choice.

VAR cap_range_told = false
VAR cap_card_given = false
// Synced: the log is signed, so her advice about tonight is over
VAR pq_last_bell = false
// Mission globals: Kit has told the player about her key cabinet, or that it needs her say-so; Kit's key handed over.
VAR s_phone_captain_cabinet = false
VAR s_phone_captain_sayso = false
VAR kit_key_given = false
// Goodbye said once (GB2 pattern d): 0 nothing; 1 wordless goodbye just said; 2 next visit opens with a return line.
VAR back = 0
// Favour (FB3), synced: Dev's course set on the autopilot (done), and put back at an innocent hand-in (fixed).
VAR s_fav_dev_done = false
VAR s_fav_dev_fixed = false
// Each heading remark once. The "back on my line" remark only follows the "off my line" one.
VAR cap_heading_off_said = false
VAR cap_heading_fixed_said = false
// Favour (FB3), synced: Conor's radio moved off sixteen (done), and put back at an innocent hand-in (fixed).
VAR s_fav_conor_done = false
VAR s_fav_conor_fixed = false
// Each radio remark once. The "talking again" remark only follows the "gone quiet" one.
VAR cap_radio_quiet_said = false
VAR cap_radio_fixed_said = false

=== start ===
{ cap_range_told: -> hub }
#set_global:cap_range_told:true
~ cap_range_told = true
Captain: You're the one the handler sent. Good. I can't ask my own crew, so it's down to you.
-> hub

=== hub ===
// A wordless goodbye passing through says nothing, the heading remarks included.
~ temp passing = back == 1
{
- pq_last_bell:
    ~ back = 0
    Captain: So the log's signed. Good luck out there.
- back == 2:
    ~ back = 0
    Captain: {&What do you need?|I've a ship to run. Be quick.|You're back. Well?}
- back == 1:
    ~ back = 2
}
// Favour (FB3): after the greeting, once per state, while tonight's advice still stands.
{ not passing and not pq_last_bell:
    {
    - s_fav_dev_fixed and cap_heading_off_said and not cap_heading_fixed_said:
        ~ cap_heading_fixed_said = true
        Captain: We're back on my line. Good.
    - s_fav_dev_done and not s_fav_dev_fixed and not cap_heading_off_said:
        ~ cap_heading_off_said = true
        Captain: We're two degrees off my line. The autopilot says it's holding, and nobody can tell me why.
    - s_fav_conor_fixed and cap_radio_quiet_said and not cap_radio_fixed_said:
        ~ cap_radio_fixed_said = true
        Captain: The radio's talking again. Coastguard says the wind's getting up.
    - s_fav_conor_done and not s_fav_conor_fixed and not cap_radio_quiet_said:
        ~ cap_radio_quiet_said = true
        Captain: The radio's gone quiet. Not a word from the coastguard all night.
    }
}
-> topics

= topics
* {cap_range_told and not cap_card_given and not pq_last_bell} [I'll need to get into the ship's systems. #kind:ask] -> card
// The key cabinet: heard of it from Kit or asked her on the phone. Meeting her already counts as her say-so for Kit.
* {(s_phone_captain_cabinet or s_phone_captain_sayso) and not kit_key_given and not pq_last_bell} [Could I look in your key cabinet? #kind:ask]
    Captain: Yes. You've asked me to my face, so that will do. Kit has the key. Say I sent you.
    -> hub
* {not pq_last_bell} [What if I'm sure about someone? #kind:ask]
    #set_global:cap_kit_keeps_told:true
    Captain: When you're sure someone's one of them, punch them. You'll be asked to confirm first, and Kit will see they stay down.
    -> hub
* {not pq_last_bell} [What if I trust someone? #kind:ask]
    Captain: If you trust someone, do their job for them, then tell them it's done. That's you vouching for them.
    -> hub
* {not pq_last_bell} [How do I finish? #kind:ask]
    Captain: When you've done what you can, sign off the night's log by the chart table. That ends it.
    -> hub
+ [I'll get on with it. #kind:leave]
    ~ back = 2
    #exit_conversation
    Captain: Come back if you need me. I'll be here.
    -> hub

// Play A item 3: she sees the player picking her glass case (a once-only lockpick_used_in_view catch). Back to start on
// the next talk, so a player who has not met her yet still gets her first words and cap_range_told.
=== caught_case ===
#exit_conversation
Captain: That's my case. Leave it be. Its key is in my key cabinet, and Kit keeps the key to that.
-> start

=== card ===
~ cap_card_given = true
#give_item:keycard:master_card
#give_item:notes:captain_login
Captain: Take my master card. It opens engine control.
Captain: The ship login's on this note. It works on the bridge and engine PCs.
#give_item:bluetooth_scanner:cap_bt_scanner
Captain: And this scanner. Switch it on beside a Bluetooth padlock, then tap the padlock.
-> hub
