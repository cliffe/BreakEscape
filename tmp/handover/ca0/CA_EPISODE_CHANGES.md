# Cyber Aware episode changes, 25 to 28 Nov 2026

For the course owner. Built work is taken from commits on `main`; plans are used only for the reason behind each change. Anything not seen in a commit is marked "(planned, not confirmed built)". The scammer-side seat is the attacker half; the twin (`_defend`) is the defender half.

## ca03 Help-desk reset, Quayholt Insurance

**The problem it fixed.** The learner collected four facts, copied them onto a card, then read them out on a call, so nothing was decided. Leila said a call-back confirms who you are, then reset the password without one. Ringing back in the twin was a button and one line of text.

**Attacker half now:** You ring Quayholt's service desk as a stranger. Leila asks three questions (team, line manager, staff number). For each you pick "One second" and she goes on hold with a soft tone. The company's public pages open with her question pinned on top. You click the fact you want, and it is offered as your answer when the call returns. Some pages are out of date, so you have to read them. Nothing is timed. If you answer wrongly, her patience drops and you can use "Ring again". The prep card is gone.

**Defender half now:** You are Leila with a queue of three calls and an overnight sign-in prompt. On a call, Ring back asks which number: the one on file or the one the caller gave. Each number answers in a different voice. The caller's own number vouches for him, the card turns amber, and it says caller ID can be faked. The sign-in prompt now has a results table (deny, report, slept through) and a fake "Quayholt IT" text pushing you to approve.

**Mechanics:** phone call with hold and look-up (an "open book" call mode); ring-back card with a different voice per number; sign-in prompt that can be lost; hidden voice records for the people who pick up.

**Dialogue and voice:** Leila's hold, ring-back and conference lines rewritten; Darren gets consequence and ring-back lines, two voiced new in round 2, two orphans retired. "Staff reference" used everywhere. The plan counted 22 clips (final count not confirmed).

**Status:** built, build review round 3 minors applied, live full-run proofs passed (happy, refused-ask, reload after grant). Open: re-record of the ops-unchanged fixture; the e3 planning fragment was not updated.

## ca07 Cloned voices, voice-clone CEO

**The problem it fixed.** The inbox described voicemails but you could not hear them. The scammer-side seat also said "red team".

**Attacker half now:** Text only changes: the seat is worded as a scammer's. The crew email comes from a crew address, not "redteam".

**Defender half now:** The finance inbox has three voicemails with a Play button. One is a cloned voice. You listen, then judge the message.

**Mechanics:** voicemail player in the inbox (waveform, Stopped state, stops when you change card, open an email, go Back or flip).

**Dialogue and voice:** three new voices (Ravinder, a cloned variant, Lindiwe) with TTS clips; card lengths 0:17, 0:26, 0:20. The triage brief says voicemails can be played (on screen, not voiced).

**Status:** built, five build review rounds, last has 0 Blocker and 0 Major, one minor fixed. Live proof 0 FAIL.

## ca08 After the click, Quayholt Insurance

**The problem it fixed.** The topic is what happens after a click, but the learner never saw it. The attacker half was research pages and one templated email.

**Attacker half now:** You sit in Hana's stolen mailbox for one hour (14:52 to 15:52). Seven actions cost 70 minutes, so you cannot do them all: read mail, add a hiding rule, reply with new bank details, reset another system, add your phone, copy the claims folder, send the sign-in email on. Hana is in a meeting until 15:20. Each sign she sees fills a pip; two pips and she rings the service desk. A quiet run lasts longer than a loud one.

**Defender half now:** The seat flips to Hana at her first pip. Three buttons: tell IT, change password only, or let it go. Each plays your own log forward, with desk stamps and "still there" marks. The twin then triages Ayaan's inbox, where reporting a genuine item below full marks gets its own debrief sentence.

**Mechanics:** one-hour clock in a stolen mailbox ("takeover clock"); replay of the same hour under three responses; a concept card for the stranger's side.

