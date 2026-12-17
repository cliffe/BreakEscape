# m05 debrief trim: changed and cut spoken lines

Build of `DEBRIEF_TRIM_HANDOVER.md`. Files: `closing` = `ink/m05_closing_debrief.ink`, `hax` = `ink/m05_phone_agent_0x99.ink`. Original debrief kept in git at 0cc0cc5a9f.

## Changed or new spoken lines (re-voice candidates)

| Where | Old | New |
|---|---|---|
| closing:mission_outcome_assessment (91%) | one longer upload line | "The final upload stopped at ninety-one per cent. The rotation windows were in the last of it, and they never went." then "Without those, what they have is a very expensive paperweight." |
| closing:mission_outcome_assessment (97%) | as above, 97 | same pair, ninety-seven per cent |
| closing:mission_outcome_assessment (99%/called in) | one line | two lines, the second "One per cent from the whole lot. Without it, what they have is a very expensive paperweight." |
| closing:mission_outcome_assessment (halloran_accused) | separate re-key lines | "One region's window did go. When Security moved on Dr Halloran, he brought the upload forward. The Home Office is re-keying the East of England a month early." |
| closing:mission_outcome_assessment (99%/called in), review fix | second line "One per cent from the whole lot. Without it, ..." | "One per cent was all they were missing. Without it, what they have is a very expensive paperweight." |
| closing:campaign_impact_arrested_no_coop, review fix | "...The placements carry on. We have forty-seven names, and no idea which of them she's already turned." | "...The placements carry on, and we can't tell which names she's already turned." |
| closing:public_exposure, review fix | "We rang the forty-seven on that list..." said on every route with the list | same line, only when no Recruiter offer was made (the reckoning tells the list otherwise) |
| closing:future_implications, review fix | "That's the first time we've had them in the same sentence." | "That's the first link we've had between them." |
| closing:torres_outcome killed | several lines across choices | "David Torres is dead." / head-on-rack line / "The pathologist thinks twenty minutes would have been enough." / "Elena Torres is a widow now, still fighting Stage 3 cancer. No treatment, no protection. Sofia is eleven. Miguel is eight." |
| closing:public_exposure | exposure choices plus consequence knot | "The twenty-three placements are blown. The Initiative is finished in this country, for now." / "And you did it as one of ours. When this goes right, nobody hears about us at all." / "Your consultant cover is burnt, and Netherton wants you in his office at two." |
| closing:future_implications | per-route conditionals | "The Recruiter takes her orders from the Architect. That's the first time we've had them in the same sentence." / "Somebody pays the Architect, too. Next, we follow the money." / "That's everything." |
| hax:extract_call | "Once you're out ... could walk" and "QDC's people are nearly at the vault" | cut; replaced by "You've read everything in that vault. Say when." (new line) when all three items are read |
| hax:support_hub (call-in choice) | "I'm done here. Bring me in." then "Bring me in." again in the call (same words twice) | player choice "I'm done here. Call me." (live proof finding; not voiced) |
| hax:extract_go | after "Bring me in": "Front entrance. Walk like you work there." then an "On my way" confirm choice | "Front entrance. Walk like you work there." then "Thursday, nine o'clock. My office." then end; the "On my way" choice is gone (`extract_confirm` removed). `#ending_check` moved to the "Bring me in" choice |
| hax:hax_torres_why, npc_patricia_morgan:torres_why, phone_patricia:phone_torres_why | no way out after a partial answer | new player choice "That's all I have for now." (first person). In person only, review fix: Patricia answers "Then keep looking. Come back when you have the rest." before the chat closes (lint exit-no-reply); HaX and the phone Patricia return to their hubs, so they need no reply |

## Cut lines (HaX or Narrator speech, and choices, in the original debrief)

The list is every line of the original not present word for word in the new file, so merged lines appear both here and above.

