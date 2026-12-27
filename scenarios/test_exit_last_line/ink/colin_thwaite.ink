// The control: the same two lines, with #exit_conversation and #set_global on their own line
// after the last one (a tags-only step). This always showed the line, then closed.
VAR colin_left = false

=== start ===
{colin_left: -> again}
Colin Thwaite: Morning. I'm on my way out to the car park. #speaker:colin_thwaite
Colin Thwaite: If anyone asks, I've gone to collect the post.
# exit_conversation
# set_global:colin_left:true
-> DONE

=== again ===
Colin Thwaite: Still here? I said I was off to collect the post.
* [Fair enough.]
    Colin Thwaite: See you later, then.
    # exit_conversation
    -> DONE
