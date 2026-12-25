// Meera Chandra, director of Brindle Street Payroll. Person NPC in director_office.
// Knots the scenario opens: start (first talk), resend (after report_leak), key_talk (after send_payrun).
// Completes agree_send (resend or key_talk), decide_key (key_talk) and wrap_up (just after the closing's last line;
// the task sets pay_run_done, which rolls the credits). Sets warned_meera, resent_ecb and key_choice.
// The closing names the same-pay line from the scenario's values; change it only with the refused file.

VAR leak_reported = false
VAR key_found = false
VAR payrun_opened = false
VAR run_sent = false
VAR warned_meera = false
VAR resent_ecb = false
VAR key_choice = ""
// Synced scenario global: set by the wrap_up task's onComplete; this ink only reads it.
VAR pay_run_done = false
VAR callum_ko = false

// Ink-only state
VAR met = false
VAR hub_quiet = false
VAR resend_heard = false
VAR key_heard = false
VAR asked_script = false
VAR asked_why = false
VAR script_shelved = false
VAR wrapped = false

=== start ===
{
- pay_run_done or wrapped:
    -> hub
- key_choice != "":
    -> wrap
- run_sent:
    -> key_talk
- leak_reported and not warned_meera and not resent_ecb:
    -> resend
- met:
    -> hub
}
~ met = true
Meera Chandra: You're from the IT firm? Good. The bank bounced this morning's pay run, and their cut-off is two o'clock. #delivery: brisk, a little rattled
Meera Chandra: Tell the bank what leaked, get Joan's file open, get it sent. About forty people want paying before Christmas.
~ hub_quiet = true
-> hub

