# ca02 trailer script r2: review R1, sell and truth

27 Nov 2026. Read against the first draft (rev R0, not committed), claims checked against `scenarios/ca02_cv_lures/` and its `_defend` twin. Result: 0 Blocker, 0 Major, 3 Minor.

Does it sell? Yes. "One more click" is said in the attack half, shown in the game's own result line, met again in the inbox and then on a colleague's screen, and the lesson answers him. The bookend on Chidi gives it a small story.

| Rule | Result | Evidence |
|---|---|---|
| S1 | pass | Lesson card carries only what the narrator says; unvoiced `choice` is 3.30 s |
| S2 | pass | No banned word in trailer text. Imperatives: "Apply for the job...", "Attach a CV that needs one more click.", "Email it to Fatima, the recruiter." |
| S3 | pass | One application built and sent (`scenario.json.erb:820-840`) |
| S4, S5 | pass | One "The only" line; chips 23, 18 and 24 characters at `:391-399`, `:226-234`, `:356-383` |
| S6 | pass, with Minor 3 | Buttons over Jordan Kerr's item |
| S7 | pass, with Minor 1 | |
| T1 | pass | Nine-word definition over a list of applications |
| T2 | pass | v26; `_defend/ink/fatima_begum.ink:25` |
| T3, T4 | pass | Built: a Word CV that runs on one more click (`:900`). Opened: a Word CV that asks for it (`:318`) |
| T6, T7 | pass | Hook names a CV; the last cast line is a question, answered by v26 |
| T8 | pass | Fatima's "other seat at the kiosk" line is not used |
| T9 | pass | Research 4.61 s; the attachment is the image |
| T11 | pass, with Minor 2 | Lines re-opened: `:318`, `:335`, `:383`, `:399`, `:234`, `:900`, `:915`, `:1144`, `:1151`, ink `:45` |

## Findings

1. **Minor, S7.** The result line in `lands` begins with a tick mark in the game (`:900`). A tick is a verdict mark. Crop or patch it.
2. **Minor, T11.** Chidi says "the driver job"; the trap item shown (Jordan Kerr) names no role, and the inbox's driver CV (Darius) is genuine. Nobody watching will cross-check, but log it.
3. **Minor, S6.** An email that says "click Enable Content" is a tell some viewers already know. The script should argue why a recruiter could still pick Trust, and ask the owner.
