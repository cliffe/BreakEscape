# ca05 trailer script r2, review R1 (sell and truth)

Reviewed: `docs/video/scripts/ca05_trailer_script_r2.md` (73.50 s, draft of 29 Nov), with the handover `tmp/handover/ca0/script_ca05_HANDOVER.md` and the checklist `docs/video/recipes/ca-trailer-rules.md`. Read with CA0's settled rulings applied: no living-office ending, n5 kept, and t03b_page_builder_narrow_v3, t05c and t05d approved.

Scenario checked: `scenarios/ca05_signin_pages/scenario.json.erb` at HEAD (last touched 8d3acabe9) and `ink/niamh_doherty.ink`. I opened only the cited ranges: `:175`–`:335` (the five pages), `:398`–`:425` (strings and concept panels), `:460`–`:520` (reduce notes), `:630`–`:645` (seeded mailbox email), `:880`–`:888` (concept cards), `:1305`–`:1314` (Darren's barks) and niamh `:45`–`:58`. To settle what the defend view draws, I read the page renderer in `public/break_escape/js/minigames/inbox-triage/triage-kinds.js` (`:716`–`:840`). Frames viewed: t02 at 16.0, 18.2, 43.4, 45.0, 53.5 and 55.5; t03_page_builder_v3 at 14.2; t07 at 8.0; t04 at 14.0; the last frame of t05_pages_list.default. No SecGen file or exploit guide was opened.

## Verdict

This is a strong draft and the best-shaped thread in the batch so far. The attacker half does the episode's real work in the attacker's own voice: a reason taken from the company's news, three picks that change the page live, the link sent, and the reply. The defend half then opens on the address the viewer just chose. "Now it lands on you" is the game's own heading (`:404`) and pairs well with the red card "You build the fake page". The lesson is the episode's Monday card, said once, over the thing it names. Every narrator line is true of the scenario. The banned words are absent from the trailer's own text, and the crops I could check keep them out of frame.

One Major. v8b "Every one has a padlock." plays over the list, where no padlock is drawn. In the defend view, the padlock is a grey button with the word "Padlock" on it, and it shows only once a page is open. A muted viewer sees five addresses while the caption talks about padlocks. Swapping v8b and n4 fixes this with no new voicing and no change to the runtime.

n5 "The real one looks the same" holds. Rows 1 and 2 share the heading, fields, button, padlock and certificate issuer (`:186`–`:198`, `:221`–`:233`). The script's shot description is wrong about one thing, though: the password manager's fill is hidden behind a button the take never presses (m1).

## Major

### M1. v8b "Every one has a padlock." plays over a list that shows no padlock (S1, T1, M18)

The list shot (45.10–49.30) shows five rows. Each row is an address, a yellow "Web page" tag and a subject (t05 default frame). Nothing is open until the cut. The padlock exists only inside an opened page, and there it is drawn as a button labelled "Padlock" beside the address button (`triage-kinds.js:719`–`:725`, `browserBar`). The builder half shows the padlock glyph (n2). The defend half's padlock beat is the other half of the padlock myth, and that is exactly the beat a muted viewer cannot see. Meanwhile n4, "One sits at the address you chose.", plays over the opened page, where the address is one button among several. On the list it would be the top row's title, and the cursor travels onto it.

Fix (no new voicing, same runtime): swap the two lines and re-split the two shots.
- **list** 45.10–49.70 (4.60 s): **n4** "One sits at the address you chose." Cue 45.30, gate 3.99, ends 49.29, tail 0.41. The cursor's move to row 1 (from shot 2.4) lands on "quayholt-sso.example" while the line plays. The caption "One sits at the address" / "you chose." sits under the row it names.
- **fake** 49.70–53.90 (4.20 s): row 1 opens at the cut, then **v8b** "Every one has a padlock." Cue 49.90, clip 1.728, ends 51.63. Add an M15 inset of the browser bar (the "Padlock" button plus the address) at 2x, labelled ADDRESS BAR, from shot 0.3. The long tail (2.27 s) moves here from the list, where it now gives the viewer time to read the page and the row 1 body line (see m3).
- Total unchanged at 73.50 s. Update the shot rows, the VO table (n4 and v8b cue times), the caption order and the T4 note ("the same trick, now arriving" now rests on n4 over the list).

The read becomes: "Five pages, each behind a link. / One sits at the address you chose. / Every one has a padlock. / The real one looks the same. / Before you type a password, read the address bar." Each line now sits over the picture that proves it.

## minor

### m1. The real-page row says the password is "filled in by the manager"; the take will not show that

`autofill: "filled"` (`:225`) draws nothing on the page. The cue line is created hidden and only appears after "Try your password manager" is pressed (`triage-kinds.js:813`–`:835`). The t05c action list never presses it, and it should not, because that is a second cue the trailer has no time to teach (T2). Fix: in the real shot row, replace "password filled in by the manager" with "the 'Try your password manager' button, not pressed". Delete the n5 truth-check sentence about autofill. With that, n5 rests on heading, fields, button, padlock and certificate issuer (all "Open Certs Ltd", `:188`–`:189`, `:223`–`:224`), and the only difference in frame is the address, plus the body line if it renders (m3). The line then holds.

### m2. The 16:9 address bar wraps mid-domain at the moment the lesson depends on it

In the t05 default take, the address button wraps as "https://quayholt-support." / "example/mailbox". Row 1 (`https://quayholt-sso.example/login?return=mail`) and row 2 (`https://sso.quayholt.example/login`) will break the same way. That splits the very strings n5 and n3 ask the viewer to compare. The NARROW CSS that sets nowrap is applied only to t05d. Fix: add the address rule from `t05b_pages_list_narrow.mjs:18`–`:19` (`flex-wrap` on `.tri-browser-bar`, nowrap on `.tri-address`) to t05c as well, so the address gets its own full-width line at 16:9. Then measure the lesson inset rectangle on the t05c still. At 3x, an address line of about 17 px source comes out at about 51 px, which passes M18.

### m3. Row 1's body line is the best S6 evidence in the episode; frame it and confirm it renders

Row 1's body reads "This is a secure page: look for the padlock in your address bar." (`:184`). The page renderer draws it under the heading (`triage-kinds.js:787`, `.tri-page-text`), but the t05 default frame shows row 4 with no body under its heading. Either the take predates a change or something hides it. Fix: check the first t05c still. If the line shows, keep it inside the fake-shot window above the caption footprint (M18), because it is the hard item spoken by the page itself: a careful person who checks the padlock signs in. If it does not render, drop "and a body that tells the reader to look for the padlock" from the S6 truth check, since the viewer never sees it.

### m4. Chip "Unasked sign-in prompts" misdescribes the episode's case

Darren's prompt is not unasked. He has just typed his password into the voicemail page, and the phone prompt is the attacker relaying that sign-in ("It had passed Darren's password to the real sign-in, and the prompt on his phone was asking him to let that sign-in through", `:423`). His own bark is "Password's in, and now my phone wants me to approve it." (`:1312`). A buyer reading "unasked" pictures prompt bombing, which is ca03's chip. Fix: **"Approving phone prompts"** [23] or **"Phone prompts after a fake page"** (too long at 31, so use the first). Same citations.

### m5. Chip "What you post online" points at the viewer; the reduce notes are about what the company publishes

The cited notes are about Quayholt's public site: "Naming the sign-on system and its address on the public site..." (`:479`), "Publishing the address staff already trust..." (`:500`), "A public change notice hands the attacker a ready-made reason..." (`:514`). Fix: **"What your company publishes"** [27]. Cite `:479`, `:500` and `:514`. `:514` also backs v3, so add it to v3's truth line.

## nits

- **n1.** t1's citation is off by two: the conceptPanel text "the password you captured on the lookalike page is the member of staff's real account" is at `:419` (heading `:418`), not `:417`. The same panel is the better citation for n1 "Her password is yours." than flipDefenderLine (`:406`), which says only that "she began typing her password". Swap the citation. The line itself can stay, because the episode says "captured".
- **n2.** Hook loop. Darren's voicemail sign-in (`:1305`) opens the trailer and is never resolved. The lesson answers it in principle, and the owner has ruled out an office ending. Leave it. If R2 finds a spare beat, a one-word chip is not worth it either.
- **n3.** "Now ... Now" within about 4 s: Niamh's "Now take the other seat..." and then the card "Now it lands on you". Both are the game's own words, and the card title is approved. No change; it reads as a turn, not as filler.
- **n4.** Send 9:16 window (x 500–1040, y 120–1080). The "Send as Red-team analyst <analyst@quayholt.example>" value sits at about y 100–114 on the t02 43.4 and 45.0 frames, so the margin is about 6 px. The window cannot move down, because it already ends at the frame's bottom edge (960 px tall at 1.125). Check one still. If any glyph of that row shows at the top edge, cover the top 10 source px with a band, as on the niamh shot.
- **n5.** Research 16:9 window (y 270–810) cuts through the bookmark tiles ("Quayholt Insurance / quayholt.example", y about 250–295) at its top edge, leaving half a line of text. Use y 300–840. The news block (y 490–620 with the "Noted" line) stays central.
- **n6.** Topic and build at 16:9 show the builder's step row "✓ Pretext · 2 Build · 3 Score · 4 Send · 5 Inspect" (y about 168–197). These are tab labels, not a score (S7 holds), and "Pretext" is the game's word, not the trailer's (W5 covers narration). Leave the build at scale 1. For topic, a window starting at y 200 drops the row at no cost.
- **n7.** The defend page at quayholt-sso.example ("Quayholt Single Sign-On", Work email, "Sign in") does not look like the page built in the first half ("Session expired", Q logo, "Sign in again"). n4 claims only the address, so this is true. Mention it in the T4 note so R2 does not read it as a continuity slip.

## Checks that pass

| Check | Result | Evidence |
|---|---|---|
| Hook (T6) | pass | t07 at 8.0: Darren seated, bubble "Voicemail's come through by email. Signing in to hear it." whole; bark `:1305`. Topic without the title. |
| t1 (T1) | true | 7 words. conceptPanel `:419`. Plays over the finished copy (t03 v3, builder still up at 14.2: topic out point confirmed, handover open item closed). |
| v2, red card (S3) | true | the attack seat builds and sends one email (brief `:402`, one message) |
| v3 | true | t02 16.0 and 18.2: "We are upgrading single sign-on this month..." and "Noted". reduceNote `:514`. Browser still up at 18.2: research out point confirmed, handover open item closed. |
| v4, v4b, n2 | true | brief `:402` "from ready-made parts ... choose the web address it would sit at". t03 14.2: Quayholt, quayholt-sso.example and "Show a secure padlock" picked. The builder's own text: "A padlock means the connection is private to whoever owns the address. Fake sites can show one too." |
| v5 | true | t02 45.0: To "Hana Novak (Claims handler)", Link "Sign-in page — attached". Ask line "There's no rush: sign in through the link when it next suits you." (calm, pattern level, A2) |
| n1 | true | reply "Thanks, I'll sign in through that link." (t02 55.5). "the password you captured" (`:419`) |
| Niamh | true | niamh `:52`, word for word in the t04 bar |
| Blue card "Now it lands on you" | pass | flipHeading `:404`. Title only (S1). Follows Niamh's "pages that land behind links like yours", and pairs with "You build the fake page". The game's own words, no furniture (T8). |
| v8a | true | defendIntro `:415` "Five pages are open, each from a link." |
| v8b | true (picture fails: M1) | `"padlock": true` on all five (`:187`, `:222`, `:253`, `:286`, `:321`) |
| n4 (T4) | true | row 1 url `:186` is the address picked in t03 v3 |
| n5 | true once m1 is applied | rows 1 and 2: the same heading, fields and button (`:193`–`:198`, `:228`–`:233`), padlock, certificate issuer "Open Certs Ltd". Autofill is hidden until pressed. |
| n3 lesson (T2) | true | mondayCard `:412` and niamh `:48` ("Read the address bar before you type a password."). One lesson. The padlock beats feed it and do not compete with it. |
| S6 | pass | the real row against the fake: the same look, both padlocked. Row 1 even tells the reader to check the padlock (`:184`, see m3). Verdict buttons and tally hidden (CSS in `t05_pages_list.mjs:21`–`:22`). |
| S7 | pass | no tally, score, verdict or debrief in frame. The step tab "3 Score" is a label (n6). |
| S2: attacker voice | pass | four imperatives (v4, v4b, n2, v5) and "gives you a reason". The trailer text has no audit, authoris, booked, test, scope, red team, pen test, exercise, engagement or assessment. Every grep hit in the script file is in the notes, the framing notes or the requested-changes table. |
| Banned words in frame | pass on the frames checked | **reply**: t02 55.5. The "Red team lead / Authorised exercise: Quayholt ..." row is at x about 516–816, y 236–272. The list pane edge is x 816. The 16:9 window starts at x 826, 9:16 and 1:1 at x 836. The header "Red-team analyst <analyst@quay..." is at y 86, above every window's y 170. At 53.5 (pre-open), the reader pane shows "Select a message to read it." and the new-mail banner is at y 137, above the crop. **send**: "Send as Red-team analyst" is at y about 107. 16:9 and 1:1 start at y 540; 9:16 at y 120 is tight (n4). **research**: no banned text in the whole frame (t02 16.0, 18.2), so 9:16 at 0.5625 and 1:1 at 1 are clean too. **hook, niamh**: clean (t07 8.0, t04 14.0). "Break Escape" appears in no frame viewed. "and that's the point" appears nowhere. |
| Real cases | pass | none named. Every domain is `.example`. |
| UK English, W1 | pass | "authorised" (notes), no -ize. "Cyber Security" is not used. |
| T7 | pass | ends on the lesson, then the close |
| T9 | pass | the builder is this episode's own image, and the three picks change the page live |
| S4, S5, W3, W4 | pass | the batch `only` and `cta` clips, v1 shared, three chips at 28 characters or fewer (wording: m4, m5) |

## CA rubric (0 to 3, scored on what the trailer shows a viewer)

| Item | Score | Evidence |
|---|---|---|
| A1 correct | 3 | every narrator line matches its cited line. The only stretch is n1 ("began typing", `:406`, against "captured", `:419`), and the episode supports the stronger reading. |
| A2 safe takeaway | 3 | pattern level: the send crop shows only the calm ask line and the link chip. No readable full lure. The lesson matches mondayCard `:412`. |
| F1 hook | 2 | on topic in the first frame (Darren about to sign in from an emailed link), but the cost is not voiced until t1 at 10.6 s |
| F2 challenge | n/a | not visible in a trailer |
| F3 agency | 3 | three picks in the build shot each change the page on screen (service at shot 1.30, address at 3.00, padlock at 5.20: "Not secure" turns to the padlock) |
| F4 world | 2 | Darren's office with four staff in frame, Niamh's portrait, Hana named and replying. The other shots are panels. |
| F5 pace | 2 | shots of 3 to 7 s with a change in each. The list holds 4.2 s of cursor travel, which M1 puts to work. |
| F6 want to play | 3 | the build-then-send loop with a reply that lands ("Thanks, I'll sign in through that link." then "Her password is yours.") is the draw, and the turn "Now it lands on you" sets up a second game |
| O1 attacker goal and method | 3 | goal (her password) and four steps: reason from the news, build, address and padlock, email the link |
| O2 attacker reasoning | 3 | why it works is shown, not stated: the company's own news gives the reason (v3), the padlock is a free pick (n2), and the real page looks the same (n5). There is no blame on Hana. |
| O3 transfer | 3 | "Before you type a password, read the address bar." over a 3x inset of that bar, on the page the viewer built |
| O4 tone | 3 | no fear framing, no blame. The stakes are in the attacker's voice ("Her password is yours."). |
| P1 see it play out | 2 | the attack lands in the world (Hana's reply), then the same trick reaches a new inbox and the habit is shown on it. The viewer does not see the habit's outcome. |

Total 32 of 36 on the 12 items scored (F2 not scored), with no zero. Accuracy 3, fun 2.4, USP 3. The offensive angle comes through as clearly as in any CA script so far. Fun is held back only by the panel-heavy defend half, and M1 gives that half a picture for every line.

Rubric usefulness: F5 and P1 found M1 (the list hold showed nothing the line was about). A2 confirmed the send crop stays at pattern level. No rubric item found m1 to m5. Those came from the truth checks.

## Not checked

The take frames for t03b_page_builder_narrow_v3, t05c and t05d (not recorded yet), the 9:16 and 1:1 framing of the builder shots, gates and the beat grid, caption footprints, the close card, and the voice of the batch clips. Those belong to R2 (silent viewing and timing) or to the take stage. I did not confirm why the t05 default frame shows no body text (m3).

## Counts

B 0 · M 1 · m 5 · n 7
