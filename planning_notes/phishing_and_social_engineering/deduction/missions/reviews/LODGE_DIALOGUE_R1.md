# Lodge dialogue review R1 (npc-dialog-review)

Reviewer: Opus 5.5, read-only. Scenario `scenarios/eh_lodge` in `/data/be-deduction`, read at HEAD 41ac95686
(2026-12-03). Plan: `missions/EH_LODGE_PLAN.md` rev 8.1 (§2.2 parity, §2.3 witnesses, §5.1 routes, §7 favours,
§8 verdicts). Scope: all eleven ink files (the five suspects, Kwame, Gwen, Siobhan, Siobhan's desk line, the
handler, the foes) and the speaking parts of `scenario.json.erb` (barks, toasts, favour facts). Nothing in the
scenario or the ink was changed; another agent owns those files, so every fix below is a suggestion for them.

**Verdict: no blockers, 5 majors, 14 minors.** The ink is in good shape: it compiles clean, every
conversation survives loopcheck in every state tried, the hub structure follows the skill's rules, the
choices are first-person speech, and the gossip ring and show-me grants mix across guilt as §5.1 asks. The
majors are:
- one parity leak that lines up with guilt (only the two cultists' files branch their named greeting on the
  outcome);
- the pretext call: the player's lines already contain the answer, so researching first changes nothing;
  it is also written as a voice call but set up as a text thread;
- favour hand-overs that announce a tip and then say nothing;
- no voice blocks (queued for L9).

## Proof run

Logs are in `/data/tmp/scratch/ded-lodge-dlg/`. Node 22, `TMPDIR=/data/tmp`.

- **Compile** (`bin/inklecate`, output to scratch so the committed `.json` stayed untouched): 11 of 11 files
  compile with 0 warnings and 0 errors. Each fresh compile matches the committed `.json` (compared as parsed
  JSON).
- **Validator** (`--no-graph --skip-ink --strict-social`): exit 0, **0 errors, 73 warnings**. The one
  dialogue-facing warning is #62: `has_key` "read but never set" (`ded_l_steward.ink:64`). It is a **false
  positive**. Person-chat sets every declared `has_<type>` from the NPC's `itemsHeld`
  (`public/break_escape/js/minigames/person-chat/person-chat-conversation.js:154-190`), and Gwen holds a
  `key` (`scenario.json.erb:147-148`, the `lodge_gwen_keys` entry). This is for the validator owner, not the ink (m14).
- **dialoguelint:** "Totals by rule: none". Longest line: 24 words (handler, Wrona). Spoken lines per file:
  Quayle 35, Oduya 35, Menon 34, Wrona 34, Hargreaves 34 (see M1).
- **Speaker prefixes:** every `Name:` prefix matches a `displayName` exactly. That includes the foes'
  `Robed doorman`, `Robed figure` and `The Dreamer` (`scenario.json.erb:2567-2694`). `Narrator:` is used 30
  times.
- **inkcheck and loopcheck:** 51 runs, all ✅, `failing=0`, `runaway=0`. They covered:
  - each suspect from `start`: fresh, `_met`, `_met`+`_wary`, `_met`+`_named`+accuse+`right_guilty`, and
    `_named`+trust+`deduction_closed`;
  - each suspect from `caught_bag`;
  - Kwame at influence -40 and wary;
  - Gwen with `has_key`;
  - Siobhan, and her desk line open and closed;
  - the handler from `start`, `tool_bags`, `print_row`, `circle_warned` and `sigil`, after the brief with the
    sigil held and one call made, and closed;
  - all seven foe knots, each ending cleanly at `-> DONE`.

## Checks that pass (OK)

- **Hub structure (2c, 2c-bis):**
  - Every person NPC has `start` and `hub`, with topics returning to `hub.topics`.
  - Every hub has an unconditional sticky exit tagged `#exit_conversation`, with a one-line exit reply (no
    `exit-no-reply`).
  - Kwame's and Gwen's lost-property menus keep a sticky "Never mind."
  - The handler keeps "Nothing for now." first.
  - The desk line keeps "Sorry, wrong number."
  - No hard `-> END`. The foes end on `-> DONE` by design (one line, then the fight).
  - loopcheck found no starved knot.
