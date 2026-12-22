# House rules: Cyber Aware episode trailers

27 Nov 2026. These rules govern the re-script of the Cyber Aware (CA) episode trailers as one batch: ca01, ca02, ca03, ca06, ca07, ca08, ca10, ca11, ca12, ca13, ca15, ca17, ca20. ca16 is outside the batch; its approved script is `docs/video/scripts/ca16_trailer_script_r2.md` and is the worked example for layout, together with `ca15_trailer_script_r5.md`.

Sources: the owner's adopted rules (27 Nov), the two script reviews (`tmp/handover/ac0/ca_trailer_script_review_A.md` and `_B.md`), the owner's verdicts quoted in the ca12, ca15 and ca16 scripts, and the logs in `docs/video/logs/ca*_VIDEO_LOG.md`. A note that came up twice is written here as a rule.

**Precedence.** Where this file and `course-trailer.md` disagree, this file wins for CA episode trailers. Four things in the recipe are replaced: "Narrator: none on episodes" (now rule S1), the long "Spoilers for CA" off-screen list and the "no spoken answers" habit that grew from it (now S7 and W7), "No URL" on the end card (now W3), and three-bullet chapter cards that carry the points (now S1). Capture, takes, lint, loudness, `.srt` and the review-round process in the recipe and in `GUIDELINES.md` still apply.

How to use it: a script reviewer goes down the checks and marks each pass or fail. A fail on any S, T or W rule is at least a Major. M rules are lint-level: a fail blocks the render, and most are caught by `lint-edit.mjs`.

## S. Selling

### S1. The narrator sells, start to finish

Every beat that makes a selling point has narrator VO over footage. Points are never put on a bullet slide. Chapter cards stay (red for the first half, blue for the second, as the owner asked on ca12 round 1), but a card is a title, or a title plus the topic definition, and the narrator speaks across it.

Why: the owner's rule for CA trailers. A card that lists points stops the film and reads as a slide deck.

Check: no card or slide holds a selling point that the narrator does not say. No shot longer than 4 s is without a narrator or cast line, the close card excepted (4 s is a proposed threshold, not an owner figure). Fail if any card has bullets that are claims about the course.

### S2. The offensive angle is the pitch, in the attacker's own words

The trailer shows the learner doing the scammer's or intruder's job, then taking the defender's seat. The first half is told as the attacker would tell it: "Write the email as the supplier", "Build a cover story", "Write a phishing email to back up a cloned call" (the owner's own rewording, ca07 log, 24 Nov). The audience is general staff and the people who buy training for them. Never frame the first half as a security audit, an authorised test, a booked test, a pen test, red teaming or "scope".

Why: this is the course's selling point, and words from the security trade tell a general viewer the film is for someone else.

Check: search VO, cards, chips, tabs, captions and insets for audit, authoris, booked, test, scope, red team, red-team, pen test, exercise, engagement, assessment. Any hit in the trailer's own text is a fail. In-game text that carries those words (the ca12 letter, the brief panels that say "authorised exercise") is kept out of frame or cropped. The first half has at least two narrator lines in the imperative or first person from the attacker's side.

Note for reviewers: the rubric's A2 "safe takeaway" gate was being met by showing the authorisation on screen (ca12 r3 red-card bullets, ca15 r5 chip). Under this rule A2 is met by staying at pattern level, with no readable lure that could be lifted.

### S3. Never claim an attacker seat the episode does not have

ca20 had no attacker to play before the café rebuild (that first half was "make the everyday choices, see where they led"). Superseded on 4 Dec: see the update below.

