// The fault shape: a second spoken line that carries #exit_conversation and #set_global on the
// same line. Before the fix the chat closed on it without showing or voicing it.
VAR abena_left = false

=== start ===
{abena_left: -> again}
Abena Asante: Morning. I'm on my way out to the car park. #speaker:abena_asante
Abena Asante: If anyone asks, I've gone to collect the post. #exit_conversation #set_global:abena_left:true
-> DONE

=== again ===
Abena Asante: Still here? I said I was off to collect the post.
* [Fair enough.]
    Abena Asante: See you later, then.
    # exit_conversation
    -> DONE