**Dialogue and voice:** Hana uses her own headshot (was another character's). Welcome, Anjali's rehearsal and Nilesh lines adjusted. "Red team" and "authorised exercise" removed.

**Status:** built, build review round 3 fixes applied, live-proved: quiet hour, flip, reload and Anjali's rehearsal. Open: look-up chat returning to the kiosk and a reload on the defend stage were still unproved when last logged.

## ca11 Misdirected data, Care Laundry

**The problem it fixed.** Four two-option choices where one answer was plainly careless, and no attacker to play.

**Attacker half now:** You are on a customer's front desk and read the overtime sheet that Yusuf sent to the wrong "Sam W". You pick one row and jot up to four cells. You ring Payroll, who ask payroll number, date of birth and postcode, and the call stops at the first one your pad cannot answer.

**Defender half now:** On Wednesday you send the file properly: strike columns, pick the right Sam from three near-identical entries. Sending outside shows a warning. Your file is checked against Payroll's three questions and set beside Yusuf's Monday slip. Then the desk inbox: six items, among them Sam's "I've deleted it" forward (still report it), a Payroll lookalike asking Priya to confirm her bank details using what leaked, and a genuine rota and supplier update to trust. A look-up step lets you check a sender before you decide.

**Mechanics:** sheet marker (taker and sender modes); Payroll notice reported separately; Tomasz's sign-off gated on the debrief with a waiting line.

**Dialogue and voice:** Tomasz sign-offs and welcome rewritten (he says he is the DPO), Yusuf's own ink, twin Yusuf plays the same story. The inbox has seven items.

**Status:** built, round 4 minors and sign-off gate proofs done. Last live runs (F and T) were still queued when logged.

## ca12 Visitor and tailgater, Merrin Sallow

**The problem it fixed.** The learner never walked through a door; "buzzed through" was a line on a card.

**Attacker half now:** You put on Jo's hi-vis and phone Delphine at the desk. The studio door becomes a gate with Yusuf the guard by it. If she says yes she walks you to the door. If you are turned away, Jun walks out and back on a loop, and you can slip in behind him. No hi-vis means the gate stays shut. Reported means Yusuf comes over.

**Defender half now:** The twin kept its courier call; no new text was needed.

**Mechanics:** side-door gate with a live window; world hold after the call; NPC patrol with a start condition; Camila walks in through the gate.

**Dialogue and voice:** Delphine now points to the ground-floor side door; Jo, Jun and Yusuf barks, Lorna toasts.

**Status:** built, engine live-proved; take captures done. Person-call reload at the end now finishes the call.

## ca15 Shadow IT, Tarrowby

**The problem it fixed.** The attacker half was a card sort only.

**Attacker half now:** After the sort Nilesh gives you a stick. You walk into a new open-plan room and choose where to drop it. Joanne finds it only if it lies within three tiles of where she stops (desk, kettle, cooler), plugs it in, and you get the payoff. Nobody finds it within 90 seconds and Nilesh says so.

**Defender half now:** The existing found-stick step-away stays as your practice.

**Mechanics:** inventory Drop here; NPC needs decide who finds it; step-away beats as a list with auto reopen.

**Dialogue and voice:** Nilesh, Chidi and the kettle line voiced; shadow IT defined, sticks framed as unknown devices.

**Status:** built; takes captured.

## ca16 Handle the leaver week, Quayholt

**The problem it fixed.** Five unconnected choices, two people asking for a login, and a brief promising more than the set held.

**Attacker half now:** You are the person behind the offer. Send it to eight unnamed staff, read the board, then spend two follow-up messages on a person and one of three asks. Any reply gives you a foothold. A card then shows the firm's side: someone reported it at 19:50.

**Defender half now:** Concern form, inbox, then Niamh asks for your login in the room. After the ask the debrief reopens by itself.

**Mechanics:** reply board; waiting line before Anjali's sign-off; step-away as a list.

**Dialogue and voice:** welcome no longer gives away the answer; twin re-talk is one short line; waiting-line clips voiced.

**Status:** built, round 4 minors applied; live proofs passed.

## ca17 Acceptable use, Tarrowby

**The problem it fixed.** A sort drill with the rules listed, no reason to follow them, and no attacker.

**Attacker half now:** You are an outsider whose free PDF converter is on the shared dispatch PC. Search the desktop and pick the one file to send: customer list, rota, or supplier bank details. A summary shows what you relied on.

**Defender half now:** A week at that desk: five calls (protection, installer, sticky note, shared drive, lock). Run the lunchtimes and see what each habit allowed. The drill and inbox follow.

**Mechanics:** shared-desk scene and combination puzzle; Nilesh's one-question flag now saved on a hard close.

**Dialogue and voice:** Nilesh's welcome rewritten; Chidi's line no longer names a password.

**Status:** built, week points true on every run; build review R5 applied.

## Shared engine and course changes

- Engine, each reviewed 3 to 5 rounds (E1 to E5): side-door gates, the world hold, step-away beats as a list, mapping actions (remove item, start and resume patrol), flip line by global (built per the ca12 globals; separate commit not confirmed).
- Phone calls: hold and look-up; reload at a call's end finishes it.
- Shared play stage, `defend.practice` slot, reply board, takeover clock, sheet marker, shared-desk scene, voicemail player, `{conclusions}` token.
- Validator: voicemail voice rules, play-stage checks, lookup tags, ring-back lines, out-of-bounds patrol warning.
- Sign-off gated on the debrief, with waiting lines.
- Ink-set globals now save soon (fixed a lost ca17 flag on hard close).
- Wording: "red team" gives way to scammer terms; "that's the point" removed (ca04, ca15, ca19).
- Tests were added alongside each of the above.

## Still open

- ca08 look-up return and defend-stage reload proofs.
- ca11 last live runs.
- ca03 ops fixture re-record.
- ca13 and ca20 episodes: only takes, no episode rewrite found.
- Owner answers on ca16's kept "authorised exercise" wording were recorded, not changed.

Commits counted: 527 on CA-related paths since 25 Nov (1,151 on main overall).
