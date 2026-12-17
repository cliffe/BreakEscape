# m05 debrief trim: live proof 3a

Branch fix/m05-debrief-trim at 747b984bc1. Keyless server :3889 (PID 1263712, stopped). Nothing committed.
Driver: DOM click on `#continue-button` (a real click event, one line per press); the bridge `mg continue` was not used for stepping. Choice picked with bridge `mg choose`.
Games: E1 24721 (driven), E2 24730 (created with found_pipeline_list=false by mistake, not driven), E2b 24731 (driven, the true E2), F1 24732 (driven). F2 uses E1/E2b (found_manifest false). Session PIDs: 1275848 (E1), 1363936 (E2b), 1456498 (F1); all closed, no playtest-session left.
Seed: R7 seed (all tasks, flagN_submitted). Briefing needed `bootstrap autoBrief:true` even with the tasks seeded.

## E1 PASS (accepted=true, pipeline list found): "Call me" to credits
Phone: "I'm done here. Call me." -> HaX call -> "Bring me in." -> overlay "BEFORE THE MISSION ENDS ... 7 optional objectives ..." (one warning) -> "End the mission now".
Debrief, one line per press, every line:
1. Narrator: SAFETYNET headquarters, Thursday, nine o'clock. HaX has your report up on the screen.
2. HaX: The final upload stopped at ninety-seven per cent. The rotation windows were in the last of it, and they never went.
3. HaX: Without those, what they have is a very expensive paperweight.
4. HaX: Every locked door in that building, you opened on someone else's trust. A colleague's badge, a colleague's password, his thumbprint.
5. HaX: In the logs, that looks exactly like an insider. It's why nobody saw him.
6. HaX: You turned him. The riskiest thing you could have done, and the most useful.
7. HaX: Elena starts the trial on Monday. We're paying, quietly, and if it ever gets dangerous we can move the family.
8. HaX: Twenty-three active placements. He's giving us the companies, and some of the names.
9. HaX: One more thing. Your report doesn't mention the Recruiter's call.
10. HaX: You left the envelope. Forty-seven people will get her call.
11. HaX: The phone logs show four minutes from a TalentStack number, once Torres was dealt with. Long enough to say yes.
(one more press: same line, choices appear) CHOICE: "She offered to keep me out of it for the list. I said yes." / "It was nothing. A sales pitch. I hung up."
Picked confess:
12. HaX: ...Thank you for telling me. That's the only reason this stays between us.
13. HaX: We'll warn the forty-seven we can reach. It's late, and some will already have signed. That's on the record now, and on you.
14. HaX: The Recruiter takes her orders from the Architect. That's the first link we've had between them.
15. HaX: Somebody pays the Architect, too. Next, we follow the money.
16. HaX: That's everything.
Next press: dialogue closed, credits (handler_trust 50, #bv-cr-label present). Credits lines seen: OPERATION SCHRÖDINGER: STOPPED, INSIDER NAMED..., TURNED: working for SAFETYNET inside ENTROPY's network, THE CASE, DAVID/ELENA/SOFIA AND MIGUEL TORRES, "Father home, family intact".
Screen count, "Call me" to credits: 20 inputs (3 phone inputs, 11 lines before the choice plus 1 press that only reveals the choices, 1 choice pick, 4 lines, 1 press into credits). Counting displayed screens: 3 phone + 16 debrief + credits = 20.

Proof 2 question (credits after one continue): a driver artefact, not a real skip. Stepping with real clicks shows every line; the bridge continue drains several lines at once. The recruiter choice appears and works.

## E2b PASS (offered, decided, accepted=false, pipeline list found)
No choice appeared. Lines: "And the forty-seven on that TalentStack list. We're getting to them before the Recruiter does." then "And the Recruiter. She rang you, she made you an offer, and you turned her down." then "The TalentStack list went into your report. We've reached three of the forty-seven already. That's three she doesn't get." then Architect link, follow the money, "That's everything.", then credits. The "One more thing" and envelope lines did not appear. 13 debrief lines to credits (the first press after the warning was not logged, so line 1 may be the narrator and one line may sit unlogged; the sequence from "final upload" on is complete).

## F PASS
- F1 (24732, found_manifest, found_upload_schedule, found_pipeline_list true): HaX call opens "You've read everything in that vault. Say when." and "The package manifest's still there." is absent (page text check false).
- F2 (E1 24721 and E2b 24731, found_manifest false): call opens "AGENT HAX: The package manifest's still there." then Bring me in / Not yet.

## Notes for a player
- Dead click: after the "phone logs" line one press shows only the choices on the same text. Players see the line twice with a button change. Minor; could show the choices with the line.
- Debrief is 16 screens, about the 15 the trim aimed for; the Torres family lines (6-8) and the Architect lines (14-16) are the brisk part, nothing dragged.
- In F1 (no recruiter globals) the Recruiter's incoming-call banner popped over the phone while it was open, and was dismissed by waiting; the Call me choice still worked. Not a trim issue.
- The line "On you" after confessing is a stake with a cost; deny gives "Four minutes is a long sales pitch." (not run).
- Seeded games still show briefing pending; use autoBrief.

Assumption: credits proof relied on #bv-cr-label text, not screenshots.
Assumption: deny branch not run; brief said pick one.
