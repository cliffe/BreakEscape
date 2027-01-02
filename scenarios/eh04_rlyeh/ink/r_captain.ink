// Captain Abena Owusu, in her cabin. Teaches the calls; gives her key, the safe PIN and the
// bridge login on gated choices. Keep the conditions and tags on those choices.

VAR cap_rules_told = false
VAR cap_asked_night = false
VAR cap_asked_engine = false
VAR cap_key_given = false
VAR cap_pin_given = false
VAR cap_login_given = false
VAR cap_met = false
VAR back = 0      // 0 nothing; 2 next visit opens with a return line
// FB4 favour (Ingrid's doing): the player tells her Ingrid can keep the watch alone. She lies down in her cabin
// and stays there, so she is found here for everything else. Same in every deal.
VAR solheim_doing_yes = false
VAR solheim_doing_done = false
VAR cap_woken = false

=== start ===
{ not cap_met:
    ~ cap_met = true
    Captain Abena Owusu: You're the handler's investigator. Sit if you like. I can't, with this leg.
    Captain Abena Owusu: I need five people at their posts to get us off this mud, and I can't trust any of them. #complete_task:r_talk_captain
    -> hub
}
{ solheim_doing_done and not cap_woken:
    ~ cap_woken = true
    ~ back = 0
    Captain Abena Owusu: Couldn't sleep anyway. What is it?
    -> hub
}
{ back == 0 and cap_rules_told:
    Captain Abena Owusu: Knock out the ones you're sure of. Help the rest if you like. Then the muster.
}
-> hub

// Every topic used: only the goodbye is left, so she says what to do instead of asking.
=== function cap_spent() ===
~ return cap_rules_told and cap_asked_night and cap_key_given and cap_asked_engine and cap_pin_given and cap_login_given

=== hub ===
{
- back == 2 and cap_spent():
    ~ back = 0
    Captain Abena Owusu: Knock out the ones you're sure of, help the rest if you like, then call the muster from the bridge.
- back == 2:
    ~ back = 0
    Captain Abena Owusu: {&Yes, what is it?|Keep it short. The leg's bad.|Sit if you like. What do you need?}
- back == 1:
    ~ back = 2
}
-> topics

= topics
* {not cap_rules_told} [What do you need me to do? #kind:ask] -> rules
* {not cap_asked_night} [What happened last night? #kind:ask] -> night
* {cap_asked_night and not cap_key_given} [Can I have the lifejacket locker key? #kind:ask] -> key
* {not cap_asked_engine} [What's wrong with the engine? #kind:ask] -> engine
* {cap_asked_engine and not cap_pin_given} [Can I see the copy in your safe? #kind:ask] -> pin
* {cap_asked_engine and not cap_login_given} [Can I get into the bridge PC? #kind:ask] -> login
+ {solheim_doing_yes and not solheim_doing_done} [Ingrid says she can keep the watch alone. Get some sleep. #kind:say] -> ingrid_watch
+ [That's all for now. #kind:leave]
    ~ back = 2
    Captain Abena Owusu: I'll be here. #exit_conversation
    -> hub

=== rules ===
#set_global:cap_rules_told:true
~ cap_rules_told = true
Captain Abena Owusu: If you're sure someone's one of them, punch them, then confirm. They'll fight.
Captain Abena Owusu: If you trust someone, do their job for them, then tell them it's done. That's you vouching for them.
Captain Abena Owusu: When you've done what you can, call the muster from the bridge. That ends it.
-> hub

=== night ===
#set_global:cap_asked_night:true
~ cap_asked_night = true
Captain Abena Owusu: The sea floor came up under us in the dark. I fell down the bridge ladder when she hit.
Captain Abena Owusu: I put my master card in the lifejacket locker, ready to abandon ship. It opens the engine room.
-> hub

=== key ===
#set_global:cap_key_given:true
~ cap_key_given = true
#give_item:key:captain_key
Captain Abena Owusu: Here. The locker's on the open deck.
-> hub

=== engine ===
#set_global:cap_asked_engine:true
~ cap_asked_engine = true
Captain Abena Owusu: Someone changed the engine settings this morning. Everyone uses the same login, so the log can't say who.
Captain Abena Owusu: My signed-off copy of the settings is in my safe. The morning's mail is on the bridge PC.
-> hub

=== pin ===
#set_global:cap_pin_given:true
~ cap_pin_given = true
#give_item:notes:safe_pin_note
Captain Abena Owusu: The PIN's on that. Don't leave it lying about.
-> hub

=== login ===
#set_global:cap_login_given:true
~ cap_login_given = true
#give_item:notes:bridge_login_note
Captain Abena Owusu: That's Ingrid's login for the bridge PC. Keep it to yourself.
-> hub

// FB4: Ingrid's favour. The player can still back out here; the topic stays until it's done.
=== ingrid_watch ===
Captain Abena Owusu: She's sure? I've been awake since we hit, I'll admit.
+ [She's sure. Go and sleep. #kind:help] -> ingrid_watch_yes
+ [Actually, stay up a while. #kind:say]
    Captain Abena Owusu: Right. I'll stay up, then.
    -> hub

=== ingrid_watch_yes ===
#set_global:solheim_doing_done:true
~ solheim_doing_done = true
~ cap_woken = false
Captain Abena Owusu: If Ingrid says so. I'll lie down here. Knock if you need me.
Narrator: The captain turns down her lamp and lies down on her bunk. Through the wall, the bridge goes quiet.
-> hub
