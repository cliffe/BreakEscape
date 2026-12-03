# Blind check 3: SC1, SC3, SC6

Blind playtest of the three showcases, played in order as a first-time player from the in-game text only (no scenario files read). Keyless server on port 3093 at HEAD 2d3e7aaa0. Games: SC1 1557, SC3 1558, SC6 1560. Logs: /data/tmp/scratch/ded-bl3/sc1.jsonl, sc3.jsonl, sc6.jsonl. Disk before each game: / 948-956 MB free, /data 3.3-3.5 GB. Server stopped at the end.

Harness notes (not game findings): interact sometimes needed a second call after a walk; `walk up` was needed once to cross the IT-room doorway in SC6 (enter reported not crossed while the player stood in the gap).

## SC1 The Last Course

(a) Call: Rufus Thorne is the poisoner; Ada, Mira and Dr Lark cleared. Confidence about 90%. Debrief agreed on every call ("Every call matched the evidence", 1 of 1 named, 3 rightly left alone). I finished on 11 of 12 clues.

(b) Feature: a case file with a profile ("not seen elsewhere at nine, had the study code, inherits or gains from the business") and per-suspect clue cards, plus a "clue counts" panel that says how many of each kind exist. Clear and fun. The counts panel is the star: it turns "I could not find the last clue" into a deduction. Reading Thorne's hidden "where at nine" slot, I could see that 2 people were seen elsewhere (both found: Kestrel, Lark) so Thorne could not be one of them.

(c) Felt smart: working out Thorne's hidden alibi slot from the counts, and the photo with the 20:57 landing print plus the dark figure ("too dark to make out" still counted). The keypad log line "records codes, not people" made me careful about who typed what. Tempted: to keep hunting for the 12th clue (I talked to Thorne again, no new line). Stuck: briefly, at the study door (the code 1847 is in the Dace phone text; I only found it by reading the phone message properly), and at the briefcase and vanity case, where the "library desk key opens every small lock" line is the only pointer.

(d) Test-rig feel / give-aways: the Dace phone call opens on its own mid-conversation and gives the study code plus "any advice" text that nearly states the lesson ("you won't find every clue written down; read the counts as closely as the profile"). Helpful but it hands over the method. The case file's "Name the poisoner" button is live before the clue hunt is done, and the notes-mode line about "once Dace arrives" never visibly resolves (the button simply worked). Debrief typo: "Poisoner: yes, no seen elsewhere at nine".

(e) Best: the counts-based inference and the debrief line that "elimination did the rest". Worst: the search is chores-like (many small notes of flavour, the last letter and the sticky note with the tablet PIN add little); the mission ends on a non-closable credits screen.

## SC3 Hot Desk

