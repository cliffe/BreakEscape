# ca11 "Misdirected data": practitioner read (S4)

Read before build, 27 Nov 2026, by an Opus agent acting as a Cyber Security awareness practitioner with data protection experience (owner ruling s4). No human reader. Plan read: `ca11_PLAN.md` (R5), sections 3 to 5 and owner item 6. Owner answer ca11-8 applies: Yusuf Demir is the colleague who sent the file.

Counts: 0 Blocker, 2 Major, 4 minor.

## Questions and answers

**Q1. Are the two endings of the key message accurate?** (section 5b)

Mostly. The reported ending has the right parts in the right order: logged as a breach, Payroll's change found and reversed, the six people told, the regulator told, the control fixed. One reason is wrong (Major 1). The not-reported ending is accurate in spirit and needs one clause (minor 1).

**Q2. Is the 72-hour wording right?**

Yes. The ICO's wording is to report "without undue delay and, where feasible, within 72 hours of becoming aware", and only where the breach is likely to risk people's rights and freedoms. The plan's rules ("the 72 hours run from when the organisation knows", "never write that the player has 72 hours", "the data protection lead decides") are correct and well put. "It knew when the colleague did" is a fair simplification: the European guidance the ICO follows treats a firm as aware once it is reasonably certain personal data has been compromised, and a firm cannot use slow internal reporting as an excuse. The 72 hours include weekends. The ICO's breach guidance is under review after the Data (Use and Access) Act 2025, but the 72-hour rule stands.

**Q3. Is the sheet a fair picture of what does harm?**

Yes. Payroll number, date of birth and postcode is a typical knowledge-based check. Payroll diversion, where a caller or emailer posing as an employee changes where their pay goes, is a well-documented fraud. The FBI's advice is the episode's own fix: confirm any bank-detail change on contact details already held, never ones in the request. The notepad stays at the level of a news report.

**Q4. The rule "Not every misdirected email goes to the regulator... Here the details were used, so it does."**

The first half is right. The second half gives the wrong trigger (Major 1).

**Q5. Do the sender task and its result lines teach the right habit?**

Yes. "Send less" is data minimisation, a core UK GDPR principle. "Check the address, not the name" targets the cause of most misdirected email: autocomplete picking the wrong person. The "External" tag on the address-book row reflects a real control and is worth naming (mechanic proposal).

**Q6. With Yusuf as the sender (ca11-8), does anything blame staff?**

That is now the main tone risk (Major 2).

## Findings

**Major 1. The reason for telling the ICO is wrong.** The plan says Carrholme told the ICO "because their details had been used". The trigger is likely risk, judged when the breach is found, not later misuse. An HR export with dates of birth, home postcodes, mobile numbers and next-of-kin phones, open in another firm's shared mailbox for half a day, would very likely be reportable even if nobody had touched it. As written, learners can take away "only report it if it gets misused", which is the habit the episode is meant to break.
Fix, reported ending: replace "Because their details had been used, Carrholme told the ICO, the UK's data protection regulator." with "The file held dates of birth, home addresses and contacts for six people and had sat in another firm's inbox, so the lead judged it a risk to them and told the ICO, the UK's data protection regulator."
Fix, accuracy rules: replace "Here the details were used, so it does." with "Here the file held enough to pass Payroll's check, so the lead reports it. That would be true even if nobody had used it."

**Major 2. With Yusuf as the sender, "Report" must not read as reporting Yusuf.** The key message ("Since it's gone, no need to make a fuss?") now comes from a named colleague the player can walk up to. If the right answer reads as going over his head, the episode teaches that owning up gets you reported, which is the opposite of what the NCSC asks of a reporting culture.
Fix, plan text for the item: Yusuf's line becomes "Sam at Hollinsbrook says it wasn't for him and he's deleted it. I'd attached the HR file by mistake too. Since it's gone, do we still need to tell anyone?" Review text for Report: "Yes. You tell the data protection lead, and you tell Yusuf you're doing it with him. Owning up the same day is what let Payroll reverse the change before Friday." Tomasz's sign-off thanks Yusuf for saying so, and keeps the fault on Payroll's phone check (as the plan already does).
Also in Yusuf's own lines (he is in the room): one line where he says the address book put the two Sams next to each other. That puts the cause on the design, not on him.

**minor 1. The not-reported ending should say the report is still owed.** Add: "Carrholme still had to tell the ICO, late, and explain why."

**minor 2. Telling the six people.** Correct to show it every time. Keep the plan's "what had gone out and what to watch for", which is what good practice and the ICO expect when the risk to people is high.

**minor 3. "He says it's deleted" lowers the risk.** Correct. Asking the recipient to confirm deletion in writing is the usual step; the plan's Sam reply already does this. No change.

**minor 4. Payroll's notice "We don't put names in email."** Good practice, keep.

## Mechanic proposal

A cheap addition in 5a: when the player picks the external Sam, show the warning a real mail system would show ("This recipient is outside Carrholme") before Send, and let them carry on anyway. It is honest about what systems do, it shows that the warning is easy to click past at the end of a day, and the result screen can then say "the warning was there; one second to read the address is the habit". On-screen text only, no new art or voice.

## Proposed plan edits (for CA0 to fold in)

1. Section 5b reported ending: Major 1 wording. Not-reported ending: add the minor 1 clause.
2. Section 5 accuracy rules: Major 1 wording.
3. Section 5b key message, its review text, Tomasz's sign-off and Yusuf's lines: Major 2 wording (fold in with the ca11-8 rewrite).
4. Section 5a: the external-recipient warning (mechanic proposal).
5. Section 13: A1 to 3 once items 1 to 3 are in.

## Sources

- ICO, 72 hours: how to respond to a personal data breach: https://ico.org.uk/for-organisations/sme-web-hub/72-hours-how-to-respond-to-a-personal-data-breach
- ICO, Personal data breaches: a guide: https://ico.org.uk/for-organisations/guide-to-dp/guide-to-the-uk-gdpr/personal-data-breaches
- ICO, personal data breach examples (misdirected email, internal log): https://ico.org.uk/for-organisations/report-a-breach/personal-data-breach/personal-data-breach-examples
- FBI IC3, payroll diversion: https://www.ic3.gov/PSA/2018/PSA180918
- NCSC, Phishing attacks: defending your organisation (reporting culture): https://www.ncsc.gov.uk/guidance/phishing