=== hub ===
{
- hub_quiet:
    ~ hub_quiet = false
- pay_run_done or wrapped:
    Meera Chandra: Off you go. It's Christmas Eve.
- else:
    Meera Chandra: {&Anything else?|Yes?|What do you need?}
}
+ {key_choice != "" and not pay_run_done and not wrapped} [I'm ready to wrap up.]
    -> wrap
+ {run_sent and key_choice == ""} [About Joan's key.]
    -> key_talk
+ {leak_reported and not run_sent and not warned_meera and not resent_ecb} [About your script.]
    -> resend
+ {not leak_reported} [What did the bank say?]
    Meera Chandra: Three lines in the care home batch leaked. They want them named on the incident form, on the payment portal laptop on my desk.
    Meera Chandra: Their notice is on my PC, with the file they bounced. It'll be a glitch, I'm sure.
    -> hub
+ {not payrun_opened and not run_sent} [Where's Joan's file?]
    Meera Chandra: On her PC, encrypted. She signed the run off yesterday and she's at the airport now. Callum knows where she keeps things.
    -> hub
+ {not asked_script and not run_sent} [How did you send it this morning?]
    ~ asked_script = true
    Meera Chandra: My old send script. One upload per firm, quicker than Joan's way, and it's never failed before.
    -> hub
+ [I'll get on with it.]
    Meera Chandra: Thanks. I'll be here.
    ~ hub_quiet = true
    #exit_conversation
    -> hub

// Opened by the scenario after report_leak. Settles agree_send.
=== resend ===
{
- warned_meera or resent_ecb:
    -> hub
- run_sent:
    -> resend_late
- not resend_heard:
    ~ resend_heard = true
    Meera Chandra: So the bank has its three lines. Just a glitch, then. #delivery: relieved, brisk
    Meera Chandra: I'll fix the file and run my script again. Ten minutes, all done.
- else:
    Meera Chandra: My script's ready to go again. Shall I run it?
}
+ {not asked_why} [Why did it leak?]
    ~ asked_why = true
    Meera Chandra: The bank says my script encrypts each record on its own, so three people with the same record got the same block.
    Meera Chandra: Bad luck with today's file, surely.
    -> resend
+ [Don't. I'll send it Joan's way.]
    -> resend_warned
+ [Go on, run it again.]
    -> resend_ran
+ [Give me a minute.]
    Meera Chandra: Quick as you can, then.
    ~ hub_quiet = true
    #exit_conversation
    -> hub

=== resend_warned ===
~ warned_meera = true
#complete_task:agree_send
Meera Chandra: Fine. It's shelved. #delivery: grudging
Meera Chandra: Joan's way, then. The portal laptop's waiting for you.
~ hub_quiet = true
#exit_conversation
-> hub

=== resend_ran ===
~ resent_ecb = true
#complete_task:agree_send
Meera Chandra: Right. Running it now.
Narrator: Meera starts her script, and the care home batch uploads again.
Meera Chandra: Done. If the bank bounces it again, Joan's file still has to go from the portal laptop.
~ hub_quiet = true
#exit_conversation
-> hub

// The run went before the resend was settled: she shelves the script, no choice needed.
=== resend_late ===
-> key_talk

// Opened by the scenario after send_payrun. Settles decide_key (and agree_send if still open).
=== key_talk ===
{
- key_choice != "":
    -> hub
- not warned_meera and not resent_ecb and not script_shelved:
    ~ script_shelved = true
    #complete_task:agree_send
    Meera Chandra: You sent Joan's file before I touched my script? Then it stays shelved. #delivery: surprised, then relieved
}
{
- not key_heard:
    ~ key_heard = true
    {
    - resent_ecb:
        Meera Chandra: It's in. It won't clear till Tuesday, thanks to my resend, but it's in. #delivery: quiet, rueful
    - else:
        Meera Chandra: It's in, before the cut-off. Thank you. #delivery: relieved
    }
    Meera Chandra: Callum says my old script has its own key built in, and the bank still accepts files made with it.
    Meera Chandra: And Joan's key is on paper in an open cabinet. What do we do?
- else:
    Meera Chandra: Joan's key, and the old one in my script. What do we do?
}
+ [Shred it. Ask the bank to retire both keys and issue a new one.]
    ~ key_choice = "retired"
    #complete_task:decide_key
    Meera Chandra: Both keys gone, and my script with them. I'll text the bank now.
    Narrator: Meera feeds Joan's printout through the shredder.
    -> wrap
+ [Lock it in your safe and keep using it.]
    ~ key_choice = "safe"
    #complete_task:decide_key
    Meera Chandra: Safe it is.
    Narrator: Meera locks Joan's printout in her safe.
    -> wrap
+ [Leave it for Joan. It's her key.]
    ~ key_choice = "left"
    #complete_task:decide_key
    Meera Chandra: Put it back, then. I'll text her to sort it when she's back.
    Narrator: You hand Meera the printout to put back in the records cabinet.
    -> wrap
+ [Give me a minute.]
    Meera Chandra: It'll keep. Don't be long.
    ~ hub_quiet = true
    #exit_conversation
    -> hub

// Point of no return before the closing and credits.
=== wrap ===
{not payrun_opened:
    Meera Chandra: Not quite done. Joan's send tool still wants the batch reference from the file, or tonight's log won't close.
    ~ hub_quiet = true
    #exit_conversation
    -> hub
}
Meera Chandra: That's my list done. Once we wrap up, the job's over. Anything you want to finish first?
+ [No, I'm done. Let's wrap up.]
    -> closing
+ [Give me a minute first.]
    Meera Chandra: Take your time. Come and find me.
    ~ hub_quiet = true
    #exit_conversation
    -> hub

=== closing ===
{
- callum_ko:
    Meera Chandra: The bank spelt it out. My script encrypted each record on its own, so matching records showed to anyone holding the file.
    Meera Chandra: Joan's way starts from a new IV and chains the blocks, so nothing repeats. Line three had the same pay but a different tax code, so it didn't match.
- else:
    Narrator: Callum puts his head round the door.
    Callum Hughes: Your script encrypted each record on its own. The same record always made the same block, so anyone with the file could see which matched.
    Callum Hughes: Line three had the same pay but a different tax code in the same block. Change anything in a block and the whole block comes out different.
    Callum Hughes: Joan's way chains each block to the one before, and the first one to a random starting value, the IV. Nothing repeats, even if you send the same file twice.
    Callum Hughes: The IV doesn't have to be secret, only random and new every time. And none of it tells the bank if a figure was changed. That's their signature check.
}
+ [So what changes now?]
    -> closing_meera

=== closing_meera ===
{
- resent_ecb:
    Meera Chandra: Forty people get paid five days late because I ran that script twice. Twelve at the care home, fourteen at the bakery, fourteen at the bus depot.
- warned_meera:
    Meera Chandra: If you hadn't stopped me, I'd have sent it twice. Forty people get paid today.
- else:
    Meera Chandra: The run went before I could touch my script. Just as well.
}
Meera Chandra: I'll ring the care home before lunch, so those three staff hear it from us. I'll tell them it was my script.
{
- key_choice == "retired":
    Meera Chandra: From tomorrow there's one new key, and it won't live in a cabinet. An old key nobody retired was half of this.
- key_choice == "safe":
    Meera Chandra: The bank's been on. They asked how long Joan's key sat in that cabinet, and I had to say months. #delivery: uneasy
    Meera Chandra: Anyone could have copied it, and a copy opens all our files. A safe can't undo that, and the old key in my script still works at the bank.
- else:
    Meera Chandra: The bank's been on. They asked how long Joan's key sat in that cabinet, and I had to say months. #delivery: uneasy
    Meera Chandra: So it could be copied already, and a copy opens all our files. Waiting for Joan won't change that, and the cabinet's still open.
}
+ [Happy Christmas, Meera.]
    ~ wrapped = true
    Meera Chandra: And you. Go home.
    // Tags on their own step after the line, then DONE: the credits wait until the player taps past it.
    #complete_task:wrap_up
    #exit_conversation
    -> DONE
