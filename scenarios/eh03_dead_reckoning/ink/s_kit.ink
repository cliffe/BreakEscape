// Kit Barlow, bosun. Keep the conditions and tags on the key choice.

VAR kit_asked_cabins = false
VAR kit_key_given = false
VAR kit_picks_told = false
VAR kit_met = false
// Goodbye said once (GB2 pattern d): 0 nothing; 1 wordless goodbye just said; 2 next visit opens with a return line.
VAR back = 0
// Scenario globals (synced): the captain's first talk, and a card copier in hand (con artist, or found).
VAR cap_range_told = false
// Synced scenario global: the captain has said Kit will keep anyone the player puts down (s_captain.ink).
VAR cap_kit_keeps_told = false
VAR s_has_copier = false
VAR kit_card_copied = false
// Start screens: the Con Artist asks in the captain's name. No choice after the last bell.
VAR s_role_con_artist = false
VAR pq_finale = false
// Favour (FB3, mission globals): Luis's pail went over the side (done); at an innocent hand-in he sent Kit back (fixed).
VAR s_fav_luis_done = false
VAR s_fav_luis_fixed = false
// Each of the two stern-light lines is said once.
VAR kit_clear_said = false
VAR kit_back_said = false
// Favour (FB3, mission globals): Beatrix's photo with the ship's position went up (done); she took it down (fixed);
// a cultist Beatrix got her keepsake and the boat astern closes in (boat_close). Each boat line is said once.
VAR s_fav_beatrix_done = false
VAR s_fav_beatrix_fixed = false
VAR s_fav_boat_close = false
VAR kit_boat_said = false
VAR kit_boat_close_said = false

=== start ===
{ kit_met: -> hub }
~ kit_met = true
Kit: All right? Kit Barlow, bosun. I'm meant to be checking the lashings before the weather turns.
-> hub

=== hub ===
{
- back == 2:
    ~ back = 0
    Kit: {&Back again?|Need something?|What can I do for you?}
- back == 1:
    ~ back = 2
}
// Luis's pail: the stern light is out until an innocent Luis sends him back to it. Each line once.
{
- s_fav_luis_fixed and not kit_back_said:
    ~ kit_back_said = true
    Kit: Luis says no more scraps over the side. I've been out and got the stern light going again.
- s_fav_luis_done and not s_fav_luis_fixed and not kit_clear_said:
    ~ kit_clear_said = true
    Kit: Something came up in the wake, and now the stern light's out. I'm not going near that rail.
}
// Beatrix's post: a boat astern while the post is up. Each line once.
{
// SL1: only a post that really went up brings the boat.
- s_fav_boat_close and s_fav_beatrix_done and not s_fav_beatrix_fixed and not kit_boat_close_said:
    ~ kit_boat_close_said = true
    ~ kit_boat_said = true
    Kit: That boat's near enough to hear now. Still no lights.
- s_fav_beatrix_done and not s_fav_beatrix_fixed and not s_fav_boat_close and not kit_boat_said:
    ~ kit_boat_said = true
    Kit: That boat's still astern. No lights, and it's matching our speed.
}
* {not kit_asked_cabins} [Do you keep an eye on the cabins? #kind:ask] -> cabins
* {kit_asked_cabins and not kit_key_given and cap_range_told} [Can I look in the key cabinet? #kind:ask] -> key
+ {kit_asked_cabins and not cap_range_told} [Can I look in the key cabinet? #kind:ask]
    Kit: Not without the captain's say-so. Have a word with her first. She's in her cabin. #set_global:s_phone_captain_sayso:true
    -> hub
+ {s_has_copier and not kit_card_copied} [Can I see your key card a second? #kind:tech] -> copy_card
* {s_role_con_artist and not pq_finale} [Captain Owusu wants a count of the spares. What's the locker code? #kind:trick]
    Kit: Fine by me. The spares locker's in the radio room. I'll write the code down.
    #give_item:notes:kit_spares_note
    Kit: There you go. Don't leave it lying about.
    -> hub
* {not kit_picks_told} [Have you got any lock picks? #kind:ask]
    ~ kit_picks_told = true
    Kit: Not any more. I lent my set out last trip and never saw it again. #set_global:s_phone_kit_picks:true
    -> hub
* {cap_kit_keeps_told} [The captain says you'll keep anyone I put down. #kind:say]
    Kit: That's right. You put them down, I'll lock them in and sit on the door.
    -> hub
+ [See you later. #kind:leave]
    ~ back = 2
    #exit_conversation
    Kit: Right you are. Lashings won't check themselves.
    -> hub

=== cabins ===
#set_global:kit_asked_cabins:true
~ kit_asked_cabins = true
Kit: I go through every cabin each morning. Anything that shouldn't be aboard goes in the captain's key cabinet. #set_global:s_phone_captain_cabinet:true
-> hub

=== key ===
#set_global:kit_key_given:true
~ kit_key_given = true
#give_item:key:cabinet_key
Kit: Here's my key to it. Look all you like, then lock it again.
-> hub

// Kits: the card copier's use (con artist, or anyone who found one). Kit's card opens the engine room only.
=== copy_card ===
{ kit_card_copied:
    Kit: You've already copied it. Engine room only, remember.
    -> hub
}
Kit: My card? Sure. It only does the engine room, mind.
#clone_keycard:SHIP-ENG-02
-> hub
