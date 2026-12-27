// Captain Abena Owusu: skeleton stub. Wording is rewritten later (C4); keep the conditions and tags.

VAR cap_rules_told = false
VAR cap_asked_night = false
VAR cap_asked_engine = false
VAR cap_key_given = false
VAR cap_pin_given = false
VAR cap_login_given = false

=== start ===
Captain: You're the one HaX sent. Good.
-> hub

=== hub ===
+ {not cap_rules_told} [What do you need me to do?] -> rules
+ {not cap_asked_night} [What happened last night?] -> night
+ {cap_asked_night and not cap_key_given} [Can I see the lifejacket locker?] -> key
+ {not cap_asked_engine} [Who has been in the engine room?] -> engine
+ {cap_asked_engine and not cap_pin_given} [Can I check your safe?] -> pin
+ {cap_asked_engine and not cap_login_given} [Can I use the bridge PC?] -> login
+ [That's all for now.]
    #exit_conversation
    Captain: I'll be here.
    -> hub

=== rules ===
#set_global:cap_rules_told:true
~ cap_rules_told = true
Captain: Find the ones who answer to that island and put them down. Leave the rest alone.
Captain: When you're done, sound the muster on the bridge.
-> hub

=== night ===
#set_global:cap_asked_night:true
~ cap_asked_night = true
Captain: Someone was in the lifejacket locker in the night. I keep the key.
-> hub

=== key ===
#set_global:cap_key_given:true
~ cap_key_given = true
#give_item:key:captain_key
Captain: Take it. Bring it back.
-> hub

=== engine ===
#set_global:cap_asked_engine:true
~ cap_asked_engine = true
Captain: The engine room logs every card. The records are on the bridge PC, and copies are in my safe.
-> hub

=== pin ===
#set_global:cap_pin_given:true
~ cap_pin_given = true
#give_item:notes:safe_pin_note
Captain: Here's the PIN.
-> hub

=== login ===
#set_global:cap_login_given:true
~ cap_login_given = true
#give_item:notes:bridge_login_note
Captain: Here's the login.
-> hub
