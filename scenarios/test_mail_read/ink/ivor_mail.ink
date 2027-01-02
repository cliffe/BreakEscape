// test_mail_read: Ivor, an ink correspondent in the building. Two rounds of replies.
=== on_compose ===
+ Is the large printer working today?
    Yes, it is working. Do you need anything printed?
    -> printing
+ Did the paper delivery arrive?
    Yes, it came this morning. Do you need any?
    -> printing

=== printing ===
+ Two copies of the staff rota, please.
    # reply_after:30
    Done. They are on the side table.
    -> DONE
+ Nothing today, thanks.
    # reply_after:30
    No problem.
    -> DONE
