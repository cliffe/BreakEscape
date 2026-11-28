# caepfix: owner decision batch

Compiled 27 Nov 2026 from the owner sections of `ca11_PLAN.md` (s.12), `ca16_PLAN.md` (s.11), `ca08_PLAN.md` (s.12), `ca17_PLAN.md` (s.11) and `ca03_PLAN.md` (s.11). For AC0 to put on the decision form. Nothing here is a new decision or recommendation; "Recommended" appears only where a plan states it.

**What caepfix is.** Five Cyber Aware episodes (ca03, ca08, ca11, ca16, ca17) each gain a part where the learner plays the attacker first and then defends against the same trick. These are plans only; nothing is built. **How to answer:** every item below has a default (what the plan assumes if nobody answers). Silence means the default. Items marked CONFLICT have two plan defaults that disagree, so those need a real answer.

Item ids: `S1` to `S5` are shared; `ca03-4` means item 4 of the ca03 plan's owner section. Where an item was split or moved, the original number is kept so it can be traced.

---

## Shared items

### S1. The shared `play` stage, change-of-seat panel and practice step

Affects: ca11 (builds it), ca08, ca16, ca17. Not ca03 (it adds no stage).

- Asked: a yes to build once, under the ca11 plan: a new kiosk stage `play` where the learner does the attacker's part (stage order `brief play flip defend debrief` added to the allowed orders, with validator and schema changes); the change-of-seat panel (the flip view that follows a play stage); and a practice slot at the start of the defend stage (`defend.practice`, with its own record and cleaner in the state code, and `practice` in `RESERVED_STATE_KEYS`).
- Default: yes. ca08 says everything else in its plan rests on it. ca16 says that if no, the plan has to be rethought and a private copy is not offered. ca17 assumes all three pieces are approved and built under ca11 before ca17.
- Alternative: ca08 only: keep the old research and email stages, so the episode still never shows what happens after the click.
- Related, ca17 only: its own scene work and the one-id validator exception are asked in ca17-4 and ca17-1.

### S2. Hacktivity course seed wording (`db/seeds/awareness_event.rb`)

Affects: ca11, ca16, ca17. Not ca03 or ca08 (neither raises it). Hacktivity is a separate repository: every edit there is asked first, and needs its tests.

- Asked: a yes to change words in the course seed, in the same batch as the episode descriptions:
  - `:226-227`, the Handling data and conduct description ending "there is no attacker to play". It covers ca11, ca16 and ca17, which all gain an attacker part, so it changes once for all three and belongs to the batch, not to one episode.
  - `:65` `CONSEQUENCE_EPISODES = [11,15,16,19,20]` with its comment at `:63-64` ("no attacker to play"). ca11 and ca16 are removed or reworded. Note that 15, 19 and 20 are also on that list and are not part of this rework; the plans do not touch them.
  - ca17 only: its listing brief stops being the spot-it brief (`HK:119`, text at `HK:81`); the comments saying it has no full version are corrected (`HK:38`, `HK:40`, `HK:230`); the Refresher drills description follows ca17-2 (`HK:266-267`).
- Default: ca11 and ca16 plans assume the list and the description change in the same batch; ca17 assumes yes, after the build.
- Alternative (ca17): leave the seed alone. Nothing breaks, because no Hacktivity code reads the episode type, but three course pages would describe the episodes wrongly.
- The separate Refresher drills choice is ca17-2.

### S3. "Authorised exercise" / "red team" wording

Raised by ca16 only (ca16 item 3). The other plans do not raise it, but ca16 says the phrase may appear in other Cyber Aware episodes.

- Asked: remove the phrase "authorised exercise" from ca16's brief, scope note, defend-only twin and mission description, replacing it with a plain statement that the player is at Quayholt Insurance, a fictional firm. Say whether this is a course-wide edit or ca16 only.
- Default: ca16 only.
- Alternative: course-wide.

### S4. Practitioner reads before build

One read per episode, by someone with the relevant practice. Defaults differ in timing (see CONFLICT).

