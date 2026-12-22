// test_phone_reload: reload the page while Kit's reply is typing. The delivery reply is five long
// lines with a tag on lines 1, 3, 4 and 5, so each effect can be counted after the reload.

=== start ===
-> hub

=== hub ===
* [Send me the delivery details.]
    -> delivery
+ [Quick question: are you still on shift?]
    -> shift
+ [That's all, thanks.]
    -> goodbye

=== delivery ===
The delivery is two boxes of network cables, ordered by our team last week. #set_global:kit_line_one:true
The courier is due on Thursday morning, some time between nine and eleven o'clock.
I've attached the delivery note, so you can check the boxes against the list. #give_item:notes:kit_delivery_note
Please use the side entrance, because the front doors are being repainted that day. #complete_task:get_delivery_details
Sign for both boxes at reception, then leave them in the store room for me. #set_global:kit_line_five:true
-> hub

=== shift ===
Yes, I'm on until six today.
-> hub

=== goodbye ===
No problem. Speak soon. #complete_task:sign_off #exit_conversation
-> hub