Update 28 Nov (caepfix rework): ca11 (the stranger with the wrong Sam's file, on the notepad) and ca17 (the converter on the dispatch PC) now have real attacker seats, so their trailers may say so and use the ATTACKER tab.

Update 4 Dec (BE0 decision on the ca20 r9 script, the owner may overrule): the rebuilt café gives ca20 a real attacker seat. The learner hides a pocket rogue access point in the window plant, copies "BeanBarrow Guest", picks the sign-in page and catches a regular's work password on the box's log (`scenarios/ca20_remote_and_mobile_working/scenario.json.erb` about `:1505` to `:1569`). The ca20 trailer may say "you play the attacker" and use the attacker tab. The offensive angle is the CA USP (owner's standing direction).

ca15 is the exception (owner, 27 Nov, on the ca15 r5 script: "they play the attacker to understand the threat AND the defender"). Its USB drop is a real attacker seat: say "you play the attacker", then "you defend". Keep it short and in proportion to the episode: do not present the drop as most of the episode or make it the opening hook.

Why: both reviews marked these trailers honest because they did not claim it, and review B failed ca15 r3 for overselling the USB drop.

Check: for each "attacker" claim in VO or on a tab, the scenario has an attack the learner builds and sends. ca11, ca15, ca16, ca17 and ca20 have attacker seats (see the updates above; ca16's is the reply board, where the learner sends the outsider's offer to eight staff). ca19 has none, so its trailer carries no ATTACKER tab.

### S4. Keep the "The only..." line

Each trailer carries one line in the form of the product trailer's "The only security awareness training where your staff play the attacker first." It is spoken, once, late (over or just before the close), and can also sit on the close card.

Why: the owner's decision. Review B asked for it to be dropped as unprovable; the owner kept the style.

Check: exactly one line that starts "The only". It makes a claim about the course, not the episode, so it stays true on episodes with no attack seat. It is not used as the topic line or the lesson. Wording (owner, 27 Nov, caonly): episode trailers use one fixed line, "The only security awareness training where you play the attacker first."; the product trailer keeps "your staff" (it addresses the buyer). If the late position cannot pass its gate next to the CTA, it may open the trailer instead; say so in the script's owner questions.

On the close card (owner, 27 Nov, b2closeline): when the line sits on the card it goes under the wordmark. Put it on the card where it suits the episode. Each episode's own close text is good as it stands, so trailers may differ: some carry the "only" line on the card and some keep their own close text.

### S5. "Also inside:" shows the episode is wider than the one lesson

Default: a text-only chip row on or just before the close card, "Also inside:" then two or three topic chips. No VO mentions it. It is a text layer in the edit list (chips or card lines), never burned into a take and never spoken, so the topics can change without a re-voice or a re-take.

Why: review B found that episodes carry more than their title and that trailers trying to show all of it came out muddled. The trailer follows one thread (T3); the chips tell a buyer what else they get.

Check: the row is present; it has two or three chips; each chip is at most 28 characters and names a topic that is in the scenario files (cite file and line in the script); no chip repeats the featured lesson; nothing in `vo[]` refers to the chips; in 9:16 the chips stack one to a line.

**Option B, proposed beside the default: "Also inside" over footage.** The same chips, each over a one-beat shot of that topic from the episode (about 0.6 s each, 2 s in total), straight before the close card. It proves the breadth with pictures, which a row of words on a card does not. It costs a take per topic and about 2 s of runtime, and changing a topic later means a new shot (still no re-voice). Owner ruling (27 Nov, carulemore and cainsideb): the chips are confirmed. Use the text row by default, and use shots only where the takes already exist; no new takes for the chips. The chip wording and the 28-character limit are the same in both, so an episode can move from one to the other without touching the script.

### S6. Show a choice a viewer could get wrong

When the verdict buttons or a choice list are on screen, they sit over a hard item: ca01's calm bank change, ca10's honest tick box, ca12's colleague with no badge, ca17's football at lunch. Do not hold a two-option list where the unsafe option is plainly a blunder; crop to the situation and show the pick as an action.

Why: the owner's "what do they learn if they get it right from the start?" concern, raised in both reviews (A pattern 9, B pattern 5).

Check: for each shot with choices in frame, the script names the item and says why a reasonable person could pick wrongly. Fail if the right answer is obvious at a glance.

### S7. CA spoilers are fine

The trailer may show and say the trick, the tell, the lesson and the defence. What stays off screen is short: scores, tallies ("0 of 6 sorted"), grades, debrief pages, and a full worked lure that could be copied and sent.

Why: the owner's rule. Review A found that nine of eleven trailers never said what the threat does or what to do about it, because the scripts were avoiding spoilers.

Check: no score, tally, grade or debrief page in frame. No rule in the script's own header forbids stating the lesson.

## T. Telling it clearly

These come from notes that recur in reviews A and B and in the owner's verdicts on ca15 ("a very confusing train of half-concepts") and ca16 ("comes across as muddled").

### T1. Define the topic in plain words, over footage that shows it

Before or with the title, one sentence says who does what to you and what it costs: "Someone rings IT, says he's you, and asks for a new password." When the title is a term of art (shadow IT, insider risk, acceptable use, misdirected data, tailgating, CV lures) the topic shot carries the name and a definition of at most 12 words. The line plays over footage of the thing, never over a brief panel or a walk to the water cooler.

Why: A pattern 2, B pattern 1, and both owner verdicts. "This episode: X" names a title and explains nothing.

Check: a first-time viewer can answer "what is this, and why should I care?" from the topic line alone. Count the words of the definition. Name the footage under it.

### T2. One lesson, said aloud once

The trailer states its one lesson in the narrator's words or a cast member's: "A real CV just opens. One that asks for an extra step is the trap." Prefer a line the episode already has.

Why: A pattern 1, B pattern 2. The trailers that state a defence (ca09, ca04, ca01's end line) were the clear ones.

Check: the script marks one line as the lesson. A viewer could repeat it. There is not a second, different lesson elsewhere in the cut.

### T3. One thread, and the title's own sub-topic

Every beat serves the idea in the title. The episode's other topics go to the "Also inside" chips (S5). A second attack squeezed into one line ("The sign-in still needs his phone. Keep asking.") is cut or given to the chips.

Why: B pattern 8, A on ca03 and ca08, the owner on ca15.

Check: write the thread as one sentence at the top of the script. Each shot's row says how it serves that sentence. Fail if any narrator line introduces an idea that is neither set up before it nor paid off after it.

### T4. The second half opens on the trick from the first half

The item opened in the defend half is the same trick the viewer has just watched being built or chosen.

Why: B pattern 4 (ca20's Wi-Fi, ca13's voicemails and video calls, ca15 r3). This rule is already in the ca15 r5 and ca16 r2 house rules.

Check: name the first-half trick and the defend-half item side by side in the script. They match.

### T5. Choice-led episodes: two picks at most, each followed by its consequence

For ca11, ca15, ca17 and ca20: at most two picks, both cases of the same idea, each followed straight away by what it led to. No "pick, pick, pick, then three consequences".

Why: B pattern 3, and B's finding that ca15 r3 split a pick from its consequence by 31 s.

Check: count the picks. The shot after each pick is its consequence.

### T6. The hook is about the topic

The opening line or image is the topic. A cast bark is not chosen because its audio happens to be cached.

Why: A pattern 4 ("Phones haven't stopped today." on fake downloads).

Check: cover the title; the hook alone hints at the topic.

### T7. The ending closes its own loop

The trailer does not stop on a colleague's line that needs the episode to make sense. A good shape: the colleague's question, one narrator sentence with the principle, then the close. No "Then a colleague asks." as a lead-in.

Why: A pattern 3 (eight scripts ended on an unanswered bark); B on ca18 and ca20.

Check: read the last cast line cold. It is a real question about the topic, and something answers it before the close card.

### T8. No game furniture, and no describing the screen

Narration, cards and chips use words a viewer who has never seen the game would understand. Out: "pack", "tracker", "session note", "the meter", "It landed.", "the other seat at the kiosk", "pin", "the desk inbox", "Sort the networks and pages", panel names as chips, counters. Filler pairs go too: "Some are real. Some are traps.", "Texts, notices and an email.", "You decide what to do with each."

Why: the owner on ca15 ("unusual terms like 'pack'"), A patterns 5 and 6, B patterns 2 and 7.

Check: every noun in VO, cards and chips makes sense with the game unseen. No narrator line only names what the panel shows. The banned list in `ca15_trailer_script_r5.md` line 14 is the starting list.

### T9. One attack image that only this episode has

The first half shows the picture that belongs to this episode (ca03's call, ca12's door, ca13's hidden line). The shared research page and email builder are kept short. The footage matches the title: a trailer called "Cloned voices" shows or plays a cloned voice.

Why: A patterns 7 and 10, and A's Major on ca07 and ca10 (title promises downloads, none shown).

Check: the script names the episode's own image. Research plus builder footage totals 6 s or less unless the builder is that image (6 s is a proposed figure).

### T10. Say what this episode adds when the defence is shared

ca01, ca04 and ca07 end at "ring back on a number you already hold". Each says what is new: a supplier, the boss, a voice.

Why: review A, twice (series note and pattern 8).

Check: for ca01 and ca07, one line carries the difference.

### T11. True, and no stronger than the episode

Every narrator claim is true of the episode's ink and scenario. No absolutes the course cannot keep ("never blamed"), no cause and effect with the middle missing, and blame placed where the lesson is. Problems with the episode itself go in the script's "Episode text changes requested" table, not into the trailer.

Why: B pattern 9; A on ca00 v13 and ca10's feedback text.

Check: each narrator line cites the scenario or ink line it rests on. No "never" or "always" without one.

## M. Mechanics already in use

| # | Rule | Why | Check |
|---|---|---|---|
| M1 | Pixel-art output scale is a whole multiple on every gameplay shot: 16:9 and 1:1 at 1, 2 or 3; 9:16 at 0.5625, 1.125 or 1.6875. Crop centres on whole source pixels. No push-ins on gameplay. | Fractional scales smear pixel art. | Every shot row gives three scale values from those sets. No `zoomTo` or animated scale on a gameplay shot. |
| M2 | Zoom less on NPC chats: 1 / 1.125 / 1 unless the script argues for more. | The portrait view is already close; more zoom crops faces and the bar. | Chat shots sit at the lowest scale that keeps the speaker and line in frame. |
| M3 | VO gate, both reads: rate read = words x 0.57 s; stops read = words x 0.495 s + 0.3 s for each internal stop. The longer read governs. Each line ends at least 0.3 s before its cut or the next line. At most 3.0 words a second in the script estimate. A real take that comes out faster may stay if its transcript matches word for word and it sounds unhurried (accepted up to 3.5 words a second, 27 Nov). Re-roll a take that is rushed or drops a word. If every take says the line the same different way, change the caption to match the take. | Estimates were short of the real reads (v1: 9 words, 5.112 s). | The VO table shows words, stops, both reads, the window and the slack for every line. No negative slack. |
| M4 | A voiced clip over its gate is swapped for its reserve line. It is never trimmed, sped up or given time from a neighbour. | A trimmed read sounds clipped, and a shifted one breaks the beat grid. | Each line at risk has a reserve line written, counted and gated in the script before voicing. |
| M5 | Small burned captions on every narrator line, in all three aspects (cast lines: M11). Size (owner, 27 Nov, cacapsize): one step down from the current CA caption size, shown on the first render of the batch for the owner to check. Each caption line is at most 28 characters, with no exception in any aspect. The same limit applies to chips, card lines and the close card. A narrator line whose exact words the card shows for the whole line may use `onCard: "hide"` (as M12 allows for cast lines); the card text then is its caption. | The course page plays muted; long lines shrink or overflow in 9:16. | Every caption line in the script shows its count. The lint passes at 28. Breaks fall between phrases, not inside one ("client / list"). |
| M6 | A cast line on a gameplay shot: `\n` in `lines[].text`, `caption_breaks: true` on the shot, and no speaker prefix. | The default cast caption ignores `\n`, and the prefix counts against line 1. | Each cast-line shot has the flag and no `speaker`. |
| M7 | A narrator line: plain spoken text in `vo[].text`, the same words with `\n` in `vo[].caption`. The flag in M6 does nothing here. | `CaVo` reads the caption field. | Each `vo[]` cue with a caption over 28 characters has a `caption` with breaks. |
| M8 | Chapter-card body lines break on `\n`. A chapter card holds a title and, at most, the topic definition (S1). The last line gets 2.0 s on screen. | Same 28 limit; reading time. | Count each body line; check the reveal times. |
| M9 | No narrator over a cast line, and none while verdict buttons are on screen. No em or en dashes in VO text. | Two voices at once; the TTS reads dashes badly. | Compare `vo[]` times with `lines[]` times; search VO for dashes. |
| M10 | Cuts sit on the track's beat grid. Length 70 to 75 s. Narrator voice Sulafat, in the ca15 style. −14 LUFS, music ducked under VO. | As the refined scripts. | The beat table gives beats and seconds; the total is in range. |
| M11 | The game's own subtitle bar is never doubled by a burned caption. Owner, 27 Nov (cacapsize): where an NPC speaks, the game's own burned-in subtitles ARE the caption, with no trailer caption on top and no mask, and that subtitle stays on screen for the whole shot (b2ca12fast). Narrator VO keeps the CA caption (M5). In a world-view shot, the NPC's speech bubble counts as the game's subtitle when it shows the whole line, stays up while the line plays, and its text is at least about 32 output px (M18). If any of those fails in a given aspect, that aspect keeps a burned caption until the take or framing is fixed (CA0, 27 Nov). | `GUIDELINES.md`: one subtitle layer. | Frame check of each cast-line shot in 16:9. |
| M12 | Cast lines (owner, 27 Nov, replaces the CA0 ruling): a voiced cast line is captioned by the game's own subtitle in the take (M11), not by a trailer caption. Retakes keep the game's subtitles on. A cast line with no game subtitle in frame (a cropped or reused take) is a minor until it is retaken; until then it keeps a burned caption so a muted viewer still gets the line. | One caption layer a muted viewer can rely on. | Every cast cue is in the `.srt` and on screen; retake specs list the bubble hide. |
| M13 | The close card (`ca-close`): always give an explicit `ca.timing` (seconds from the close's start). With `ca.stages.split` set and no timing, the default stretch puts the tag after the split and stage 1 (chips, `only`) never shows (CA0 still probe, 27 Nov). Use the logo wordmark `["HACKTIVITY","CYBER AWARE"]` and `layout {"1:1": {"mark_y": 0.14}}` as ca16 does: with three stacked chips 0.14 is needed (text about 32 px); a close with fewer chips may use 0.08 for 40 px text, checked by still (ca02 R4 timing). Text that is spoken should be on screen by the time the voice starts. Stage 1 carries the fixed line as `ca.only` (three lines) and its VO cue has `onCard: "hide"`: a 3-line burned caption on stage 1 covers the name and chips at 1:1 (ca12 R2 timing). Probe 2 (`timing {slide_end 0.4, shrink_end 0.8, text 0.8, url 0.9, tag 1.0}`, three chips, `only`, cue hidden) fits all three aspects with no overlap. Every VO cue that overlaps the close needs `onCard: "hide"` if its words are on the card: `CaClose` reserves caption space for any cue without it and ignores `ca.vo_caption`, so the card text shrinks (ca06 R4 still). | Lint passes while stage 1 is empty; 1:1 has the least room. | Lint a probe edit, then one still per aspect at stage 1 and stage 2. |
| M14 | 9:16 crop geometry (`timeline.js` visibleRect): zoom 0.5625 shows 1080 px of source width, 1.125 shows 540 x 960, 1.6875 shows 360 x 640. Panels go at 0.5625; narrow takes are recorded at about 520 px wide for 1.125. | Several scripts had the widths swapped and clipped their panels. | Each 9:16 window states its source rectangle from this table. |
| M15 | An edit-layer inset of a real game sprite or panel is allowed at a whole-number scale, labelled by its chip or caption. Nothing drawn that the game does not draw. | Some tells (a sticker on a 16 px notice) are too small at gameplay scale. | Inset scale is an integer; the source is a rectangle of the take's own frame (`CaInset.tsx` has no sprite-file source), scale 1.5–4 by lint, label at most 20 upper-case characters (longer words go on `seat.chip`). Timed chips use `seat.chips [{from,to,text}]`. |
| M16 | Batch clips (CA0, 27 Nov; voiced 27 Nov: `only.mp3` 4.752 s, `cta.mp3` 3.048 s trimmed, spares `only_b` 4.896 s and `cta_c` 2.880 s; `cta_b` rejected, it says "Hackademia"; brand word awaits a listen by the owner): the fixed line "The only security awareness training where you play the attacker first." and the CTA "Learn on Hacktivity.co.uk." are voiced once for every episode, Sulafat, into `~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/only.mp3` and `cta.mp3` (raw in `ca_batch/vo/Sulafat/`). Scripts cite those paths, not per-episode ids such as v28/v29 or v30/v31, which already name other lines in some episode folders (ca16 `v13.mp3` is "Make the calls…", not the fixed line). Each script states its ceiling for both clips and the one-beat fallback if a clip comes in over it. | Same words, one take, no id clashes. | `ffprobe` both clips; every script's ceiling ≥ the measured length, or its fallback applied. |
| M17 | Re-time after voicing (CA0, 27 Nov): once clips are measured, each voiced shot is cut to the fewest whole beats that give 0.2 s lead, the clip, and at least 0.8 s tail (cards and holds that carry text keep their reading time). Freed beats go first to the shot the reviews called tight (a pick, a reply), otherwise the cut gets shorter, staying inside M10. | Forecast gates leave seconds of still picture after the voice ends. | The edit lists each voiced shot's lead, clip and tail from measured lengths. |
| M18 | Must-read panel content sits above the narrator caption's footprint (about the lowest 26% of the frame with a 3-line caption, less with 1–2 lines) in every aspect, or the caption moves (`voPos` top) for that shot. Game text that carries the point is never smaller than about 32 output px; use a take-frame inset (M15) or a closer zoom if it is. | Captions cover the thing the line is about; 16 px game text is unreadable muted. | Stills per aspect of every panel shot; the framing table states the text's output size. |

## W. Wording

| # | Rule | Why | Check |
|---|---|---|---|
| W1 | UK English. "Cyber Security" is two words. | House style. | Search for cybersecurity, cyber-security, -ize, color, license (noun). |
| W2 | "Break Escape" never appears on screen: not on cards, chips, captions, or readable in a take. | The product is sold as Hacktivity Cyber Aware. | Search the script and edit list; frame-check the takes for the name in the game UI. |
| W3 | The call to action is "Learn on Hacktivity.co.uk": on the close plate, and as the last words of the closing VO. | One CTA, the same everywhere. | Exact string match, capitals included. No "Play now", no other URL. |
| W4 | The opening line stays "Hacktivity Cyber Aware: Security awareness training you can play." unless the owner changes it for the batch. | It is voiced once (5.112 s) and shared by every trailer. | The line is v1 and reuses the cached clip. |
| W5 | Plain words over trade words: "cover story" not "pretext", "pretending to be" not "impersonating", "firm" not "practice". Trade words are fine when they are the attacker's own and the picture explains them ("phishing email"). | General audience (S2), B pattern 7. | A non-specialist reader marks any word they would not use. |
| W6 | Spoken lines contain no printed variables and no text that differs per viewer. | The TTS cache is keyed on text (`AGENTS.md`, standing rules). | Every `vo[].text` is a fixed string. |
| W7 | The script file carries no rule that forbids saying the lesson ("no spoken answers", "never what to check"). | Those two lines caused most of review A's findings. | Search the script header. |

## Script layout

Follow `ca16_trailer_script_r2.md`: status and owner note; the thread in one sentence (T3); beat table; VO table with gates and reserve lines; burned captions with counts; cards and chips, including the "Also inside" row; framing per aspect; takes; notes for the edit; owner questions; episode text changes requested. Review rounds run as in `course-trailer.md` step 4, with this file as the checklist.

## The batch: where each script stands

Thirteen episodes are listed in the batch brief (the brief says twelve). "Breaks now" lists the rules the current script fails; every script also fails S4 and S5, because no current script has a "The only..." line or an "Also inside" row, so those two are left out of the column. None states scale values except ca12 r3 and ca15 r5, so M1 and M2 are unproven elsewhere.

"Also inside" candidates were checked against the scenario files. G means the line was confirmed directly; R means a reader cited the line and it was not re-opened. Paths are under `scenarios/`; "att" is the base folder and "def" the `_defend` folder. Final chip wording is for the re-script.

| Ep | Current script and state | Breaks now | Featured thread | "Also inside" candidates |
|---|---|---|---|---|
| ca01 | `ca01_trailer_script.md`, round 4, 73.1 s. No log entry; render status unconfirmed. | T1 (topic is a fragment), T8 ("It landed."), T6, T11 ("and a rush" contradicts the calm item), M3 and M4 (old 2.3 w/s estimate, no reserves) | A supplier's bank details "change" | "Look-alike addresses" (att `scenario.json.erb:170`, G); "Calm requests, no rush" (def `:206`, G); "Urgent payment requests" (att `:281`, R) |
| ca02 | `ca02_trailer_script.md`, round 1 after review, voiced 23 Nov, retakes 26 Nov, 72.5 s. Header is stale. | T2 (no lesson), T7 (ends on Chidi with no question), T8 (filler pair, "kiosk"), M5 (cast captions of 30 and 32), M3, M4 | A CV that needs one more click | "Password-protected zips" (att `:391`, G); "Fake sign-in links" (def `:192`, G); "Researching the recruiter" (att `:583`, R) |
| ca03 | `ca03_trailer_script.md`, round 1 after review, call voiced 24 Nov, 77.59 s. | T1 (Blocker in review A), T2, T3 (three half-ideas), T7, T8 ("The meter"), M5 (31), M10 (over 75 s), M3, M4 | A stranger rings IT as you | "Sign-in prompt floods" (def `:5` and `:307`, G and R); "Fake supplier support" (att `:384`, G); "Details found online" (def `:202`, G) |
| ca06 | `ca06_trailer_script.md`, voiced 23 Nov. Shipped: owner verdict "ship" on r1.1, finals exported 25 Nov (`ca06_VIDEO_LOG.md`). | T1, T2 (no threat, no defence), T8 (filler lines), M5 (30), M3, M4 | A QR code you cannot read before you scan | "Parcel fee texts" (att `:185`, G); "'New number' texts" (def `:264`, G); "Reporting to 7726" (def `:136`, G) |
| ca07 | `ca07_trailer_script.md`, v4 reworded by the owner and re-voiced. Shipped: v3.1 finals exported 25 Nov (`ca07_VIDEO_LOG.md`). | T9 (title is voices, footage is the email builder), T7 ("Then a colleague asks."), T10, M5 (33; the caption list still shows the old v4), M3, M4 | A voice you know, copied | "Faked caller numbers" (att `:421`, R); "'Keep it between us'" (def `:154`, G); "Bank-change requests" (att `:253`, R) |
| ca08 | `ca08_trailer_script.md`, round 2, not voiced, 66.6 s. | T1, T2 (first steps never said), T7, T8 ("Some are ordinary."), T9, M10 (under 70 s), M3, M4 | Someone else is in his account | "Leave the device as it is" (def `:41`, G); "Fake IT notices" (att `:547`, R); "No blame for reporting" (def `:394`, R). Thin: the first steps are the lesson itself, so two chips may be all it carries. |
| ca10 | `ca10_trailer_script.md`, voiced 23 Nov. Shipped: verdict "ship" on r1.1, finals exported 25 Nov (`ca10_VIDEO_LOG.md`). | T1 (Blocker: the paste trick is never said), T9 (no download shown), T6, T8 ("Seven pages, one morning."), M5 (30), M3, M4 | "Prove you're human": paste, Enter | "Fake update pages" (def `:123`, G); "Fake alarm screens" (att `:225`, G); "Files named .pdf.exe" (def `:388`, G); "Browser extensions" (att `:226`, G) |
| ca11 | `ca11_trailer_script.md`, round 1 plus fixes, voiced 23 and 25 Nov, 71.7 s. | T1 (term not defined), T3 (Blocker: the misdirected email is hidden), T5 (picks not one idea), S6 (obvious two-option list), M5 (32, 30), M3, M4 | The email sent to the wrong Sam | "Callers posing as police" (att `:208`, G); "Payroll detail requests" (att `:252`, G); "Redact before you send" (att `:467`, G) |
| ca12 | `ca12_trailer_script_r3.md`, round 3, 26 Nov, two cuts (ca12b leads), 75.66 s. No edit list, no render. | S2 (red-card bullets "A booked test, signed off", "Scope: ...", AUTHORISATION inset, "red team"), S1 (bullets carry points), T1 (tailgating not defined in the lead cut), T3 ("talk your way in" then "Or skip the desk"), M10 (over 75 s) | In behind a member of staff | "Fake fire inspectors" (att `:428`, G); "Unlocked screens" (def `:100`, G); "Colleagues with no badge" (def, R: review B m5) |
| ca13 | `ca13_trailer_script.md`, round 1 after review, voiced 23 Nov, 70.3 s. | T4 (defend half adds voicemails and video calls), T1 (why it matters is unsaid), T8 ("kiosk"), M5 (32), M3, M4 | The assistant believes what it reads | "Faked voicemails" and "Faked video calls" (att `:5`, G; def `:413`, R); "Pasting into chatbots" (att `:581`, G, thin: one hit) |
| ca15 | `ca15_trailer_script_r5.md`, round 5, 27 Nov, minors applied, voiced, 73.263 s. No edit list for r5; not rendered. Closest to these rules. | S2 (chip "YOU TRY IT: AUTHORISED TEST", tab "ATTACKER" on a side exercise: also S3) | Shortcuts IT cannot see | "Personal group chats" (att `:595`, G); "Free apps and tools" (att `:379` and `:439`, G); "Approved alternatives" (att `:529`, R) |
| ca17 | `ca17_trailer_script.md`, two review rounds, voiced 23 and 25 Nov, 71.7 s. Defend only. | T1 (policy term not explained), S6 (four of five cards are obvious), T2 (no "because" shown), M3, M4 | Allowed, not allowed, or ask first | "'Log in as me'" (def `:268`, G); "What work monitors" (def `:296`, G); "Work laptop abroad" (def `:564`, G); "Pasting into chatbots" (def `:543`, G) |
| ca20 | `ca20_trailer_script.md`, round 1 plus fixes, voiced 23 Nov, 74.4 s (superseded: round 9 `ca20_trailer_script_r9.md`, 4 Dec, rewritten for the café attacker seat). | T4 (first half never shows Wi-Fi), T5 (three picks, then three consequences), T8 ("Sort the networks and pages."), M5 (30, 29, 31), M3, M4 | The café Wi-Fi that isn't | "Screens read on trains" (att `:438`, G); "Lost devices" (att `:322`, R); "Hotspot or VPN" (att `:86`, G) |

Dropped after checking: ca20 "Video call backgrounds" (the only match was a room background asset) and ca11 "Marketing use of contacts" (no direct match found).

## Open questions for the owner (via AC0)

Answered 27 Nov (owner, via BE0): items 1, 3 and 5 are folded into S4, S5, M5, M11 and M12 above. Items 2 and 4 stand.

1. **S4 wording.** One fixed "The only..." line for all thirteen, or one per trailer? The product trailer's wording says "your staff", which speaks to a buyer; an episode trailer may want "you". On ca11, ca17 and ca20 the line is about the course, since those episodes have no attack seat.
2. **S2 and the in-game framing.** The scenarios call the first half an "authorised exercise", and ca12 has a signed letter. The rule keeps that text out of the trailer. Is it also to come out of what is filmed (for example, re-take ca12 without the letter inset), or is cropping enough?
3. **Caption size.** "Small" has no number yet. Proposed: fix one pixel size per aspect in the first re-script and add it to M5.
4. **Shipped trailers.** ca06, ca07 and ca10 have exported finals. The batch re-script replaces them; confirm the old finals are withdrawn when the new ones land.
5. **S5 option B.** Default chips on the close card, or chips over footage where takes exist?