- ca11: someone who does data protection work reads sections 4 and 5 and the sheet's columns, above all the two endings and the 72-hour wording. Default: before build.
- ca16: a practitioner reads the scene before release; the details to check are a percentage cut, a handle, mass sending and a warning within the half hour. Default: yes (ca16 item 8, second half).
- ca08: someone with incident-response experience reads four things (the table of what the stranger does and what the colleague can notice; the rules of the hour; the rules of the replay; what the service desk does and what is left when nobody tells it). Three points called out: a password change signs other sessions out "at Quayholt"; the client's "I'll pay it first thing tomorrow" and the bank recall "which does not always work"; the existing settlement email asking a client to pay an insurer. Default: before any content is written; accuracy score A1 stays at 2 until then. Alternative: write first, check after, with the risk of rewriting rules and re-running model tests.
- ca17: a security practitioner reads every desktop line and every visit line before anything is built, checking five points: could a clerk at a firm like this pause protection at all (if not, Monday becomes "Allow" on a blocked-file prompt); do installed programs act as whoever is signed in; is "one file out" a fair picture and not a how-to; is a shared drive staff can put files into and only Accounts can open plausible (if not, Thursday becomes "hand it to Accounts and keep no copy"); is the caller's two minutes at an open screen described as looking and copying and nothing more. Default: yes, before build. Alternative: build first, read after, at the risk of rewriting on-screen text and re-proving the scene.
- ca03: someone who knows how sign-in prompt flooding goes in practice reads the table in section 3 (which hour, how many prompts, what Gordon does). Default: the table is assumed right in outline and coarse enough to be safe; if not read, it ships on the plan's own reasoning and accuracy stays at 2 of 3.

**CONFLICT (timing):** ca11, ca16, ca08 and ca17 default to the read happening before build (ca08: before content is written). ca03's default is that the build goes ahead on the plan's reasoning with no read required. One answer is needed on whether ca03 waits for its read too.

### S5. Voicing totals

All are new clips; the plans' defaults are yes.

| Episode | New clips | Voice(s) | Notes |
|---|---|---|---|
| ca11 | about 11 | Tomasz (existing voice) | host's welcome and sign-off only |
| ca16 | 2 | Anjali (existing) | welcome sentence and sign-off |
| ca08 | 15 | Anjali Rao (Kore, already cast) | a new briefing, a short rehearsal, one bark; dialogue review first. Alternative: cut the rehearsal with Anjali (section 5b) for fewer clips, losing the only spoken report |
| ca17 | 9 | Nilesh Solanki, the host | one question in two versions, three answers of two lines each, a closing line; dialogue review first; existing welcome kept word for word. Alternative: leave the one-question exchange out |
| ca03 | 22 at most (full 18, twin 4) | Leila, Gordon McLeish, the unnamed caller, Darren | falls to 19 if three Leila lines with existing clips are reused; dialogue review first; two new voices are asked in ca03-7; optional extra 4 clips in ca03-8 |

Total at the plans' ceilings: 11 + 2 + 15 + 9 + 22 = 59 clips, before the optional ca03-8 and the optional ca11-8 (about 4).

---

## ca03 Help-desk reset ("Open book")

The full episode and the twin gain an open-book phone call: the learner plays the caller, looking answers up while the help-desk analyst holds, then rings back themselves in the defend half. Three engine parts (A, B, C) plus one episode field. Items 1 to 3 can be approved separately; items 5 to 9 are choices with a default. Items 10 and 11 moved to S5 and S4.

**ca03-1. Engine part A: the sign-in prompt beat can be lost.**
- Asked: a yes to changing the sign-in prompt scene so the hour and the number of prompts decide the result, including a run that ends "You're locked out".
- Default: yes. Small change, off unless an episode supplies a results table, so no other episode changes.
- Alternative: the beat stays as today, where every combination works; the second beat has no way to lose and no best play.

**ca03-2. Engine part B: the player rings back themselves, and hears who answers.**
- Asked: a yes to a ring-back step inside the call card, in the full episode and the twin (pick a number, hear the tone, hear or read the answer). It needs two hidden voice-only characters per scenario (Gordon and the caller) and one small server change so their unused chatter clips are not generated.
- Default: yes. Medium change, off unless a call carries a `callback` block.
- Alternative: Ring back stays a button and the result one line of text; the twin loses the only thing this plan adds to it.

