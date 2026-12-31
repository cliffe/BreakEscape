// The Handler in person on the bridge: the opening only. Opens by itself at the start (timedConversation on
// handler_here, skipIfGlobal r_briefing_done). His record is hidden on the map (behavior.initiallyHidden) and never
// talkable; home knot `start` just closes. r_briefing_done is set on the last step only, so a reload part-way plays
// it all again. No choices.
// Lines use the id prefix `handler_here:` (shown as "Handler"): a plain "Handler:" matches the phone record's id first.
// Background stand-ins (art_holding room art) until conversation backgrounds exist; swap the paths here.
// Synced scenario global (also read by r_handler.ink)
VAR r_briefing_done = false
// Synced scenario global (also read by r_handler.ink)
VAR r_call_answered = false

=== start ===
#exit_conversation
-> DONE

=== opening ===
// Kits: r_call_answered lifts the hold on fights once this chat closes (t_r_hold_on_here_close), even closed early.
~ r_call_answered = true
Background[assets/art_holding/eh04c/room_eh04g_open_deck.png]:
Narrator[none]: SAFETYNET had you aboard the Orme, a cargo ship, when she ran aground in the night.
Background[assets/art_holding/eh04g/room_eh04g_basin.png]:
Narrator[none]: Not on a reef. On a city, which the day before had been on the sea floor.
Background[none]:
handler_here: I flew out at first light.
handler_here: This is R'lyeh.
handler_here: Something called Cthulhu sleeps under it. Thousands of people have been typing the same word in their sleep. That's him, dreaming.
Background[assets/art_holding/eh04e/rooms/room_eh04g_door_steps.png]:
handler_here: Up the steps there's a stone door the size of a church. When it's fully open he wakes, and everyone who dreamed that word walks into the sea.
Background[none]:
handler_here: In 1925 a steamer rammed Cthulhu here and got away. The Orme has an icebreaker's bow, so she can ram him too.
handler_here: Survivors of another stranded ship, the Skerry, walked over the mud this morning. Five of them now crew the Orme, and at least one wants him awake.
// THE KEY (K1, K2, K3): the three profile lines, word for word as in scenario_brief. r_handler.ink key_again repeats them; change all three places together.
handler_here: Here's how you know a cultist. Anyone with a pale-gold pendant.
handler_here: Anyone who was at the basin edge this morning and is into the drowned bells. A lifeboat medal rules that out.
handler_here: Anyone with any three of: the basin edge, the drowned bells, drowned villages, a wave tattoo. Find them before the muster.
handler_here: Your laptop has the crew's own pages. Start there.
// The closing tags sit on their own line, so the last spoken line shows first. This record's
// conversation_closed mapping then opens the casebook with its key showing (openKey).
handler_here: The helicopter can't take you all, and if he wakes there's nowhere far enough to fly. I'll be on your phone. The signs are in your casebook. #show_item:casebook
# set_global:r_briefing_done:true # exit_conversation
-> DONE
