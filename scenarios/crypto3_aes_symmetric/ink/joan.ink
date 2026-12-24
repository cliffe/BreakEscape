// Joan Ellery, senior payroll officer, at the airport. Phone contact (text thread, lower case).
// Her first text arrives from the scenario's timed message; this is the thread's home knot.
// Phone resting knot: choices only.

VAR key_found = false
VAR run_sent = false
VAR resent_ecb = false

=== start ===
+ {not key_found} [Where's your key printout?]
    records cabinet. the printout with my name on it
    -> start
+ {not run_sent} [Which IV goes with the file on your PC?]
    the one i ticked for the test gateway yesterday. for the bank, use a row i haven't ticked
    -> start
+ {run_sent and not resent_ecb} [The pay run's gone through.]
    oh thank god. boarding now. happy christmas
    -> start
+ {run_sent and resent_ecb} [The pay run's in, but it clears tomorrow.]
    tomorrow? meera's script again i bet. still, better than january
    -> start
+ [(Close.)]
    #exit_conversation
    -> start
