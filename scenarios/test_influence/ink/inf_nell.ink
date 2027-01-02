// test_influence: Nell. The worked example for the documents: a quest with both endings (the thank-you and the
// villain speech), a keepsake favour, a moment and a lapse. Either ending can play: the role is dealt.
// The #ask_about body never runs: the engine takes the click and builds the Who, then Topic menu.
VAR pq_nell_taken = false
VAR pq_nell_ready = false
VAR pq_nell_handed = false
VAR pq_nell_revealed = false
VAR pq_nell_seen = false
VAR pq_nell_refused = ""
VAR fav_nell_taken = false
VAR fav_nell_wants = ""
VAR fav_nell_ready = false
VAR fav_nell_done = false
VAR fav_nell_refused = ""
VAR fav_gil_taken = false
VAR fav_gil_done = false
VAR demo_kettle_asked = false
VAR con_nell = false
VAR rap_nell = false

=== start ===
Hello, love. Tea's just brewed.
-> hub

=== hub ===
+ [Ask about... #kind:ask #ask_about] -> hub
+ {not pq_nell_handed} [Can I help with anything? #kind:quest] -> quest
+ {pq_nell_taken && pq_nell_ready && not pq_nell_handed} [I've got your hymn book. #kind:quest] -> hand_in
+ {not fav_nell_done && fav_nell_wants == ""} [Lost anything lately? #kind:favour] -> favour
+ {not fav_nell_done && fav_nell_wants != ""} [What was it you lost? #kind:favour] -> favour_again
+ {fav_nell_ready && not fav_nell_done} [I found it. #kind:favour] -> favour_done
+ {fav_gil_taken && not fav_gil_done && not demo_kettle_asked} [Can Gil have the kettle? #kind:favour] -> kettle
* [How long have you done the teas?] -> moment
* [Bit late for you, isn't it?] -> lapse
* {con_nell} [I'm making the volunteer list. Can I check your hours? #kind:con] -> con
* {rap_nell} [I saw your post. Is Pickle really nine? #kind:rapport] -> rapport
+ [Goodbye #kind:leave]
    Mind how you go.
    #exit_conversation
    -> END

=== quest ===
My mum's hymn book is in the hall crate, and my back won't let me reach it. Would you fetch it? #set_global:pq_nell_taken:true #unlock_task:q_nell
-> hub

=== hand_in ===
Oh, let me see. #quest:nell
{
- pq_nell_refused == "kept":
    All right. I'll wait for it.
    -> hub
- pq_nell_refused == "steps":
    Not yet. Have a look in the crate.
    -> hub
- pq_nell_refused == "item not held":
    You haven't got it with you.
    -> hub
- pq_nell_refused != "":
    Not just now.
    -> hub
}
#complete_task:q_nell
{ pq_nell_revealed: -> reveal }
-> thanks

=== thanks ===
That's the one. Her name's still inside the cover.
She sang from this every Sunday for thirty years. I'm singing at my sister's funeral on Friday, and I wanted Mum there.
I couldn't have bent for it. Thank you.
Now sit down a minute. You've earned a hot one.
-> hub

=== reveal ===
That's the one. Page forty, and it's still there.
Mum never sang from this page. She wrote the words in the margin so the circle wouldn't lose them.
I rang the bell last night. One more verse and it answers.
I've poured tea in this hall for thirty years and not one of you asked what I did afterwards.
Drink yours while it's hot. I've got a boat to meet.
Narrator: She tucks the book under her arm. #set_global:pq_nell_seen:true
-> END

// A reload with the speech still pending: the scenario's quest_reveal mapping opens the chat here.
=== reveal_replay ===
{ pq_nell_seen:
    -> END
}
-> reveal

=== favour ===
I have, as it happens. #favour_ask:nell
{ fav_nell_wants == "": Ask me another time. -> hub }
#unlock_task:f_nell
Bring it back and there's a slice of seed cake in it for you.
-> favour_again

=== favour_again ===
{
- fav_nell_wants == "key_bells": It's my little brass bell.
- fav_nell_wants == "key_towns": It's my model village.
- fav_nell_wants == "int_diving": It's my dad's old diving helmet.
- fav_nell_wants == "int_songs": It's my concertina.
- fav_nell_wants == "int_finds": It's my clay pot, the one off the seabed.
- fav_nell_wants == "int_bottles": It's my ship in a bottle.
- fav_nell_wants == "int_lights": It's my model lighthouse.
- fav_nell_wants == "int_charts": It's my old sea chart.
}
Try the lost property cabinet.
-> hub

=== favour_done ===
Let's have a look. #favour:nell
{ fav_nell_refused == "":
    #complete_task:f_nell
    You found it. Here's your cake, and don't tell Gil. #give_item:inf_seed_cake
- else:
    That isn't it, love.
}
-> hub

=== kettle ===
He can have it after the eight o'clock pot. Tell him that. #set_global:demo_kettle_asked:true
-> hub

=== moment ===
Since the year the slipway went. Somebody had to keep the crews warm.
+ [That's a lot of cold mornings.]
    It is. Nice that someone's noticed. #moment:nell_moment
    You're all right, you are.
    -> hub
+ [Right.]
    -> hub

=== con ===
Course you can. Put me down for Tuesdays and Sundays. #moment:nell_con
Nice to be asked. You're all right, you are.
-> hub

=== rapport ===
Nine! And still climbing the curtains. #moment:nell_rapport
Nice that you read it. You're all right, you are.
-> hub

=== lapse ===
Late for me? I was up before you were born. #moment:nell_lapse
-> hub