**ca03-3. Engine part C: looking the answers up while Leila holds.**
- Asked: a yes to the look-up from inside the phone call, with answer mode on the research pages, the call starting without a prep card, and "Ring again" at the kiosk. It touches the phone scene, which every mission uses, so it starts with a one-day proof on a test scenario.
- Default: yes to the proof, and to the full build if the proof is clean.
- Alternative: if the proof is not clean in a day, the fallback in section 7: a two-minute research stage stays, the prep card goes, and Leila's questions offer the facts the player noted. Same length and voiced call, without the look-up under hold.

**ca03-4. One new episode field, no new stage.**
- Asked: a yes to one new field, `attack.callMode`, that switches a call to open-book.
- Default: yes. No new stage id and nothing timed.
- Alternative: none that keeps part C; the field is how the runner skips the prep card.

**ca03-5. Scoring: does ringing the caller's own number first cost the point?**
- Asked: on the impostor's call the player can ring the number on file or the mobile the caller read out. Both count as "Ring back", the right verdict.
- Default: no cost. The card turns amber and says what happened, the result card records it, and Darren says one line about it.
- Alternative: it costs the point (stricter, arguably truer to the lesson, and a change to the score rules).

**ca03-6. Quayholt's procedure: the ring-back becomes optional on the attack side.**
- Asked: a yes to rewriting what Leila says. Today she says a callback "is how I confirm it's really you" and then resets the password without one. In the plan the ring-back is a courtesy she offers, and the caller talks her out of it.
- Default: yes. The weak procedure is the lesson; the defend half is where the player makes the ring-back a rule.
- Alternative: the ring-back stays mandatory at Quayholt, and the attack needs another reason why Leila skips it; without one she looks careless.

**ca03-7. Two new voices.**
- Asked: a voice each for Gordon McLeish (two lines) and the unnamed caller (one line). The caller must sound unlike Gordon, because the player is meant to hear that a different man answered.
- Default: both voiced, with the voices picked before any clips are made.
- Alternative: the ring-backs are tone and text; hearing the wrong voice answer, the strongest defend moment, is lost. (Clip counts: see S5.)

**ca03-8. Optional: voice the supplier ring-back as well.**
- Asked: whether the third call's ring-back (the supplier's switchboard, and Marcus on his own mobile) is voiced.
- Default: no; both answers are text on the card after the tone.
- Alternative: two more voices and 4 more clips across the two scenarios.

**ca03-9. Headshots.**
- Asked: nothing required. Gordon and the caller are heard and never seen.
- Default: no new art.
- Alternative: a headshot of Gordon on the call card, one new portrait.

---

## ca08 After the click ("The first hour")

The learner is signed in as a colleague for one timed hour, taking one action at a time while she reacts, then replays the hour from her side with three responses. Items 1, 5 and 7 moved to S1, S5 and S4.

**ca08-2. A new scene, "The first hour", used by this episode only.**
- Asked: a yes to building `takeover-clock` (a rules model, a screen and tests; the largest cost in the plan; sections 4 and 5a).
- Default: yes.
- Alternative: reuse a scene another episode is building. None has a clock or a person who reacts between moves, so the episode would lose the two things the player is meant to find out.

