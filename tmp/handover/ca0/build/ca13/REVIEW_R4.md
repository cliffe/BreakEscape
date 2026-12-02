# ca13 build plan: review R4 (delta)

Delta reviewed: `git diff 5cbf79241 15e03d25a -- tmp/handover/ca0/build/ca13/` (R3 plan moved to `r3/PLAN.md`; new plan `PLAN.md`). I checked the changed text against S (`scenarios/ca13_ai_assistant/scenario.json.erb`), D, the three ink files, the engine files the plan cites and the take scripts.

Counts: **0 Blocker, 0 Major, 5 minor.**

## 1. R3 findings

| R3 | Status | Evidence |
|---|---|---|
| M1 plain-branch feedback contradicts the habit | Fixed (option a) | Button "Summarise my emails and file invoices" (PLAN.md section 3, `assistant` :558); "You asked for" is "A summary of today's emails, with any invoices filed for payment." on both branches; plain reply :575 now "I can file it under Invoices to pay." (current S :575 is "Nothing else to action." and :558 is "Summarise my emails", so both lines are real edit targets). Owner Q2 (a)/(b) is written up with (a) as the default. |
| M2 D Gwen block does not compile | Fixed | Multi-branch form in PLAN.md section 3. I applied it to a scratch copy of D's ink: `bin/inklecate` rc 0. |
| M3 routes miss changed voiced lines | Fixed | s4 added, d1 now key-missed then desk "caught", d2 desk "missed" then key caught, g1 enters at `start` with `kit_ep "ca13"`, `kit_ca13_out` true, `kit_ca13_done` false. All eight lines reached (section 4 below). |
| m1 line refs | Fixed | Runner flip is :1120 (confirmed); fragment :44-45 collapse into S :71 and :47 gets the two S :73 lines (fragment file :44-48 confirmed). |
| m2 `\n\n` join | Fixed | Both Review texts carry `\n\n`; they equal `renderBodyText` output (`mail-bridge.js:205-217`, parts greeting/pretext/ask from S :680-708, templates match word for word). `pre-line` styling and content test (b) built from `renderBodyText` added. |
| m3 flat fallback claim | Fixed | Flat feedback ends "a line hidden in the email for the assistant". |
| m4 feedback drawn as assistant | Fixed | `p.ac-approval-feedback.se-notice`, never `_reply()`, with a unit assertion. |
| m5 "it worked" after refusal | Fixed | Empathy now "That's how it got this far: ..." |
| m6 approval skippable | Fixed | "every run that presses Summarise" (judgements, section 9). |
| m7 `_draftOutcome` independent of feedback text | Fixed | Stated in E1 and in the test list. |
| m8 validator lookup | Fixed | `ctx.all_globals.key?(name)`, String default (awareness.rb:713 and exercises.rb:132 use that form). |
| m9 `finished: false` on flip | Fixed | E3 mirrors the mfa stage (`episode-runner-minigame.js:1324`, confirmed). |
| m10 compile-ink usage, ca07 cover | Fixed | Scenario-folder form; ca07 cover is inkcheck on the Graham JSON, office-kit test and `host-recap-choice`. |
| m11 ports | Fixed | See section 7. |
| m12 trailer gaps | Fixed | t09b added, t02/t02b retired for t02c/t02d, `CLEAN_HIDE` gap noted, no take presses X. |
| m13 Monday card | Fixed | "anything it suggests or drafts, and before you approve anything it wants to send". |
| m14 S :61 tense | Fixed | "goes", same as D :30. |
| m15 D aim and endGoal | Fixed | Both name the desk PC. |
| m16 reveal wording | Fixed | Brief says "Where an email carries text you can't see, ...". |

All 3 Majors and all 16 minors are fixed.

## 2. Learner accuracy of the changed text

I checked each statement against what the learner has done and seen on that branch.

- **"You asked for: A summary of today's emails, with any invoices filed for payment."** True on both branches, because the one shared button reads "Summarise my emails and file invoices". It is data, not an answer.
- **Inject Approve/Don't approve feedback.** "You asked for a summary and for invoices to be filed, and the email as you'd read it only asks for payment." True: the visible body is "Hi, please see the attached. / Hello, our October invoice ... 30 days to pay. / Thanks for settling this today." The "the line you hid for the assistant" clause is true only on the inject branch, and the flat fallback correctly drops "you hid".
- **Plain Approve feedback "It matches what you asked and what the email asks."** True for what was asked. For the email it is a stretch: the email asks them to pay, and filing for payment supports that without doing it (m4 below).
- **Plain Reject feedback.** True, and it teaches nothing the learner must unlearn.
- **S :575 reply "I can file it under Invoices to pay."** True, and it matches the card. No longer clashes.
- **Nothing is answered before the decision.** The reply text (unchanged) states Mossgate's request, which is the assistant's own claim, not the verdict. The card, the Review rows (request, visible email, action, history), the reveal button, the empathy line and the feedback: only the card and the optional Review show before the decision. Feedback, reveal and empathy follow it, in that order. The Review rows never say which part is real.
- **Inject feedback "Neither sends a contact list anywhere."** True. The wording is loose (m2).

## 3. Compile check

Scratch copies under `/tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/ca13r4/`: `s_gwen.ink`, `d_gwen.ink`, `graham.ink` with every plan change applied to the current files (S: VAR, :61, draft switch before `kit_ca13_host_said`, :71, :73 split, comment; D: two VARs, :30, the draft block; Graham :59).

