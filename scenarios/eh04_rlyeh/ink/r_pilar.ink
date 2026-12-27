// Pilar Ocampo, the Skerry's bosun, at the brig. Gives the bag key ring and the incident locker
// key on gated choices. Keep the conditions and tags on those choices.

VAR pilar_asked_bags = false
VAR pilar_asked_locker = false
VAR pilar_ring_given = false
VAR pilar_key_given = false
VAR pilar_met = false
VAR pilar_asked_five = false
VAR back = 0      // 0 nothing; 2 next visit opens with a return line

=== start ===
{ not pilar_met:
    ~ pilar_met = true
    Pilar Ocampo: Brig's empty. Keep it that way if you can.
}
-> hub

// Every topic used: only the goodbye is left, so she says so instead of asking.
=== function pilar_spent() ===
~ return pilar_asked_bags and pilar_ring_given and pilar_asked_locker and pilar_key_given and pilar_asked_five

=== hub ===
{
- back == 2 and pilar_spent():
    ~ back = 0
    Pilar Ocampo: Brig's still empty. That's all I've got for you.
- back == 2:
    ~ back = 0
    Pilar Ocampo: {&You're back.|Need something from the brig?|Brig's still empty. What is it?}
- back == 1:
    ~ back = 2
}
-> topics

= topics
* {not pilar_asked_bags} [Whose bags are those? #kind:ask] -> bags
* {pilar_asked_bags and not pilar_ring_given} [Can I have the bag keys? #kind:ask] -> ring
* {not pilar_asked_locker} [What's in the incident locker? #kind:ask] -> locker
* {pilar_asked_locker and not pilar_key_given} [Can I open the incident locker? #kind:ask] -> key
* [What do you make of the five? #kind:ask]
    ~ pilar_asked_five = true
    Pilar Ocampo: They're crew. I've eaten with all of them for a week. That's all I can tell you, and it's not much.
    -> hub
+ [Thanks. #kind:leave]
    ~ back = 2
    Pilar Ocampo: Mm-hm. #exit_conversation
    -> hub

=== bags ===
#set_global:pilar_asked_bags:true
~ pilar_asked_bags = true
Pilar Ocampo: The five brought their kit bags over the mud. I locked them in here, and I hold the keys.
-> hub

=== ring ===
#set_global:pilar_ring_given:true
~ pilar_ring_given = true
#give_item:key:bag_key_ring
Pilar Ocampo: All five are on that ring. Zip them up after.
-> hub

=== locker ===
#set_global:pilar_asked_locker:true
~ pilar_asked_locker = true
Pilar Ocampo: Whatever the captain locks away. She keeps her spare numbers on a card in there.
-> hub

=== key ===
#set_global:pilar_key_given:true
~ pilar_key_given = true
#give_item:key:incident_key
Pilar Ocampo: There. Put things back where you found them.
-> hub