**ca08-3. Who the colleague in that hour is.**
- Asked: a choice of person; the player signs in as someone at Quayholt Insurance for the hour.
- Default: Hana Novak, an existing claims handler. Using her leaves the scored inbox (Ayaan Warsame's) and the defend-only twin exactly as they are. The cost is that she is also the person in trouble in ca05 and ca16.
- Alternatives: (a) a new claims handler, needing a new cast name and a real-business name check, the same art cost, sparing Hana a third turn; (b) Ayaan in both halves, which means rewriting the scored inbox and the twin.

**ca08-4. A face for her.**
- Asked: art. The screen is built around the colleague's headshot and reactions; no art of any kind exists for Hana.
- Default: one new concept portrait and pixel-art bust, headshot only. No walk sprite, talk animation or voice, because she never appears in the room and never speaks aloud.
- Alternative: the stock silhouette; costs nothing and weakens the screen.

**ca08-6. Optional: the same choice in the defend-only twin.**
- Asked: whether the short defend-only version also gets the "what does Hana do" choice, over a fixed hour written by us, since the twin has no attacker half to make one.
- Default: no. The twin changes wording only; not costed.
- Alternative: yes. It depends on the practice step inside defend (S1), which today runs the sort drill only (`EM:279-311`, launched at `ER:1294-1302`); the scene would also need a second mode with no attacker turn.

---

## ca11 Misdirected data ("The notepad")

The learner first plays the person who reads a misdirected file and jots down a victim's details, then flips to the sender's seat and prevents the mistake. Items 6, 7 and 10 moved to S4, S5 and S2; the shared part of item 1 moved to S1.

**ca11-1. New engine pieces (the ca11-specific part).**
- Asked: a new minigame, `sheet-marker`, in which the player marks cells on a table. In "taker" mode they jot a victim's details onto a notepad and ring Payroll (section 4); in "sender" mode they strike columns out of a file and pick a recipient (section 5a). The `play` stage, practice slot and flip view are in S1. Section 8 lists the six items. The plan can be built once items 1 to 4 are answered; the rest can follow.
- Default: yes (the plan assumes it).
- Alternative: none stated; nothing existing marks a table.

**ca11-2. Who the taker is.**
- Asked: who reads the misdirected file.
- Default: an unnamed person on the front desk at Hollinsbrook House (a customer) reads a shared office mailbox before Sam Whitlow does, and Sam stays honest and deletes the email.
- Alternative: a what-if in which Sam is dishonest, which needs the inbox rebuilt around a second, separate version of the week.
- Recommended (by the plan): the shared mailbox.

**ca11-3. One fake stays in the inbox.**
- Asked: whether the look-alike "Carrholme Payroll" email stays.
- Default: it stays, rewritten to quote details from the leaked file.
- Alternative: no fakes at all, with Sam's own reply restored as a sixth item.
- Recommended (by the plan): keep the fake.

**ca11-4. Inbox items removed.**
- Asked: the police-call item (`e11_police_disclosure`) and Gareth Hale's request for his own data (`e11_sar_everything`) go. The episode then stops covering requests for data and stays on data sent to the wrong place.
- Default: both go.
- Alternative: say if either should stay.

**ca11-5. The ca11 trailer.**
- Asked: takes exist from the present episode (`tools/video/takes/ca11/`, including `t03_choices_reveal`), and the trailer rules say ca11 has no attacker to play (`docs/video/recipes/ca-trailer-rules.md:33`, `:113`). Both go out of date with this rework. Should the trailer wait for the build?
- Default: none stated in the plan.
- Alternative: none stated.

**ca11-8. Optional, not costed: Yusuf as the sender.**
- Asked: make Yusuf the colleague who sent the file. He is in the room, so his own lines could carry the outcome. About 4 more clips and a change to shared kit ink; lifts characters and practice by a point each, and puts a named person next to the mistake.
- Default: not done (optional, not costed).
- Alternative: as asked.

**ca11-9. Replaying the notepad.**
- Asked: assumed one run per game. A run that fails stays failed (the flip says so and the episode goes on); the engine has no path to play a finished episode again, and a new game starts it afresh.
- Default: no replay now.
- Alternative: a "try again" on the flip screen or the kiosk, which needs a reset of the stage state and of `landedGlobal` and is more engine work.
- Recommended (by the plan): no replay now; revisit after the first playtests show how often the none-known loss happens (section 11).

---

## ca16 Insider risk ("Who writes back?")

The learner plays the outsider's seat sending an offer to staff, and sees who replies, before the prevention moment. The approved trailer is not re-cut. Items 1 (shared part), 3, 8 and 9 moved to S1, S3, S4/S5 and S2. The plan says a plain "yes to all" approves it as written.

**ca16-1. One new minigame (the reply board).**
- Asked: build the reply board for a 90 second scene in this episode (the shared `play` stage is S1).
- Default: yes.
- Alternative: none stated beyond S1.

**ca16-2. Accept two differences from the approved trailer.**
- Asked: a new scene between "A week later" and "Raise a concern", and one extra step ("Their seat") in the step strip (section 7). The trailer is not re-cut.
- Default: accept.
- Alternative: none stated.

**ca16-4. Name the sender's seat in the mission description.**
- Asked: name it in the text a learner reads before starting, so the scene is no surprise.
- Default: keep it.
- Alternative: leave the scene unannounced.

**ca16-5. The last card says "You were number 5" or "number 7".**
- Asked: a player who replied to the offer earlier is told they were the opening for the sender.
- Default: keep it.
- Alternative: a neutral last card for everyone.

**ca16-6. Three asks on the board.**
- Asked: three asks, including "Just tap Approve when your phone asks", the least intuitive, which needs its password sentence.
- Default: keep three.
- Alternative: two.

**ca16-7. The five choices stay as they are.**
- Asked: leave the five choices unchanged until a later decision, so the game still matches the trailer's "Choice n of 5".
- Default: yes. The cost is that the muddle between them is eased, not removed.
- Alternative: none stated.

---

## ca17 Acceptable use ("Lunchtime at the dispatch desk")

Set at the fictional haulier Tarrowby Logistics. Today it is one short defend-only episode (about 12 minutes). The plan puts two parts in front: the learner plays an outsider looking round a shared PC through a fake PDF converter, then sits at that PC for a week making five everyday calls. Items 5, 8 and 9 moved to S5, S4 and S2; item 4's shared pieces are in S1.

**ca17-1. One episode or two.**
- Asked: should the existing ca17 episode gain the outsider's part, or should that go in a second, new episode?
- Default (A): one episode. The existing one gains the part and keeps its name, saved progress and place in every course. Internally its type changes from "defend only" to "full", needing one named exception in the validator and a per-episode setting in the generator. Its measurement records are labelled "full" from the day of the build, so a report split by type moves ca17 across on that date. Learners who already finished it are offered the new part once. No new mission row, check form, title art or second voicing pass.
- Alternative (A2): one episode, still typed "defend only", with both new parts inside the defend stage. No validator exception; the progress strip would read "Defend" while the learner plays the outsider, there is no change-of-seat panel, and ca17 stops sharing the stage the others use.
- Alternative (B): a second, new episode `ca17_acceptable_use` carries the outsider's part and the week, and the present one is left as it is. Costs a mission row, course listings, check-form wiring, title art, a kit ledger entry and a second voicing pass. The only option that leaves Refresher drills untouched.
- Recommended (by the plan): A.

**ca17-2. ca17 in the Refresher drills course.**
- Asked: the seed lists ca17 in Handling data and conduct, the Complete programme, and Refresher drills. Refresher drills is sold as "Twenty short spot-it drills, one per topic: no attack to run", for "sessions under 30 minutes". Under option A, one of its twenty would open with the outsider's part and run about 16 minutes, where the other nineteen run 8. What should the course do?
- Default: ca17 stays in Refresher drills and the description is reworded so it no longer promises that none of the twenty has an attack to run.
- Alternative: take ca17 out, leaving nineteen drills and no acceptable-use refresher; or choose B in ca17-1, which keeps the present short episode for this course.
- Any of these is a Hacktivity seed change with tests (S2).

**ca17-3. Length: 16 minutes, up from 12.**
- Asked: is about 16 minutes acceptable?
- Default: yes. The new parts add about six and a half minutes (the desk 2.5, the week 4) and the old parts lose a little. The course's other full episodes are listed at 15 or 16 minutes; the other reworked ones come to 12 to 17.
- Alternative: hold near 12 by drawing six sort cards instead of nine (about a minute saved; the trailer's card take would need re-recording) and cutting the inbox from six items to four (about a minute and a half; the inbox score changes). Or accept 16 only for the two longer courses by choosing B in ca17-1.

**ca17-4. New engine pieces (the ca17-specific part).**
- Asked: a yes to build the shared-desk scene (the desktop and the week), its validator checks, the one-id validator exception and the generator setting from ca17-1.
- Default: yes, with the three shared pieces (S1) approved and built once under ca11, before ca17.
- Alternative: none within this plan; without the scene there is no rework.

**ca17-6. The ca17 trailer.**
- Asked: the trailer is scripted and voiced, with gameplay takes not yet recorded. Four of those takes drive the kiosk from Start straight to the cards, which stops working once the desk and the week sit in between. Which route?
- Default (a): record the four gameplay takes as scripted before the build. The cut is unchanged and does not show the outsider's part; the script's note that ca17 is "defend only" is corrected.
- Alternative (b): build first, then update the take helper to play through the desk and two Runs of the week. Same cut, more take work.
- Alternative (c): hold the trailer and re-script it to open on the outsider's desktop. New narration and voicing.

**ca17-7. The display name.**
- Asked: the episode is listed as "Acceptable use: spot it". "Spot it" is the course's label for the short version with no attacker part. Keep it or change it?
- Default: left as it is until the owner says otherwise; nothing else depends on it.
- Alternative: "Acceptable use", with the title art and the Hacktivity listing following.

---

## Closing table

| id | episode(s) | short question | default |
|---|---|---|---|
| S1 | ca11, ca08, ca16, ca17 | Build the shared `play` stage, change-of-seat panel and defend practice step, once under ca11? | Yes |
| S2 | ca11, ca16, ca17 | Edit Hacktivity course seed wording (`:226-227`, `:63-65`, ca17 lines)? | Yes, with the batch (ca17: after build) |
| S3 | ca16 (others may use it) | Drop "authorised exercise": course-wide or ca16 only? | ca16 only |
| S4 | all five | Practitioner reads before build? | Yes, before build (ca03: ships on own reasoning) CONFLICT |
| S5 | all five | Voice the new clips (59 at ceilings)? | Yes, after dialogue review |
| ca03-1 | ca03 | Sign-in prompt beat can be lost? | Yes |
| ca03-2 | ca03 | Ring-back step inside the call card? | Yes |
| ca03-3 | ca03 | Look-up while Leila holds (one-day proof first)? | Yes to proof, then build if clean |
| ca03-4 | ca03 | New field `attack.callMode`? | Yes |
| ca03-5 | ca03 | Does ringing the caller's own number cost the point? | No cost |
| ca03-6 | ca03 | Make Leila's ring-back optional on the attack side? | Yes |
| ca03-7 | ca03 | Voices for Gordon and the caller? | Yes, voices picked first |
| ca03-8 | ca03 | Voice the supplier ring-back too? | No |
| ca03-9 | ca03 | Headshot for Gordon? | No new art |
| ca08-2 | ca08 | Build `takeover-clock` ("The first hour")? | Yes |
| ca08-3 | ca08 | Who is the colleague? | Hana Novak |
| ca08-4 | ca08 | Art for her? | One portrait and bust, headshot only |
| ca08-6 | ca08 | Same choice in the defend-only twin? | No |
| ca11-1 | ca11 | Build `sheet-marker` minigame? | Yes |
| ca11-2 | ca11 | Who is the taker? | Unnamed front-desk customer, shared mailbox (plan recommends) |
| ca11-3 | ca11 | Keep one fake in the inbox? | Keep (plan recommends) |
| ca11-4 | ca11 | Remove police-call and own-data inbox items? | Both go |
| ca11-5 | ca11 | Should the ca11 trailer wait for the build? | None stated |
| ca11-8 | ca11 | Make Yusuf the sender (optional, not costed)? | Not done |
| ca11-9 | ca11 | Replay for the notepad? | No replay (plan recommends) |
| ca16-1 | ca16 | Build the reply board? | Yes |
| ca16-2 | ca16 | Accept two differences from the approved trailer? | Accept |
| ca16-4 | ca16 | Name the sender's seat in the mission description? | Keep it |
| ca16-5 | ca16 | "You were number 5 / 7" last card? | Keep it |
| ca16-6 | ca16 | Three asks on the board? | Three |
| ca16-7 | ca16 | Keep the five choices as they are? | Yes |
| ca17-1 | ca17 | One episode or two? | A: one episode (plan recommends) |
| ca17-2 | ca17 | What happens to ca17 in Refresher drills? | Stays, description reworded |
| ca17-3 | ca17 | Accept 16 minutes? | Yes |
| ca17-4 | ca17 | Build the shared-desk scene and validator exception? | Yes |
| ca17-6 | ca17 | Trailer route? | (a) record takes as scripted before build |
| ca17-7 | ca17 | Keep the name "Acceptable use: spot it"? | Keep |

Counts: 5 shared; ca03 9; ca08 4; ca11 7; ca16 6; ca17 6; 37 rows in total.