- **Reload (L3_R1 R2-m2):**
  - Every person ink now opens `start` with `{ <s>_met: -> hub }` (`quayle.ink:33`, `menon.ink:26`,
    `oduya.ink:27`, `wrona.ink:27`, `hargreaves.ink:27`, `barman.ink:35`, `steward.ink:23`,
    `secretary.ink:15`).
  - The handler uses `eh_briefing_done` (`handler.ink:69`).
  - The desk line resets the pretext on purpose (`secretary_line.ink:22`).
  - Still queued: the live reload proof (L10).
- **Player choices (2b):** every bracket is the player's own words. There is no `You:` echo. The confirm
  buttons ("Say it.", "Vouch for her.", "Report her.") are short actions after a Narrator prompt, which is
  the agreed confirm shape. "Not yet" comes first everywhere: trust, accuse, Kwame's press, each report, both
  sigil confirms and the close.
- **Parity of beats (§2.2):** each of the five has:
  - an opener;
  - three free small-talk topics, each adding one to `_questions`;
  - one once-only show-me (`*`, R2-m4 option a), with a wary pre-line and a named refusal;
  - one gossip topic gated on `_questions > 0`;
  - one bag refusal;
  - favour ask and hand-over;
  - worry, then trust (with a Narrator confirm);
  - accuse, a Narrator confirm, `_accuse_off`, and `_accuse_go` with three outcome lines;
  - one exit;
  - `caught_bag` with two lines.

  The exception is M1.
- **Grants mix across guilt:**
  - Show-me: tattoo (Quayle, guilty, and Wrona, innocent), DeepOne (Oduya, guilty, and Menon, innocent), and
    the Codex leaf (Hargreaves, innocent).
  - Gossip ring: Q→O→H→M→W→Q, with cult-sign and plain grants on both sides.
  - Witnesses: Kwame (Quayle tattoo, Wrona terrace), Gwen (Hargreaves corridor), Siobhan (both DeepOne
    holders, written alike).