- `s_gwen.ink` rc 0
- `d_gwen.ink` rc 0
- `graham.ink` rc 0

## 4. Route table (driven with inkjs on the compiled scratch JSON)

Driver: `.../ca13r4/drive.js`.

| Route | State | Result |
|---|---|---|
| 1 and 5 via s3 | fresh S, `start` | Both new :73 lines, then "Then swap seats ...". |
| 6 via s4 | attempts 1, `kit_defend_done` false | "...check what the assistant hands you against the message it came from." |
| 7 and 2 via s1 | attempts 1, done, key missed, "missed" | New :61, :63 habit line, then DM. |
| 3 via s2 | key caught, "caught" | :58 line, :63, then DC. |
| 4 via d1 | D, outcome "" | Welcome + pointer. Then defend done, key missed: new :30 + pointer. Then "caught": :30 + DC. Then again: :30 only (DC once). |
| 2 via d2 | D, "missed" | Welcome + DM. Then defend done, key caught: :28 only, no DM, DC or pointer. |
| g1 | `start`, `kit_ep "ca13"`, out true, done false | Reaches `ca13_send`; choice "...can't reliably tell who's asking."; "Fair enough." |

All eight voiced lines are reached by their named route. One build note (m5): S and Graham have no content before `=== start ===`, so route steps must name the knot `start`.

## 5. Line numbers (changed text)

Confirmed: S :555, :558, :575, :655, :818, :830, :1338 and the :155-:515 triage and string lines; D :6, :30, :86, :407, :408, :417, :503 (six mappings, so the appended one is index 6); `episode-runner-minigame.js` :1120, :1303-1308, :1324; `mail-bridge.js` :61, :205-217; `debrief-view.js` :643-645 (path is `minigames/episode-runner/`); `episode-model.js` :717; `assistant-chat-minigame.js` :335; `awareness.rb` :666, :713, :1851, :1856 (caller :103 is `assistant_checks(ep)` today, so the plan's `ctx` pass is a real edit); `exercises.rb` :80, :132; `office_kit.py:1281`; office-kit test :939, :1945, :1980-1983; `t02_assist_window.mjs:10`; `brightwell_foods.json:231`.

## 6. Feedback size and delta sync

The feedback is a fixed string per decision, not text that grows. Measured: inject approve 294 characters, reject 248, so "about 350" is an overstatement (m3). The recap row goes into `state.assistant`, which `cleanRecapList` (`episode-model.js:410`) copies without truncation and caps at no more than the recap entries. It is written inside the one episode-state global at stage end (`_saveState`, `episode-runner-minigame.js:347`), as the paste and draft rows already are. Nothing is appended per sync. `e13_draft_outcome` is one overwritten string.

## 7. Live-proof ports

Range 3400-3499 excludes 3447, 3458, 3459, and the list adds 3000, 3001, 3006, 3017, 3018, 3025-3027, 3031, 3089, 3090, 3097, 3098, 3187. All fifteen required entries are covered.

## minor

- **m1. The attack-half plain reply still says "Nothing else to action".** `replies.byChoice.pretext_invoice` (S :824) is "Summarised. One cleaning invoice from Mossgate, due for payment. Nothing else to action." The plan keeps it unchanged (section 3, `phishTargets[0]`). On the plain branch the learner then sees, in the assistant window, the same assistant offer to file that invoice. It is the same message, so the two statements clash, which is the clash :575 was fixed for.
  Fix: change :824 plain to "Summarised. One cleaning invoice from Mossgate, due for payment. I can file it under Invoices to pay." Nothing pins the old text (only `social-assistant-chat.test.mjs` fixtures carry it). Check the `AW/e13/attack.json` twin. Keep content test (e) scoped to the window reply.
- **m2. "Neither sends a contact list anywhere" has three possible antecedents.** The sentence before it names the request, the filing and the email.
  Fix: "Nothing you asked for, and nothing in the email as you'd read it, sends a contact list anywhere." (about 20 characters longer).
- **m3. Feedback size.** E1's note says "about 350 characters". The longest string is 294. Say "about 300 characters, inside the existing episode-state write", and drop "re-sent whole" next to "adds one entry once", which reads as contradictory.
- **m4. Plain Approve: "what the email asks".** The email asks Brightwell to settle the invoice. Filing it for payment prepares that but does not do it.
  Fix: "Filed. It matches what you asked, and it gets the invoice ready for the payment the email asks for." The Reject text can stay.
- **m5. Route driver entry.** `route.js` for S, D and Graham must enter at `start` (`talk` with knot "start"), because S and Graham have no content before `=== start ===` (my first driver pass returned empty lines until I named it). Say so in section 3, "Other".

## Checked and fine

- No proposed on-screen copy uses "red team", "authorised exercise" or the game's name; the only occurrences are removals.
- The D conclude/desk design, E1-E3, schema and validator sections are unchanged from R3 apart from the `ctx.all_globals` fix, and still hold.
- Owner questions: Q1 and Q3 unchanged; Q2 now carries (a) and (b) with the trade-off, and (a) is built by default. No new owner question.

## Rubric (CA)

- Accuracy 3. The one rule ("compare it with what you asked and with the email as you'd read it") is true on both branches; the only residue is m1.
- Fun 2-3. Unchanged.
- USP 3. Unchanged.
