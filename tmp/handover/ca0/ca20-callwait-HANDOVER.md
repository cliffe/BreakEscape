# ca20 call waiting (M1), burst 1 handover

Branch ca/ca20-call-waiting, worktree .claude/worktrees/b-ca20-callwait, head 22352e5eba (on main da867e6f51).

## Cause
The 9 Dec persona run (ca20_call_due about 06:26) predates the engine fix: 0a02483ac9 (9 Dec 06:38, phone-ringer.js waitingBehindBlock, around line 352) made the "call waiting" pill show for a ring that falls due while a conversation is open (before, it needed head.waiting, set only for a ring that had already rung). 79fcc9db34 (07:26) made it honour stale rings. Both are on main. ca20's ring mapping (scenario.json.erb ~1074, phone-chat, ring.untilAnswered, ringWhile) uses the engine ring path, so no mission-side change is needed. Existing coverage: test/js/phone-ring-hold.test.mjs "a call that falls due behind an open conversation shows the pill at once".

## Fix in this branch (engine, small)
The pill was silent (report: "no sound cue"). phone-ringer-dom.js showPill now plays one phone_vibrate when the pill is the waiting kind (once per new pill; ringtone still starts when the chat closes). Scenario untouched, so no validator or mapping drift run needed.

## Tests
node --test: phone-ring-layer 24/24 (one new), phone-ring-hold 28/28, phone-ringer 126/126. No new static imports.

## Burst 2 live proof
1. Start tools/playtest/start-keyless-server.sh on port 3831 from the worktree (not 3000/3001/3085/3086/3098); one browser only; close both after.
2. BE_SPRITE=female_office_worker_v2 (restore owner's pick). New ca20 game, my own game id.
3. Do the attacker half, reach day two in the cafe (ca20_cafe_open). Real tap on Kofi to open the person-chat and stay in it.
4. ca20_t_call is 120000 ms after ca20_cafe_open. Keep the chat open past that: expect #phone-ring-layer .incoming-call-waiting "Lorna Easton · call waiting" (no Answer button), one buzz (soundManager log or no error), then close the chat: banner with Answer, ringtone.
5. Confirm Decline then 30 s nudge still works. Proof scripts go in tmp/handover/ca0/.
Screenshots: pill at 100 percent and on a phone-size viewport.
