# ca03 "Help-desk reset": practitioner read (S4)

Read before build, 27 Nov 2026, by an Opus agent acting as a Cyber Security awareness practitioner (owner ruling s4). No human reader. Plan read: `ca03_PLAN.md` (sections 1 to 4, the prompt table in section 3, owner item 11). Owner answers taken from `tmp/handover/ac0/caepfix_answers_2026-11-27.md` (ca03-1 note, ca03-8 voice the supplier, ca03-9 borrowed headshot).

Counts: 0 Blocker, 2 Major, 5 minor.

## Questions and answers

**Q1. Is the prompt table right in outline: which hour, how many prompts, what Gordon does?** (plan section 3, item 11)

Yes in outline, with one condition (Major 1). Push flooding is a documented, current technique: CISA's Scattered Spider advisory lists "repeated MFA notification prompts leading to employees pressing Accept" and the 2025 update keeps it. The best-known case, Uber in September 2022, ran late at night and was paired with a message from someone posing as IT saying the prompts would stop once one was approved. So the table's shape holds: a person who is awake and alert denies; a tired person off the clock taps to make it stop; a flood is also memorable and gets mentioned in the morning. Cell by cell:

- Mid-morning, all counts: denied, and a dozen or more get reported. Fair.
- Late evening, two or three: denied. Fair. A dozen: tapped. Fair, this is the Uber shape.
- Early hours, two or three: slept through. Fair (prompts expire). A dozen or thirty: tapped. Fair; a buzzing phone on a hotel bedside wakes most people, and half-asleep is when people tap.
- "Tapped, reported in the morning" for thirty: fair and a good touch, because it shows the flood is its own tell.

The condition: since 2023 Microsoft Authenticator has number matching switched on for every tenant, and CISA recommends it for anyone on push MFA. With number matching a bare tap does nothing; the person has to type the number shown on the attacker's screen. A 2026 audience on Microsoft 365 will mostly never see a plain Approve/Deny prompt. The table is accurate only if the scene says Quayholt's app still asks Approve or Deny.

**Q2. Are the counts coarse enough to be safe?**

Yes. "Two or three / a dozen / one after another" and three times of day is the level of any news report. Nothing here is a schedule anyone could lift.

**Q3. Is "deny and report, because the report is what gets the password changed" right?** (lesson 3)

Yes, and it is the most useful line in the episode. A prompt you did not start means the password is known; denying it leaves the password working. The "Denied" result, where the player can send again, shows this well, as long as the card says so (minor 2).

**Q4. Is "ring back on the number on file, never one the caller gives" current guidance?** (lesson 2)

Yes. After the 2025 UK retail incidents the NCSC told organisations to review how the help desk authenticates staff before a password or MFA reset, and warned that knowing personal details is not proof. The CISA advisory describes the same caller pattern: research, ring the help desk, ask for a password or MFA reset. Ring-back on the number on file is the standard control, and the impostor offering "ring this mobile" is a real move.

**Q5. Does the episode blame staff?** (owner note on ca03-1)

No. Leila follows a procedure that makes the ring-back optional, and the defend half fixes the procedure. Gordon's tap is put down to tiredness. The ca03-1 note asks whether the episode would be better told through NPCs making the wrong choices. The prompt beat already works that way (the player picks the hour, Gordon reacts), and the defend queue has the player do the right thing. I would not move more of it to NPCs. One cheap addition fits the note: see "Mechanic proposal" below.

## Findings

**Major 1. The tap outcomes are out of date unless the prompt type is stated.** Number matching is now the default on the most common work platform (CISA fact sheet; Microsoft enforced it in 2023). Without a line saying otherwise, a learner can take away "my prompts can be tapped away" (wrong for most) or "this can't happen to us" (also wrong: number matching helps against a flood, but the attacker can still phone and ask for the number).
Fix, plan text for section 3, `mfa` intro, after the temporary-password sentence: "Quayholt's sign-in app still asks only Approve or Deny. Many firms now make you type a number shown on the sign-in screen, which a flood of taps cannot get past. A caller asking you to read that number out is the same attack."
Also in the flip or the existing defender note (`S:270`): "If anyone, even 'IT', asks you to approve a prompt or read out its number, that is the attack."

