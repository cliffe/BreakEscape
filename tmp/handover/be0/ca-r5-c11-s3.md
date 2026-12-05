# CA R5 C11 handover (session 3, R1 review fixes)

Branch fix/ca-r5-c11. Review: tmp/handover/ac0/reviews/CA_R5_C11_REVIEW_R1.md (main tree).

## Done
- M1: both ca05 follow-through rows (kit source quayholt_insurance.json, regenerated with apply_training_room.py --kit, shell and ledger copied) now end `&& globalVars.kit_ca05_prompt_choice !== 'stop'` (live read). Only ca05 changed.
- m1: `followThroughNoDone: true` on the ca05 W56 entry; barkGateOk, the pairing test and the host-bark check read the flag, with positive assertions (reads out, excludes right answer by value and live choice, no !done, onceOnly, equal delay).
- m3: brief now reads "Read the site name in the address bar, up to the first single /: the name it ends in is what tells you whether a page is Quayholt's own, so check it before you decide." in e5/defend.json, both shells (gen_e3_e5_shells.py output carries the same text). This supersedes the C1 wording on purpose (the pointer teaches the rule through page 1 feedback, per review m3); do not put "The address ending" back.
- n2: s1 handover force-added.

## Live proof (keyless :3465, fresh games 16817, 16818, 16819, all ca05_signin_pages)
Driver: scratchpad s3/ca05-s3.mjs (not committed). Evidence: tmp/handover/be0/ca-r5-c11-s3/.
- (a) 16817 late Deny: PASS. Chat opened 25.4 s, held open; at 164.8 s the backstop set the choice to silent (rows scheduled, 8 s), the three on-screen options were unchanged and the Deny click at 166.3 s still took (chooseIndex ok, choice -> stop). Delayed re-check at 172.8 s: both rows skipped (condition not met). No Anjali bark in 30 s, moved false.
- (b) 16819 approve then reopen and hold: PASS. Approve 27.3 s, reply closed itself 30.6 s, reopened Darren 30.9 s (stub "See you later."), held 30 s, closed 60.8 s; mapping fired 60.9 s, Anjali bark deferred then played 5.2 s after close; moved true.
  Note: done never became true during the hold, because done is set by the moved row (+5 s), which itself waits for the chat. The "done true before the bark" window cannot arise on the approve path; the drop is gone by construction and the real path works.
- 16818: driver run that did not close the reopened chat (continue does not close a "See you later." choice node); not a product failure. Fixed the driver to use minigame.close().
- n1: new logs stamp the chat close from dialogue polling and carry a _note field.

## Left
Nothing for this review. Server 3465 stopped by PID.
