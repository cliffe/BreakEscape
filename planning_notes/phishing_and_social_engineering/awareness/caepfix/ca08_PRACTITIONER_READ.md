# ca08 "After the click": practitioner read (S4)

Read before build, 27 Nov 2026, by an Opus agent acting as a Cyber Security awareness practitioner with incident-response experience (owner ruling s4). No human reader. Plan read: `ca08_PLAN.md` (R5), sections 1, 4, 5 and owner item 7.

Counts: 0 Blocker, 1 Major, 4 minor.

## Questions and answers

**Q1. Is the table of what the stranger does, and what the colleague can notice, realistic?** (section 4)

Yes. It matches published cases closely. Microsoft's January 2026 write-up of a fake sign-in page campaign against business mailboxes describes the same steps: a mailbox rule that deletes incoming mail and marks it read, so the victim sees nothing; more than 600 emails sent from the victim to their contacts; replies to worried recipients answered and then deleted; and changes to sign-in methods that responders have to undo. Proofpoint and others describe rules that hide replies to fraudulent payment emails. Reading first, hiding second and the mass send last is a fair pattern. "The sign-in page asked me twice" is a recognised tell for this kind of page. The 20-minute folder copy and the "forgot password" on a second system are plausible.

**Q2. The rules of the hour.**

Sound as a game model. A real stranger may sit quietly for days, and the plan already says so on the end screen. Hana letting the first sign go is honest behaviour, and the wording keeps it about Hana. No change.

**Q3. The rules of the replay, and "at Quayholt a password change signs other sessions out; not every system does".**

This is the one place the model is kinder than reality (Major 1). With a fake sign-in page of this kind, the stranger usually holds a live session, not just the password. Microsoft's guidance for exactly this campaign is: "Password resets alone are insufficient"; responders must revoke sessions, remove the attacker's inbox rules and undo sign-in method changes. Whether a password change ends an existing session depends on the system and the app. The plan's hedge is true for a fictional firm, but the replay shows the quiet fix working at once, which is the comforting belief the episode exists to break.

**Q4. What the service desk does, and what is left when nobody tells it** (5a rule 6).

Correct and well chosen: sign out every session, remove the rule and the added phone, reset the other system, ring the client, warn the contacts, tell the clients whose records went, pull the email from every inbox and look for who else used the page. That is a fair list for staff to see. The "nobody goes looking for who else was caught" line is the strongest point in the episode, because only a report starts that search.

**Q5. The client's "I'll pay it first thing tomorrow" and the bank recall "which does not always work".**

Both fine. A recall request is the standard step, the FBI's IC3 gives the same advice, and it often fails once money has moved on. In the UK, consumers, micro-enterprises and charities can now claim reimbursement for this kind of fraud from their bank, up to £85,000, under the Payment Systems Regulator's rules from October 2024. That does not make the line wrong (the client may be a larger firm, and the money is still lost to someone), so no change is needed. Do not add a line saying the client is refunded.

**Q6. The existing settlement email asks a client to pay an insurer. Is that odd?**

A little. Insurers pay settlements out. Clients pay insurers premiums, an excess, or a recovery. The fraud works either way, and the existing item is scored and shared with the twin, so keep the shape and fix the label (minor 1).

**Q7. Does the action list read as instructions?**

No. Action names and outcomes only, no product screens, no steps. Every item is already described in public guidance written for defenders.

**Q8. Does anything blame staff?**

No. Hana is busy, not careless, and Anjali's rehearsal treats the embarrassed opening kindly. This matches the NCSC's position that nobody can be expected to spot every phish and that reporting, not clicking, is what to measure.

## Findings

**Major 1. The quiet password change ends the stranger's session too neatly.** Rule 5 of the replay drops the session five minutes after Hana changes her password. With a fake sign-in page the stranger often holds a session that survives a password change.
Fix, keeping the model and its guarantees as they are (no re-run needed), plan text for 5a rule 5 and the log line: replace "at Quayholt a password change signs other sessions out; not every system does" with: "Quayholt's system happens to sign other sessions out when a password changes. Many don't. A session taken through a fake page can carry on after the password has changed, so telling IT is the only fix you can count on." Add to the debrief's one-line differences: "A password change on its own may not sign the stranger out."
Stronger option, if CA0 wants it and the model tests can be re-run: the change does not drop the session at all, and the stranger carries on until the desk signs them out. That is truer, but it makes "password only" and "let it go" hard to tell apart in many runs, which breaks the "no two replays match" guarantee. I recommend the wording fix.

**minor 1. The settlement direction.** Plan text, section 10 risk bullet and the reply action: call it "the excess due on the claim" in the action label and the client's reply ("Thanks Hana. I'll pay the excess first thing tomorrow."). Leave the scored email's body alone unless the twin is regenerated anyway; if it is, change its subject to the excess too.

**minor 2. "Leave the device as it is" should cover the email too.** For a credential phish the more common wrong habit is deleting the email out of embarrassment, which stops IT finding everyone else who got it.
Fix, lesson 3: "Change the password on the real site. Leave the device and the email as they are; IT will want both."
Anjali's reply to "I shut the laptop down": "Leave it on and leave the email where it is. We use both to find everyone else that page caught."

**minor 3. The rehearsal's password hedge.** "Then I'll treat it as yes; that's the safe way round." is right. Add nothing about how to tell.

**minor 4. Real cases are slower and quieter.** The end screen's line about days of quiet reading is good; keep it on every end screen, not only some.

## Mechanic proposal

None needed. The takeover clock teaches the right thing in a way staff will remember. The one change that matters is the wording in Major 1, which costs nothing.

## Proposed plan edits (for CA0 to fold in)

1. Section 5a rule 5: the Major 1 wording, in the rule and in the log line the replay shows.
2. Section 1 lesson 3 and section 5b: the minor 2 wording.
3. Section 4 action table and section 10: "excess due on the claim" (minor 1).
4. Section 11: A1 to 3 once item 1 is in.
5. Section 12 item 7: mark the practitioner check done, with this file as the record.

## Sources

- Microsoft, multistage fake sign-in page and email-compromise campaign, January 2026 ("Password resets alone are insufficient"): https://www.microsoft.com/security/blog/2026/01/21/multistage-aitm-phishing-bec-campaign-abusing-sharepoint/
- Proofpoint, mailbox rules as a post-takeover tactic: https://www.proofpoint.com/us/blog/threat-insight/mailbox-rules-o365-post-exploitation-tactic-cloud-ato
- FBI IC3 on business email compromise and asking the bank to recall funds: https://www.ic3.gov/PSA/2019/PSA190910
- Payment Systems Regulator, reimbursement rules from 7 October 2024: https://www.psr.org.uk/news-and-updates/latest-news/news/psr-confirms-its-decision-on-app-scams-reimbursement/
- NCSC, Phishing attacks: defending your organisation: https://www.ncsc.gov.uk/guidance/phishing
