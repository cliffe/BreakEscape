// The captain on the run deck after the muster, one line by grade. Its own story, so this copy carries none of the
// cabin's give tags. rlyeh_grade is a scenario global, written at the stamp.
VAR rlyeh_grade = ""

=== start ===
{
- rlyeh_grade == "best":
    That's all of them dealt with, and nobody innocent hurt. Thank you.
- rlyeh_grade == "middle":
    Not every call went right tonight. We'll have to live with that.
- rlyeh_grade == "full":
    Too many calls went wrong tonight. Watch the water.
- rlyeh_grade == "fed":
    They got what they came for. Stay close to me.
- else:
    The muster's done. Stay close.
}
+ [Leave her.]
    #exit_conversation
    -> start