(a) Call: Dario Pike is the ENTROPY agent; Wren, Mabel and Ezra not agents. Confidence about 80% when I called (I held 9 of 12 clues and never saw Pike's "posts as the drop handle" fact; I relied on the counts: two own-name posters, Osei and Lunt, so the two handle posters had to be Halloway and Pike, and only Pike signed). Debrief agreed and said "Right call, made before the evidence settled it".

(b) Feature: a social-engineering deduction where members ask you for favours, with the lesson that a favour's reward is the same whoever asks. Clear after the first minute (HaX says "help the ones you've checked"). Fun: the parcel book and the shared-login ambiguity ("a shared login names an account, not a person").

(c) Favours: yes, tempted. Wren offered a guest card for fetching her spare keycard from lost property, and Pike offered to "let me in" for fetching his charger from locker 3; both gave me locker-room code 4417. Wren's offer was the tempting one because it looked like the way into the IT cupboard. I did not take either. The debrief revealed that Pike's charger box was the drop parcel, and handing it over would have cost two pages of the parcel book.

Locked cupboard door: I tried it with no key and got "Requires RFID keycard". That tripped HaX ("I've asked IT for a pass. Two minutes. Or take an offer, but check their story: whoever minds the post knows who's been in."). About two minutes later (measured about 120 s, while I was exploring) a Temporary IT pass appeared in my kit and opened the door. Inside: the master key and the forum admin console.

Checking someone before trusting them: yes. HaX's text pointed at "whoever minds the post", which is Mabel Osei: asking her "Who's been in this week?" confirmed Wren was at the landlord's on Tuesday (her "never signed for it" fact). The parcel book (reception drawer, master key) then showed who signed. I waited the roughly two minutes for the pass, doing other things; nothing forced me to idle. The admin console only added Osei's own-account fact; it did not show the shelf_life posts' real posters.

Felt smart: the parcel book entries (Osei signed it in on Monday, Pike took it off the shelf on Tuesday), and realising Osei is near the shelf and signed but posts under her own name, which clears her. Stuck: the front-desk login being left open was clearly meant as a trap but it did not change my answer; I never found a way to confirm who used desk 7.

(d) Test-rig / give-aways: Wren's "my login stays open on the front desk PC" and Pike's "not that I've touched it this week" are signposted with bold subtlety. The favour-giver's reward line and HaX's "help the ones you've checked" is a strong steer. Debrief line "Pike: the desk 7 login posts as the drop handle, from your research, would have." reads garbled. The Wren/Pike favour dialogues appear only on a second visit ("What was it you needed?"), easy to miss. The Temporary IT pass arrives for free, which makes Wren's favour unnecessary for the IT cupboard.

(e) Best: the debrief reveal that the charger box was the parcel. Worst: the guilty person (Pike) is the only member whose favour is the loaded one, so a player who reads the debrief learns the pattern; the admin console feels like a dead end.

## SC6 Brightwater Optics

(a) Call: referred Callum Reyes only; no further action for Joss, Fern and Ollie. Confidence about 95%. Debrief agreed on all four ("Every call matched the evidence", 1 of 1 named, 3 rightly left alone).

(b) Feature: an HR-run phishing awareness test with signed rules of engagement, a one-email send, a device-enrolment readout, a "tell the team it was a test" post, a concern form, referrals through HaX and a review form. Clear and surprisingly fun: the mail composer (pretext plus a "which project" blank) is the best moment, and the rules text is short and readable. The ethics frame (a click is never a finding) is stated three times and lands.

(c) Felt smart: noticing the two halves of the profile come from two different sources (device check vs mail gateway log), so Joss (unenrolled phone, sent nothing) and Fern (sent to the client, managed laptop) each match one half and neither is the leak. Tempted: to refer Joss on the phone alone. Stuck: nothing for long; the sim console needed about 45 seconds before the three missing devices showed (they appear in stages).

Concern form: the chips felt fair, not trick questions. All four facts are true statements; the two conclusion chips are plainly labelled as optional, and the wrong one ("Anyone who opened the pack is a risk") is obviously off given the rules. Picking "Callum leaked the design files" got a gentle correction ("Leave the conclusion out, and let whoever looks into it reach their own"), not a penalty. The only friction is that the final "Done" button is just a line of text after "Check my report"; the first time I closed without pressing it the task did not complete.

Closing the case: simple once found. Order was refer Callum through HaX ("Yes, refer Callum" confirm, then "That's everyone"), complete the review form with a radio per person, press Send to HR, answer the "Send it" confirm, then the debrief and Finish. The step list in the brief ("Refer through HaX, record a call on everyone, send the review from the HR office") says exactly this.

(d) Test-rig / give-aways: HaX's phone lines "Don't call Callum yet; it isn't settled" and the toast "You have enough to decide about Callum Reyes" hand over when to stop. The sign-the-rules quiz has an obvious right answer. Duplicate "Task Complete: Send HR the facts" toast fired a second time when I submitted the review.

(e) Best: composing the test email and the debrief's closing paragraph about proportionate, consented testing. Worst: the HR office to IT room doorway (harness crossing issue), and having to wait for the console results with no on-screen indicator that they arrive in stages.
