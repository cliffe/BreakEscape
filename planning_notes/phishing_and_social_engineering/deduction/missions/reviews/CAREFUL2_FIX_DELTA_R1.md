# Delta review: careful persona 2 fixes (R1)

Commits reviewed: 11e66ede9, 8b4312f89, 42ae50d92, 1f1ebacef (on build/deduction, HEAD 42ae50d92 at start).
Fixes made here: 6a10054a3, fd0090a48.

## 11e66ede9 chat awaits #verdict: PASS (no change)
- Waits only when the line carries a `verdict:` tag (`isVerdictTag`). Phone: `_applyLineTags` returns null for every other line, so
  `if (wait) await wait` adds nothing (no microtask hop on the common path beyond a falsy test). Person chat: `_verdictWait` is set only when a
  fast tag is a verdict. Other tags and other missions are unchanged.
- Missions whose ink uses `#verdict:`: eh_lodge (6 inks), showcase_deduction_channels, showcase_deduction_tamper, showcase_deduction_verdicts,
  showcase_doom_bar_case, test_social_deduction_a/b. All deduction. (Grep of the tag form; other `verdict` hits are prose or variable names.)
- Server never answers: `recordVerdict` races the job against `verdictLimitMs` (5 s, `VERDICT_LIMIT_MS`) and returns `pending`; `sendVerdict` catches
  request errors and resolves; `processGameActionTags` has a per-tag try/catch; both chat paths add `.catch`. So offline or a 500 holds the chat at most
  5 s, then the conversation continues. No hang path found.
- No double advance or skipped line: the phone loop awaits inside its own `while(true)` before the next `continue()`; the person chat awaits before
  the "next line" `continue()` and clears `_verdictWait` first. Choices render after the wait because the loop stops at choices as before.
  A stale resolved `_verdictWait` left by a line that ended in choices is awaited once later, harmlessly.
- Person-chat display delay: the wait sits after the blocks have been shown (after their delays), so the answer has usually landed already; the
  wait adds time only when the server is slower than the display delay, and is capped at 5 s. Not exercised live (the lodge call beat is on the phone).
- Phone closed mid-wait: the loop resumes on the held `conversation`, reads on to the next stop, then takes the existing `this.conversation !== conversation`
  branch (`_keepOutputAfterTeardown`); `ui` is null for a detached conversation. Person chat returns on `_cleanedUp`. No throw.
- `deduction-runtime` verdictBeat suppression now applies only while `inkWaiting` holds the suspect; a late answer toasts. Correct, and the set is cleared
  on both the answer and the limit path (not on a thrown path, but `recordVerdict` cannot throw past `Promise.race` of a catch-all job).
- JS tests: 54 files (phone-chat-*, person-chat-*, social-deduction*, lodge-*, social-osint*, doom-bar*, clone-keycard*, social-tag-processor*,
  chat-*, npc-chat-*, social-assistant-chat) all pass at HEAD.

## 8b4312f89 OSINT noteToast / leaveReminder / lodge opt-ins: FAIL as shipped, fixed (6a10054a3, fd0090a48)
Live finding (the unit tests used a plain fact and a stub gameAlert, so they passed):
1. Every lodge forum pick is a withheld deduction cell, so `grantFact` answers `pending`, not `granted`. The toast condition was `res.granted`, so
   `noteToast` never fired in the lodge.
2. Even for a granted fact, a `success` game toast is held while a panel is open (notifications.js HOLDABLE_TYPES), so it would land only after the
   browser closed, not at the moment of recording.
3. `leaveReminder` counted a block just picked but still pending as "not noted" (one too many if the player closes quickly).
4. `pinHints` puts "Note this" on every block, including post bodies that carry no clue; clicking one answers "nothing".
Fixes: the note line is now drawn inside the browser (`.ob-note-toast`, 3.5 s, removed on close), for granted and pending alike, once per fact, with
"Noted: added to your notes" for a withheld cell (no client-side text exists for it); the reminder skips facts picked this session; new opt-in
`pinFactsOnly` (schema updated, lodge sets it) so only blocks with a fact say "Note this". Other missions are unchanged (default off). Tests added.
`noteToastTitle` is now unused (kept in the schema so old scenarios validate).

## 42ae50d92 doom bar quiet-entry test: PASS
Test only; passes with doom-bar*.

## 1f1ebacef lodge favour warning, notes wording, stakes text: PASS
`lodge_favour_warned` is declared in all five suspect inks and in the scenario globals (synced), the old `favour_warned` in the handler is gone
(compiled json agrees), the warning sits in the ask branch so it lands before any favour, and "goes in your notes" replaces "on your board".
Validator 0 errors.

## Live check (port 3112, game via swap-scenario-game, server stopped by PID)
- Handler phone, "I want to name someone" then Quayle, "Report her": the named beat ("That's one of them: Harriet Quayle. One fewer voice at the
  rite.") was in the thread at once, in the same state read as the choice returned. PASS.
- Forum: "Note this" shows (after fd0090a48, only on the three clue blocks); picking one shows "Noted: added to your notes" inside the browser
  immediately; closing with two clues unpicked gives the warning "You left 2 clues on screen that you have not noted..." (correct count). PASS after fix;
  before the fix no toast at recording (FAIL), as reported above.
- Favour: asking Menon "Need a hand with anything?" gave "Narrator: Think before you fetch it. Do a favour for one of the circle, and there'll be one
  more robe waiting below." right after the ask. PASS. (Once-only across suspects rests on the shared global; not re-asked live.)
- Side note: the harness `converse explore` walks into "I'll vouch for you" / naming choices, so use it only on throwaway games.