- Agent HaX: A month of overtime for the Home Office. Nobody dies of it, because they moved first.
- Agent HaX: An approach. A recruiter's leaflet, with a deadline scribbled on the back.
- Agent HaX: And a boss who told Security to stop asking.
- Agent HaX: And everything he knew about the Initiative died with him. We're mapping it the hard way now.
- Agent HaX: And how TalentStack actually works. The front, the payments, the approach.
- Agent HaX: And pays them like one. The Initiative got eight hundred and forty-seven thousand dollars for this job alone.
- Agent HaX: And you did it as one of ours. When this goes right, nobody hears about us at all. This week, three newspapers are asking who their source was.
- Agent HaX: And you got him early. Three months in, not three years. He still knows it was wrong. We can work with that.
- Agent HaX: But there was a gap between stopping it and walking away, and a man died in it. The review board will ask about that gap.
- Agent HaX: Elena is reading about it from a hospital bed.
- Agent HaX: Elena Torres is a widow now, still fighting Stage 3 cancer. No treatment, no protection.
- Agent HaX: {final_choice == "combat_lethal": You know the answer to that.|Ask me in a year.}
- Agent HaX: For the training file: a boss who told Security to stop asking.
- Agent HaX: For the training file: an approach. A recruiter's leaflet, with a deadline scribbled on the back.
- Agent HaX: For the training file: hours. A cryptography badge in the server hallway near midnight, and nobody asked why.
- Agent HaX: For the training file: hours. Two in the morning, week after week, and nobody asked why.
- Agent HaX: For the training file: money. Debts he didn't declare, and treatment no insurer would touch.
- Agent HaX: Go home. Take the rest of the day.
- Agent HaX: Halloran had the same recruiter at her table in Zurich. She reported it, late. Torres never reported anything.
- Agent HaX: {handler_trust >= 60: You put the programme ahead of the man. I understand the logic.|It's a win for the file. His family paid for it.}
- Agent HaX: He'd been ENTROPY's for three months. He was also a husband and a father. Both of those were true on the floor of that data centre.
- Agent HaX: He's met some of the Recruiter's other candidates. Not the list. We'll come back to that.
- Agent HaX: He's met some of the Recruiter's other candidates. The envelope's with her now, so that's where we watch.
- Agent HaX: He's motivated. Elena's treatment depends on him.
- Agent HaX: Hours. A cryptography badge in the server hallway near midnight, and nobody asked why.
- Agent HaX: Hours. Two in the morning, week after week, and nobody asked why.
- Agent HaX: If he wobbles, we'll know. That's the job now.
- Agent HaX: I know. I read the report.
- Agent HaX: In exchange, he gives us the Insider Threat Initiative from the inside.
- Agent HaX: It already has. Your consultant cover is burnt, and Netherton wants you in his office at two.
- Agent HaX: It did. Not only them.
- Agent HaX: I trust your judgement. Last night proved that.
- Agent HaX: It worked. This time.
- Agent HaX: Let's go through it.
- Agent HaX: Maybe. We'll never know what he'd have said with the upload dead and his hands empty.
- Agent HaX: Nine per cent to spare. You bought that yourself.
- Agent HaX: No. And he'll say so, if anyone ever asks him.
- Agent HaX: Not through us. He's in police hands now, and we don't get to walk into their interview rooms.
- Agent HaX: No. What he told us stays with us. The court sees him without it.
- Agent HaX: Old software with a known flaw nobody had patched, and an admin login in a lockbox whose code was Owen's badge number.
- Agent HaX: Once you were in, one account was allowed to run far more than its job needed. That's how you reached the Architect's sign-off.
- Agent HaX: One region's did. When Security moved on Dr Halloran, he brought the upload forward, and its window went out before you got there.
- Agent HaX: Our evidence reached them without our name on it. What a court gives him is out of our hands.
- Agent HaX: Owen's, on paper. One sysadmin, after the budget cuts. The CEO wanted a clean audit more than a safe one.
- Agent HaX: Owen was, when he wasn't fixing everything else. The portal was worse: old software nobody had patched, and an admin login whose code anyone could read off a swipe log.
- Agent HaX: Patricia's copy of the CEO's email went to the Home Office review with everything else. Nobody signs off on a stand-down like that twice.
- Agent HaX: QDC's readiness review passed. Nobody asked who cancelled Patricia's interview.
- Agent HaX: QDC's readiness review passed. Nobody asked who told Patricia to stop looking.
- Agent HaX: {recruiter_deal_offered: He's met some of the Recruiter's other candidates. Not all forty-seven, but it's a start.|He's met some of the Recruiter's other candidates. It's a start.}
- Agent HaX: Social Fabric. Ransomware Incorporated. Zero Day Syndicate. Critical Mass. Now the Insider Threat Initiative.
- Agent HaX: Sofia and Miguel get their mother through this, and a father on remand. It's more than they had at eight o'clock last night.
- Agent HaX: Sofia is eleven. Miguel is eight.
- Agent HaX: Someone who never has to hear the ambulance not come.
- Agent HaX: That part worked.
- Agent HaX: That's what the review board will want to hear. I'm not sure I do.
- Agent HaX: The Architect's authorisation is the part I keep coming back to. A casualty projection, reviewed, and filed as an acceptable cost.
- Agent HaX: The authorisation goes up on Task Force Null's wall, with every other directive we've pulled off a cell.
- Agent HaX: The board won't. Owen might.
- Agent HaX: The breaker did what you couldn't.
- Agent HaX: The cells share suppliers, targets and a signature. The Architect runs them like a business.
- Agent HaX: The final upload stopped at ninety-one per cent. The key material left in pieces over six weeks. The rotation windows were in the last of it, and they never went.
- Agent HaX: The final upload stopped at ninety-seven per cent. The key material left in pieces over six weeks. The rotation windows were in the last of it, and they never went.
- Agent HaX: The Home Office is re-keying the East of England a month early.
- Agent HaX: The Initiative is finished in this country, for now.
- Agent HaX: The job got done. I'm still deciding about the rest.
- Agent HaX: Then backing off was right. It cost us whatever he knew, and I'd still rather have you back.
- Agent HaX: The people who'd have waited too long for that ambulance will never know your name. But they're alive.
- Agent HaX: The same hand.
- Agent HaX: The twenty-three placements are blown. Their employers are running their own investigations.
- Agent HaX: The upload was the priority. Nobody will argue that.
- Agent HaX: They do. For everyone near him.
- Agent HaX: Three per cent. I'd rather not do that again.
- Agent HaX: Torres is an asset now. We'll be leaning on him for months.
- Agent HaX: Torres knows where his came from. That's a thread we can pull.
- Agent HaX: We'll be watching for their reply.
- Agent HaX: We'll map the Initiative the slow way. Harder, but doable.
- Agent HaX: Yes. Dr Halloran will want to hear you say it.
- Agent HaX: Yes. You should have.
- Agent HaX: You did. And now we're both living with what came after.
- Agent HaX: You found him by what he did. Next time, look for the signs that come before.
- Agent HaX: You had a lead on Ben Ashworth, broke and on nights, and you never spent a name on him. That's the job.
- Agent HaX: You had him before the server did. The research portal only showed a badge. You'd already put his name to it.
- Agent HaX: You never let him hide behind his story. Cold, maybe. But you saw it clearly.
- Agent HaX: Your consultant cover is burnt. Netherton wants you in his office at two.
- Agent HaX: You said fast and direct. Fast, and the file still holds. That's harder than it looks.
- Agent HaX: You said fast and direct. Fast, yes. The file paid for it.
- Agent HaX: You said you'd be methodical. Most of the night, you were.
- Agent HaX: You said you'd be methodical. The file's thinner than that promise.
- Agent HaX: You said you'd be methodical. You were.
- Agent HaX: You said you'd read the room. Most of the night, you did.
- Agent HaX: You said you'd read the room. Then you put people in it on the floor.
- Agent HaX: You said you'd read the room. You did.
- Agent HaX: You went looking for the man underneath.
- Agent HaX: You went looking for the man underneath. Then you left him on the floor.
- + [And the family?]
- + [And the research portal?]
- + [Can we trust him?]
- + [Did I get him right?]
- + [ENTROPY needed to see this cost them something.]
- + [He did this. Actions have consequences.]
- + [He'd stopped listening. Talking was over.]
- + [I couldn't win that fight.]
- + [I'd do it the same way again.]
- + [I did my job. The rest isn't my department.]
- + [I should have stayed with him. I know.]
- + [Is there any way back to a cooperation deal?]
- + [It had to come out.]
- + [It was the only way to make sure they can't rebuild it.]
- + [Nobody was watching the logs?]
- + [QDC won't like seeing that in my report.]
- + [Same hand as the other cells?]
- + [What do we get out of it?]
- + [What have we got from him so far?]
- + [Whose job was it to fix that?]
- + [Who signs off on a number like that?]
- + [Will it come back to SAFETYNET?]
- + [Will the court know he talked?]
