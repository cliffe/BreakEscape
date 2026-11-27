# ca17 "Acceptable use": practitioner read (S4)

Read before build, 27 Nov 2026, by an Opus agent acting as a Cyber Security awareness practitioner (owner ruling s4). No human reader. Plan read: `ca17_PLAN.md` (R5), sections 1, 3, 4, 10 and owner item 8. Owner answer ca17-7 applies: the episode is renamed "Acceptable use".

Counts: 0 Blocker, 3 Major, 4 minor.

## Questions and answers

**Q1. Could a clerk at a firm like this pause protection at all?** (Monday)

On a managed work PC, mostly no. With Microsoft Defender and tamper protection on, which is the default, real-time protection cannot be switched off for a week; a manual toggle turns itself back on after a short while. A standard user usually cannot change it at all. On an unmanaged shared PC at a small firm running a consumer antivirus, yes: products like Avast offer "pause until restart" and "indefinitely" to whoever is at the keyboard. As written, "Pause it for the week?" offered by the protection itself is not plausible on a managed PC (Major 1).

**Q2. Is it put correctly that installed software acts as whoever is signed in?**

Yes. Ordinary software runs with the signed-in user's permissions and opens whatever they can open. "This PC said yes without asking anyone" is right for software that installs for one user without admin rights, which many do. The Thursday rule ("whatever the clerk can open, the converter can open as the clerk") is the correct model.

**Q3. Is "one file out" a fair picture and not a how-to?**

Not a how-to: no tools, no steps, no real names. As a picture it understates. Fake file converters are a live threat (the FBI warned about them in March 2025, and one was linked to a ransomware attack on a US publisher), and real ones steal saved passwords and browser sessions, or open the door for ransomware. "One send" is a fine game limit if the screen says so (minor 1). The bigger problem is the bank line (Major 2).

**Q4. Is a shared drive that staff can put files into and only Accounts can open plausible?**

Yes, though not the default. A folder people can drop files into without seeing what is there can be set up on a Windows file share or as a file request in a cloud drive. At a haulier, it would exist only if IT had set it up for Accounts. Keep the Thursday prompt, which states the rule outright. The fallback ("hand it to Accounts and keep no copy") is not needed.

**Q5. Is the caller's two minutes at an open screen described as looking and copying and nothing more?**

Yes, and that is the right level. Two minutes is enough to read, photograph or copy a file. No change.

**Q6. Does any line say protection would always catch a bait?**

No. The honest point ("a newer one might get past it") is there. Keep it.

**Q7. Does anything teach the wrong habit?**

Two lines do (Major 2 and Major 3).

## Findings

**Major 1. "Protection paused for the week" is not something most clerks can do.** Staff on managed PCs may take away a false comfort ("I couldn't turn it off if I tried"), and staff at small firms the wrong idea of where the risk is.
Fix, recommended: make the shared PC's setup explicit and keep the layer. Plan text, Monday: "Monday, the route planner is crawling. The shared PC's antivirus, the one that came with it, offers: 'Pause protection: until restart / indefinitely'. Pause it, or leave it on and tell the desk." Desktop line for the shield icon: "Paused 'indefinitely' since Monday. Nobody checked your converter when it arrived." Add to the honest points on the panel: "On most managed work PCs you can't switch protection off. If anything ever offers to let you, that's one to ask about."
Alternative, if CA0 wants Tarrowby to be a managed shop: Monday becomes a download warning a standard user can click past ("This file isn't commonly downloaded. Keep anyway?"), on a route-planner add-on from a forum, with Keep or Delete and tell the desk. Same layer, same rule.

**Major 2. "The bank signed itself out, nothing here for you" is wrong on an infected PC.** With the converter running as the clerk, browser-saved passwords and open sessions are exactly what this kind of malware takes. The line teaches that personal banking on a shared work PC is harmless, which is the wrong lesson.
Fix, plan text for the browser history item: "The match on the broadcaster's site: nothing here for you. The bank: it signed itself out and no password was saved, so not this time. A saved password would have been the best thing on this PC." Keep football as the harmless personal use, and do not hold the bank up as an example of it.

**Major 3. The lesson says "One slip on its own didn't let anyone in."** In the model that is true, but in real cases one trojan converter has been enough (the publisher case above). As a takeaway it invites "one slip is fine".
Fix, section 1 lesson text: "The rules are there because someone outside can use what we leave open. This time it took two or three slips lining up on one PC, because the other habits held. Next time one might be enough, so each one counts. Where I get software, whether I leave protection on, whose sign-in I use, where a file goes, whether I lock the screen: those are mine to decide. When I'm not sure, I ask first, and the answer is often yes."
The first find's shown line ("One slip. The next thing they needed wasn't there.") then needs: "This time."

**minor 1. Say that "one send" is a game limit.** Look-round summary footer: "Real software like this takes more than one file: saved passwords, open sessions, whatever it can reach. One send is this game's limit."

**minor 2. Name the real source of the bait.** Launch panel, after "where a search would find it": nothing more is needed, but the debrief can say "Fake file converters are a real and current trick; the FBI warned about them in 2025." Optional.

**minor 3. The rename (ca17-7).** "Acceptable use" also needs the brief and the drill intro to stop calling it "spot it"; grep both before sign-off.

**minor 4. The yellow note with Accounts' password.** "Paper, on the monitor. You're not in the room" is right. The Wednesday call should say the note itself is a slip, so the player does not think only signing in as her is: "The note on the monitor has her password." add "Anyone at this desk can read it."

## Mechanic proposal

The plan is strong. One change would lift it for general staff: in the week, make the "ask first" option visible as a cost and a yes, the way Nilesh does later. When a tile is set to "tell the desk" or "message the service desk", the Run's line for that day shows the desk's reply ("Portal version installed for you, ten minutes"). The safe choice then reads as quick and normal, not as the slow option. On-screen text only; no voice, art or engine cost beyond a line per held call.

## Proposed plan edits (for CA0 to fold in)

1. Section 4, Monday: Major 1 wording (or the download-warning alternative). Section 3 table, shield icon line. Section 4 honest points: the managed-PC sentence.
2. Section 3 table, browser history line: Major 2 wording.
3. Section 1 lesson and section 4 first find: Major 3 wording.
4. Section 3 summaries: minor 1 footer.
5. Section 10 risks: mark the drive question answered (plausible, keep); section 11 item 8 done; A1 to 3 once items 1 to 3 are in.

## Sources

- Microsoft, Protect security settings with tamper protection: https://learn.microsoft.com/defender-endpoint/prevent-changes-to-security-settings-with-tamper-protection
- Microsoft Support, virus and threat protection (real-time protection turns back on): https://support.microsoft.com/help/4490103
- Help Desk Geek, Avast pause options (10 minutes, an hour, until restart, indefinitely): https://helpdeskgeek.com/how-to-turn-off-or-disable-avast-temporarily/
- Malwarebytes on the FBI's March 2025 fake file converter warning: https://www.malwarebytes.com/blog/news/2025/03/warning-over-free-online-file-converters-that-actually-install-malware
- ITPro, fake file converters and the Lee Enterprises ransomware link: https://www.itpro.com/security/malware/fake-file-converter-tools-are-on-the-rise-heres-what-you-need-to-know
