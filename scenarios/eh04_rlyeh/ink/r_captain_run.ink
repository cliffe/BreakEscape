// The captain on the run deck after the muster, one line by grade. Its own story, so this copy carries none of the
// cabin's give tags. rlyeh_grade is a scenario global, written at the stamp.
VAR rlyeh_grade = ""

=== start ===
{
- rlyeh_grade == "best":
    Captain Abena Owusu: Thank you. Now help me get this ship off the mud.
- rlyeh_grade == "middle":
    Captain Abena Owusu: We'll talk about tonight later. Watch those two at the rail.
- rlyeh_grade == "full":
    Captain Abena Owusu: There's another one coming up the side. Stay by me.
- rlyeh_grade == "fed":
    Captain Abena Owusu: Don't look at the island. Stay close to me.
- else:
    Captain Abena Owusu: The muster's done. Stay close.
}
+ [Leave her.]
    #exit_conversation
    -> start