- **No line gives an answer away:**
  - Every pre-verdict line is true or an evasion.
  - The guilty-tinted lines (`missed_guilty` "a little too warmly", `right_guilty` "The tide keeps its own
    appointments") play only after `#verdict`, and the lodge reveals at once (`reveal: "now"`).
  - The innocents' ominous small talk balances the cultists' own:
    - Wrona: "The sea is strange tonight", `wrona.ink:68`;
    - Hargreaves: "somewhere very cold", `hargreaves.ink:73`, backed by the phone photo at
      `scenario.json.erb:2014-2017`;
    - Quayle: "One feels obliged to keep looking at the water", `quayle.ink:84`.
  - The handler's sigil knot naming Harriet (`handler.ink:295`) is the accepted d15 leak.
  - The handler's tips state no profile rule (`handler.ink:120`).
- **Wary wiring (L3_R1 R2-m1):** fixed in the data, live proof still owed. Each suspect's `needsHome` is now
  their bag object (`scenario.json.erb:661, 1143, 1270, 1680, 1790`), so `_resolveHome` returns an
  `objectId` (`npc-needs.js:4541-4544`) and `npc_caught_at_post` can fire. There is also a
  `lockpick_used_in_view` mapping into each `caught_bag` that sets `_wary`, for example `:722-731`.
  - Still queued: the Haiku live check that the bark and the knot play.
- **Choices that matter (2d):**
  - Each verdict choice records a server verdict with a stake.
  - Kwame's press costs influence and is warned plainly before the reporting push (`barman.ink:93-94`).
  - Small talk opens gossip.
  - The favour is gated per suspect and has a server-held backfire.
  - Small talk gives no grants by design (§2.2). Its topics differ in content, so they are not flat.
- **Voices on the page (2a-ter):** distinct and in period (present-day coast, old building). Mannerisms
  noted, for the concision pass:
  - Quayle: dry, formal academic, committee jokes.
  - Oduya: a dealer's aphorisms ("provenance", "first edition").
  - Menon: jokey AV volunteer ("Legend", "Oi").
  - Wrona: terse pilot, sea sayings.
  - Hargreaves: gushing student. P1 is allowed for her; her stacking is in character.
  - Kwame: dry barman.
  - Gwen: chatty Welsh ("love", "folk").
  - Siobhan: brisk Irish ("I've a minute", "No bother").
  - The handler: deadpan ("Not panicking.", "I'll be here, unimpressed.").

## Known issues from L3_R1 (queued, not re-raised)

| L3_R1 | Status at 41ac95686 |
|---|---|
| R2-m1 wary mappings never fire | Data fixed (needsHome → bag objects; `lockpick_used_in_view` → `caught_bag`). Live bark proof still queued |
| R2-m2 a reload restarts ink at `start` | Ink fixed (`<s>_met` guards in all eight person inks). Live reload proof still queued (L10) |
| R2-m3 Quayle's and Oduya's named lines assume a face-to-face accusation | Hub greetings fixed (`quayle.ink:42-44`, `oduya.ink:36-38` now fit every kind of naming). **Two leftovers:** `quayle.ink:100` "You've made your view of me quite clear" and `wrona.ink:35` "You named me." still read as said to the face after a handler report, the sigil "act", or a fight. Suggested: Quayle "Certainly not. I know what you think of me." Wrona "I hear what you think of me. I have nothing more to show you." Also the sigil "act" (`handler.ink:319`, "She won't reach the water with it") leaves Quayle in her armchair greeting the player as usual. A one-line `lodge_sigil_taken` branch in her named greeting would close it, for example "Someone has been through my things tonight. I expect I have you to thank." The sigil is Quayle's alone (d15), so this branch is an allowed difference |

## Findings

### Majors

**M1 (parity): only the two cultists' files branch their named greeting on the outcome.**
`quayle.ink:41-45` and `oduya.ink:35-39` have a `right_guilty` variant of the `_named` hub greeting. Menon
(`menon.ink:33-34`), Wrona (`wrona.ink:34-35`) and Hargreaves (`hargreaves.ink:34-35`) have a single line.
- The difference shows in the counts. dialoguelint gives 35, 35 against 34, 34, 34 lines, and the prefix
  counts are 36, 36 against 35, 35, 35. Both line up exactly with guilt.
- The compiled `.json` is served to the browser, so anyone who reads the files can sort the five without a
  single clue. §2.2 forbids exactly this ("a player who studies how a suspect is built ... must learn
  nothing").
- **Fix:** give all five the same two-way branch (the `right_guilty` line is unreachable for an innocent, but
  it must exist), or drop it from both cultists. Suggested lines for the three innocents, in voice:
  - Menon: "Oh. You. Got me, apparently. I'm still not showing you anything." (`#delivery: flat, bitter`)
  - Wrona: "So. You think you read me right. I have nothing more to show you." (`#delivery: slow, hard`)
  - Hargreaves: "You think you're right about me. Fine. No more showing." (`#delivery: quiet, guarded`)
- **Check:** after the fix, dialoguelint must give the same line count for all five, and so must
  `grep -c 'Name:'` per file.

**M2 (choices that matter): the pretext call already contains its answer, and a refusal costs nothing.**
`secretary_line.ink:31-40`.
- The choice naming the alarm firm is always offered, with the firm's name written into it. The player never
  needs to have read the foyer notice (`scenario.json.erb:414-420`), which is the OSINT step this beat
  teaches (§6.3: "her `knows` checks claims against facts the player holds").
- Both refusals (`refuse_pushy`, `refuse_cold`) return to the same hub with `eh_called_alarm` still set. A
  player who has been refused can pick the right line next and get the code on the same call.
- After the code is read, the hub still offers "Just give me the key-safe code" (`secretary_line.ink:39`), and
  her refusal then contradicts what she has just said.
- **Fix (structure only; the wording goes to `opus48` as L3s text):**
  - Gate the named-firm choice on a global set by reading the notice board. Without it, offer a generic
    claim that she refuses because she can't place the caller.
  - Make each refusal end the call (`#exit_conversation`), so the player must ring back and try properly.
  - After `give_code`, hide the cold ask, or let her answer "I've just read it to you."

**M3 (mode, 2j): the desk line is written as a voice call but set up as a text thread.**
- `scenario.json.erb:296-303` gives `ded_l_secretary_line` no call configuration. It is a plain phone NPC.
- The lines only work aloud: "Siobhan speaking", "this hour", "you're stood at the panel", "a voice I can't
  place" (`secretary_line.ink:26, 45, 50, 58`).
- §6.3 calls it a pretext *call*. Read as texts, the voice-pretext lesson reads wrong.
- **Fix:** make it a voiced call per `README_scenario_design.md`, "What the validator checks for phone
  calls":
  - a call knot with `// lint: call-knot`;
  - `#exit_conversation` then `-> DONE`;
  - a `call_is_callback` line, since it can be rung again.

  Or rewrite it as texts, which loses the vishing point. Voicing it is recommended.
- The handler is a text thread too. That is fine for texts, but it means the d12 deep deadpan voice is never
  heard unless one beat (the brief) becomes a call. Raise this as an L9 question.

**M4 (rewards): favour hand-overs announce a tip and then say nothing.**
- The tip lines:
  - `quayle.ink:122` "A promise is a promise, so here it is."
  - `menon.ink:111` "Right, as promised. Keep this to yourself."
  - `oduya.ink:116` "Fair's fair; here's what I promised."
  - `wrona.ink:112` "Good. A pilot keeps his word. Listen."
- Each is followed only by an item line. The tip arrives as a fact card worded as speech ("Prof. Quayle
  says...", "Tomasz says...", `scenario.json.erb:3623-3648`), but nobody says it. "Listen." followed by
  silence is the worst case.
- Keeping the tips server-side is right: Oduya's tip carries the laptop password, which must stay out of the
  client ink, and the desk-line header keeps codes out of ink for the same reason. So don't voice the tips.
- **Fix:** add the same Narrator beat after each tip line in all five (Hargreaves too, for the ward tip), for
  parity. For example, "Narrator: He leans in and tells you, low. It goes in your notebook." Or reword the
  promise line so it hands over a note: Wrona "Good. A pilot keeps his word. I've written it down for you."

**M5 (voices, 2a-ter): no NPC has a voice block, and there is no top-level narrator voice.**
- `grep '"voice"' scenario.json.erb` finds nothing, yet 30 Narrator lines and about 280 character lines are
  meant to be voiced (plan §19 L9).
- This is queued for L9 behind the owner's yes on the TTS cost (§21 O3). It is listed here because accents
  are a dialogue decision and should be settled before L9.
- Suggested `style` strings. Each names its accent and says "consistent ... throughout":
  - Quayle: older southern English RP, dry academic.
  - Menon: London British Asian, quick and joking.
  - Oduya: London British Nigerian, smooth and measured.
  - Wrona: Polish, slow and low.
  - Hargreaves: young southern English, bright and fast.
  - Kwame: Ghanaian British, calm and wry.
  - Gwen: South Wales, warm.
  - Siobhan: Irish (Dublin), brisk.
  - The handler: deep, slow, dry and deadpan, a man in his fifties (d12; no actor named).
  - Narrator: neutral.
- No two characters who appear together may share a `voice.name`. The foes' "Robed doorman" and "Robed
  figure" records may share one voice per role.

### Minors

**m1 Kwame's glasses lean on the one glass he leaves unowned.**
- `barman.ink:79` says "the sherry glass, Ravi's cup or Siobhan's mug". Two owners are named and the third
  is left as a puzzle, though `:69` has already tied the sherry to "the professor".
- `:69` also says she "rinsed her sherry glass at my sink", which undercuts the print on that glass.
- Suggested `:79`: "Glasses. Nobody's cleared Harriet's sherry glass, Ravi's cup or Siobhan's mug all
  night."
- Suggested `:69`: "Saw it when she reached for her sherry. Didn't say a word. Neither did she."
- Plan §6.2:886 quotes the old wording, so its owner should update it too.

**m2 Gwen's witness line says more than she saw.**
- `steward.ink:51` "Only young Mei Lin." But Quayle left the hall for the library (`quayle.ink:72`) and
  Wrona was on the terrace (`barman.ink:73`). Gwen at the foyer desk saw only what passed her.
- As written, the line falsely clears the two who did leave, one of them a cultist (truth rule, S12).
- Suggested: "Past my desk? Only young Mei Lin. Asked me for the loo just after ten past nine."

**m3 The lost-property rule is said up to twelve times in one sitting (P2, strong).**
- Every give line in `barman.ink:138-168` and `steward.ink:93-123` repeats "Leave it well inside her room
  where she'll see it, not in a doorway". The handler says it again (`handler.ink:141, 163`), and so does
  Gwen's food line (`steward.ink:59`).
- It is a refrain for a mechanic. Say it once per menu and keep the item lines short.
- Suggested menu prompts:
  - `barman.ink:123`: "Lost property lives under the bar. Leave things well inside the owner's room, not in
    a doorway. Whose?"
  - `steward.ink:78`: "Lost property? Folk leave everything with me. Put things well inside their room, love,
    not in a doorway. Whose?"
- Each give line then becomes just the item: "The vote of thanks card, hers." / "Microphone batteries,
  Ravi's."

**m4 The circle-warned ping and the knot it opens say the same thing (2i).**
- The toast says "Word's got round that someone's asking questions..." (`scenario.json.erb:290`, handler
  mapping on `eh_circle_warned`).
- The knot's default branch then opens "Word's out. The circle knows someone's asking." (`handler.ink:204`).
- Suggested `:204`: "Expect them to be tidier from here. Mind how you go." The `wrong_said` branch already
  avoids the repeat.

**m5 Kwame's reporting push doesn't say that he reported.**
- The third `stopping` line, "Enough. I've told you what I saw, and that's all I saw." (`barman.ink:113`),
  plays on the push that fires T1. The player learns of the report only on the next greeting.
- "I've told you what I saw" is also untrue if the player never asked his two witness topics.
- Suggested: branch on the post-push influence. At -60 or below: "That's it. The committee hears who's
  asking, tonight." (`#delivery: cold, final`). Otherwise keep the line, reworded to "Enough. That's all I
  know."

**m6 Siobhan and Ravi disagree about how the doors were installed.**
- `secretary.ink:35` says "a volunteer who installed it from a video". `menon.ink:72` says "Followed the
  manual, mostly."
- Pick one, or make the joke land: Siobhan "...and a volunteer who installed it from a manual in three
  languages".

**m7 Repeated jokes and verbatim facts across speakers (P2, mild).**
- "has opinions" appears three times: Kwame's rum (`barman.ink:37`), Quayle's stair (`quayle.ink:180`) and
  Quayle's chairs, in spirit (`:35`).
- "Mind the third stair" appears twice (`quayle.ink:180`, `steward.ink:127`). Keep Quayle's. Gwen: "Off you
  go, love. Mind the step by the font."
- "Ravi lent her the login" is word for word in two places (`quayle.ink:104`, `secretary.ink:46`). So is
  "Ravi posts as DeepOne" (`hargreaves.ink:94`, `secretary.ink:40`).
- Corroboration is good, but each voice should word it in its own way. Quayle: "Ravi gave her the password,
  if you please." Hargreaves: "Ravi's DeepOne. He told me himself when I asked who moderates."

**m8 Barks are identical across five distinct voices.**
- The raffle scan bark is the same for all five: "Scanned. Fingers crossed for that first edition."
  (`scenario.json.erb:769, 1244, 1355, 1765, 1890`). It is a dealer's line in four mouths that aren't
  dealers'.
- The phone bark is identical for Oduya and Hargreaves (`:1203`, `:1849`).
- Parity is about the mechanic, not the words. Give each owner the same length in their own voice:
  - Menon: "Scanned. If I win the projector, I'm giving it back."
  - Oduya: keep the first-edition line.
  - Wrona: "Scanned. I never win anything ashore."
  - Quayle: "Scanned. The committee will say I fixed it."
  - Hargreaves: "Scanned! I never win anything!"
  - Hargreaves's phone bark: "Um, that's my phone. Could you not?"

**m9 Punctuation in speech (P13).**
- 17 spoken lines use semicolons. TTS strips them, so a full stop or a comma keeps the clip and costs
  nothing:
  - `secretary.ink:52`;
  - `quayle.ink:51, 128, 154`;
  - `menon.ink:85`;
  - `wrona.ink:29`;
  - `barman.ink:86, 162`;
  - `handler.ink:120`;
  - `steward.ink:26, 66`;
  - `oduya.ink:36, 38, 72, 116, 174`.

**m10 The close warning says something untrue of innocents.**
- `handler.ink:327` "Anyone you haven't named stands in the circle." Only an unnamed *cultist* stands there
  (plan §8.2:1139-1140).
- Read literally, the line pushes a careful player to name everyone, and wrong names are the costliest move
  (d4).
- The wording comes from the plan (§8.2:1051, also the tide offer at :1249).
- Suggested: "Any of the circle you haven't named will be standing in it." The plan owner should change all
  three places together.

**m11 Gwen's keys disappear without a word after a wrong call.**
- `steward.ink:42` hides the offer on `eh_circle_warned`. Her greeting changes ("Folk are on edge"), but a
  player who meant to borrow the keys gets no reason.
- Suggested: add to the warned greeting: "And I'm keeping my keys on me tonight, love. Sorry." The lockpick
  still opens the hatch (§7).

**m12 Wrona's Polish voice is marked only once.**
- Only `wrona.ink:162` ("Thirty years I keep this harbour safe") carries non-native grammar. Everywhere else
  he is fluent.
- Either drop it, or pick one light marker (fronted time phrases, few contractions) and use it in two or
  three more lines, such as `:62` "Thirty years I do this. The rocks have not moved."
- Kwame is the least marked voice in the cast. One line of his own idiom in `kwame_talk_bar` would help.

**m13 Off-screen intentions in the worry beats.**
- Oduya's buyer "is coming by later" (`oduya.ink:122`), the harbour office "may ring" (`wrona.ink:118`), and
  Quayle stands down "after the vote of thanks tonight" (`quayle.ink:128`). None of these happens on an
  unbounded night.
- Two of the three are guilty and one innocent, so no parity issue. It only reads oddly if the player waits.
- Optional: soften to "may come by", "might ring" and "at the end of the night".

**m14 Validator false positive on `has_key`** (validator warning 62).
- See the Proof run. This is for the validator owner: treat a declared `has_<type>` as synced when the NPC's
  `itemsHeld` has that type.

## Concision (2l)

- **Counts:** P2 ×4 (1 strong: m3; 3 mild: m4, m7), P13 ×17 (mild, m9), P5 ×1 (mild), no P1, P3, P4, P6 to
  P12 findings.
- **Monologues of four or more lines:** one. The handler's brief is six lines with no choice
  (`handler.ink:72-79`), but every line carries a different fact, so it stays.
- **Repeat facts across NPCs:** the DeepOne shares (three tellings each; intended corroboration, wording in
  m7), the tide bell time (Gwen and Kwame; corroboration, fine), and the lost-property rule (m3).
- **Mannerism speakers skipped for P1:** Hargreaves (gushing), Gwen (chatty). Quayle and Oduya were checked
  in full; their lines are short.
- **Strong finding:** m3 only. It goes under should-fix.

## Action list

**Must fix:** none.

**Should fix:**
- M1 named-greeting parity (lodge ink owner).
- M2 pretext gating and refusals (`opus48`, L3s).
- M3 desk line as a voiced call (L3s and L4).
- M4 favour hand-over Narrator beat (lodge ink owner).
- m1, m2 (truth and lean).
- m3 (strong concision).

**Worth considering:** M5 at L9, then m4 to m14.

**Still queued from L3_R1:** live proofs of the wary barks and the reload, plus the two named-line leftovers
in the table above.
