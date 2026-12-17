# m10 Ghost plain-talk pass: changed lines (16 Dec)

Owner playtest note on `ghost_hold` (Ghost's second call, m02-refused route): the call spoke in riddles, the motive for helping was unclear, and "door ... in the log" could be mixed up with the security-office door log (whodunit clue 1) and the m08 mole story.

Door-log choice: Ghost no longer mentions a door or a door log ("logged in" and "log off" refer only to their login). The cost is named as a separate record, "The stair lock records whose login opens it." Ghost also says "I'm not in the bunker. I'm logged in to their duty desk from outside", so nothing reads as Ghost being the insider.

Line numbers are in the new files. Globals, tags, knots and gates are unchanged.

## Choice texts (VM-tester recipe must use the new ones)

| File:line | Old | New |
|---|---|---|
| m10_ghost_phone.ink:174 | `[Open it.]` | `[Open it. I'll take your help.]` |
| m10_ghost_phone.ink:184 | `[Keep your lock. HaX will open it.]` | `[No. HaX can open it without you.]` |

## Spoken lines

| File:line | Speaker | Old | New |
|---|---|---|---|
| m10_ghost_phone.ink:155 | Ghost | You turned me down once. I'm holding the stair lock from the duty desk. | You turned me down at St. Catherine's, so this isn't a deal. I want nothing from you. |
| m10_ghost_phone.ink:156 | Ghost | (new) | I'm not in the bunker. I'm logged in to their duty desk from outside, and I control the lock on the Gallery Stair. |
| m10_ghost_phone.ink:157 | Ghost | Vos buys for Zero Day. Zero Day wants the hospitals. | Pieter Vos is in the gallery to collect Zero Day's early copy of the database at four. |
| m10_ghost_phone.ink:158 | Ghost | (new) | Zero Day sold me St. Catherine's, and they'll sell every hospital hole in that copy to anyone who pays. |
| m10_ghost_phone.ink:159 | Ghost | (new) | I took down one hospital. I won't help them sell the rest. |
| m10_ghost_phone.ink:161 | Ghost | (new, ghost_gift card) | I can open the stair now. You already have Fonoti's name. |
| m10_ghost_phone.ink:163 | Ghost | I can open it now, and tell you who carries the card for the outer lock. | I can open the stair now, and tell you which guard carries the card for the outer lock. |
| m10_ghost_phone.ink:165 | Ghost | My hand's on that door in the log, and I can't take it back. | The stair lock records whose login opens it. Mine would be the first trace of me anyone has. |
| m10_ghost_phone.ink:167 | Ghost | (new, ghost_gift card) | Or I log off, and HaX opens the stair from her end. |
| m10_ghost_phone.ink:169 | Ghost | Or you keep my desk out of it, and HaX opens it her way. No name from me. | Or I log off, HaX opens the stair from her end, and you get no name from me. |
| m10_ghost_phone.ink:179 | Ghost | (new, ghost_gift card) | Done. The stair's open, and Fonoti still has the card. |
| m10_ghost_phone.ink:181 | Ghost | Done. Fonoti carries the code card. | Done. The stair's open. Fonoti, the guard at the outer lock, carries the code card. |
| m10_ghost_phone.ink:187 | Ghost | Your call. Then it's hers to open. | Your call. I'm logging off, and the stair is HaX's to open. |
| m10_ghost_phone.ink:47 | Ghost | The cupboard on the west wall's yours when you've answered. | Answer, and I'll give you the code for the cupboard on the west wall. |
| m10_ghost_phone.ink:79 | Ghost | Don't thank me. It's not for you. | Don't thank me. I'm doing it for the hospitals, not for you. |
| m10_ghost_phone.ink:87 | Ghost | He carries the code card, and he'll want to be off shift. | He carries the code card. He'll want to be off shift, so tell him that and he'll hand it over. |
| m10_ghost_phone.ink:88 | Ghost | Don't thank me. It's not for you. | Don't thank me. I'm doing it for the hospitals, not for you. |
| m10_ghost_phone.ink:106 | Ghost | Two hours' head start on everything in that bunker. Five buyers. One of them wants the hospitals. | I have a share of that database, two hours before the release. Five buyers want it, and one will use it on hospitals. |
| m10_ghost_phone.ink:107 | Ghost | It's my leaving fee. After tonight there's nobody here to find. | It's my leaving fee. After tonight I'm gone, and nobody will find me. |
| m10_ghost_phone.ink:108 | HaX | If it sells, the release console can kill that share. It only does one. | If Ghost sells, the release console can kill that share. It can only kill one share tonight. |
| m10_ghost_phone.ink:125-126 | Ghost | Then watch. Five buyers, and not one of them knows you're in the room. / It goes at four. Enjoy the view. | Then watch. None of the five buyers knows you're in the bunker. / It goes at four. |
| m10_ghost_phone.ink:138 | Ghost | My share stays where it is. A clean exit, for once. | I'm not selling. A clean exit, for once. |
| m10_phone_agent0x99.ink:656 | HaX | The resale's live. I can kill it. One go. | Ghost's resale is live. I can kill it, and the console only does that once. |

## Removed lines (their TTS clips become orphans)

- Ghost: "You turned me down once. I'm holding the stair lock from the duty desk."
- Ghost: "Vos buys for Zero Day. Zero Day wants the hospitals."
- Ghost: "I can open it now, and tell you who carries the card for the outer lock."
- Ghost: "My hand's on that door in the log, and I can't take it back."
- Ghost: "Or you keep my desk out of it, and HaX opens it her way. No name from me."
- Ghost: "Done. Fonoti carries the code card."
- Ghost: "Your call. Then it's hers to open."
- Ghost: "The cupboard on the west wall's yours when you've answered."
- Ghost: "Don't thank me. It's not for you." (both uses)
- Ghost: "He carries the code card, and he'll want to be off shift."
- Ghost: "Two hours' head start on everything in that bunker. Five buyers. One of them wants the hospitals."
- Ghost: "It's my leaving fee. After tonight there's nobody here to find."
- HaX: "If it sells, the release console can kill that share. It only does one."
- Ghost: "Then watch. Five buyers, and not one of them knows you're in the room."
- Ghost: "It goes at four. Enjoy the view."
- Ghost: "My share stays where it is. A clean exit, for once."
- HaX: "The resale's live. I can kill it. One go."

## Checked and left as they are

- Ghost `kept`, `kept_code`, `refused` opening, `selling` openers, `selling_menu`, `hook_refused`, `hook_lands` first line: already plain.
- HaX: "Kill the resale." (choice), "Confirmed. The resale went.", "Done. Five buyers just paid for nothing.", the `whats_live` resale lines, and the `tesseract` line "Ghost wasn't wrong about the problem. I said so then. Wrong about the answer.": plain.
- Fonoti's option "[Ghost says you'll want to be off shift.]" still matches Ghost's line 87.
- Ghost's narrated texts in `six_oclock` `phone_beat` and the scenario timed text "Left at the stairs. I can see you, and so can they." were not in scope and are unchanged.