**Major 2. The temporary-password window is stated too firmly.** The plan says the temporary password works "until Gordon next signs in on his laptop and finds his own refused", so "probably until tomorrow morning". After a reset the attacker sets his own password on first sign-in, and Gordon's phone mail app may start asking for the password within hours. "Tomorrow morning" can teach that there is a safe overnight gap.
Fix, plan text: "The new password works until Gordon notices his own no longer does. He is at a conference living on his phone, so that could be hours, or the morning."

**minor 1. A request to move the sign-in app to a "new phone" is the same attack.** In current help-desk attacks the caller often asks for an MFA reset or a new device instead of, or as well as, a password. The episode only shows the password.
Fix, one line in the debrief or concept panel: "A caller asking to move someone's sign-in app to a new phone is asking for a reset too. Ring back first."

**minor 2. The "Denied" card should say the password still works.** Today's wording ("He taps No and thinks no more of it. The player can send again.") is right as a depiction but leaves the lesson implicit.
Fix: "Denied. He taps No and gets on with his evening. Your password still works, and he hasn't told anyone."

**minor 3. Caller ID is not proof.** The defend cards show numbers. Add to the impostor card's review text: "The number a call comes from can be faked. The ring-back works because you choose the number."

**minor 4. "Slept through" with prompts expiring is fine, but repeated denied or expired prompts are often logged.** Optional line in the defender note: "Prompts nobody approved are worth a look in the morning."

**minor 5. The supplier ring-back is now voiced (owner ca03-8).** Keep the switchboard line to a fact ("No engineer of that name is booked today"), with no judgement on Marcus, so the lesson stays on the number and not the person.

## Mechanic proposal (coordinator relay: as good as possible)

A no-cost addition in the overnight prompt in the defend queue: before the player picks Approve / Deny / Deny and report, a text message arrives on the card from "Quayholt IT": "We're seeing errors on your account, approve the next prompt and they'll stop." That is the Uber pattern at story level, it turns a three-button pick into a read, and it gives Deny and report a second reason. On-screen text only; no voice, art or engine cost beyond a line in the existing card. It also follows the ca03-1 note, since the learner sees the pressure an NPC would face.

## Proposed plan edits (for CA0 to fold in)

1. Section 3, `mfa` intro: add the Major 1 sentence. Replace the window sentence with the Major 2 wording.
2. Section 3, results list: "Denied" reworded as in minor 2.
3. Section 4: add the caller-ID line (minor 3) to the impostor's review text; add the "Quayholt IT" text to the overnight prompt card (mechanic proposal).
4. Section 7 strings: debrief or concept line from minor 1; defender-note line from Major 1.
5. Section 10: A1 can rise to 3 once Major 1 and 2 are folded in.

## Sources

- CISA, Implementing Number Matching in MFA Applications: https://www.cisa.gov/sites/default/files/publications/fact-sheet-implement-number-matching-in-mfa-applications-508c.pdf
- CISA advisory AA23-320A, Scattered Spider (updated July 2025): https://www.cisa.gov/news-events/cybersecurity-advisories/aa23-320a
- Malwarebytes on the 2022 Uber prompt flood and the WhatsApp "IT" message: https://www.malwarebytes.com/blog/news/2022/09/taking-up-the-slack-on-fatigue-attacks
- Coverage of the NCSC's 2025 help-desk reset warning: https://www.exponential-e.com/blog/ncsc-warns-of-it-helpdesk-impersonation-trick-being-used-by-ransomware-gangs-after-uk-retailers-attacked
- NCSC NZ, "Attack on the helpdesk": https://www.ncsc.govt.nz/insights-and-research/insights-reports/quarter-two-cyber-security-insights-2025/attack-on-the-helpdesk/
