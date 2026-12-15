# m09 S3 dialog review (Sonnet)

Scope: spoken lines new or changed since d75e6c2f80 (S3, S3b and the Haiku pass). Fix commits 8eaf08e255 and 82ebf75c7a on feat/m09-s1.
Checks: compile 16/0 failed; validator 0 ERROR; `tools/run-ink-routes.sh` 1143 routes, 0 failed; `check_mapping_index_drift.rb main` 0 failures; no test/ or test/js pins on the changed text (only route pins, updated).

## Findings

| # | Tag | Where | Finding | Outcome |
|---|---|---|---|---|
| 1 | Major | m09_sorensen_door.ink:58 | HaX says "Bin by the hatch" at the cage door; the player never saw a hatch on this route. | Fixed: "One bin is Derek Lawson's file, written up by whoever ran him. ..." |
| 2 | Major | m09_phone_nightshade.ink:38 | "Her card" had no antecedent (the only "her" nearby is HaX). | Fixed: "Sorensen's card is on custom keys. The factory ones won't read it. Don't guess." r36 pin updated. |
| 3 | Major (house rule) | m09_closing_debrief.ink:286-367 | Debrief spine ran 14 lines with no choice (15 on r19); limit is 9. | Fixed: a seam choice after the m08 stance line, `[Let HaX walk us through how we got in, sir.]` / `[Just sign it, sir.]`. Run 1 is at most 9, run 2 at most 8. r57 now pins `maxRun 9`. No clip text changed. |
| 4 | Minor | m09_sorensen_door.ink:117 | Sorensen repeated the narrator beat ("the other bin went in"). | Fixed: "Then take it. You should have chosen at the hatch." r28 pin updated. |
| 5 | Minor | m09_sorensen_door.ink:103 | "Then that one." ambiguous. | Fixed: "Then take that one. The other's going in." r28 pin updated. |
| 6 | Minor | m09_sorensen_door.ink:70 | "Then take him." figurative (Derek is a file). | Fixed: "Then take it. He'd want to be read." r26 pin updated. |
| 7 | Minor | m09_phone_torres.ink:40 | Fragment "Then the placing sheet." lost its pointer. | Fixed: "Find the firm's box, then read its placing sheet." r34 pin updated. |
| 8 | Minor | m09_jesse_tran.ink:84-85 | "the other way" euphemism; hands-off-keyboard beat repeated line 59. | Fixed: "Then we do this the hard way." / "He stands and rolls his shoulders." r56 pin updated. |
| 9 | Minor | m09_sorensen_hatch.ink:195 | P9 choppy "A stamp. And ...". | Fixed: "A stamp, and every box that went in the feed, by number, in my head." r31 pin updated. |
| 10 | Mild | m09_briefing.ink:17-18 | Anchor's two lines pivot abruptly. | Left. |
| 11 | Mild | m09_phone_gary.ink (How does it work?) | "shelf mark" P14 figure. | Left (reads as a literal archive term). |
| 12 | Mild | m09_old_coyote.ink:46 | Slight non sequitur against "jamming". | Left. |
| 13 | Flag | m09_old_coyote.ink:114 | "Fence isn't going anywhere." Not a changed row. | Left. |

Design note on #3: the walkthrough choice makes the VM recap (two HaX lines, P6 exposition) opt-in. The two Narrator debrief lines are voiced (cached TTS), so they were not merged or edited.

## Concision pass (skill 2l)

- P1-P14 hits in scope: P9 once (#9), P14 three times (#6, #11, #5 partly), P6 once (recap, now opt-in). All other new lines are under 25 words.
- Repeat facts: door/hatch narrator-versus-Sorensen repeat (#4). No others.
- Monologues of 4+ NPC lines without a choice: debrief spine (#3, fixed). Door bin choices run at most 4 lines, ending the chat.
- Mannerism speakers: none new.

## To voice (new or changed since d75e6c2f80)

Format: speaker | file:line | text. "Existing clip" means the text already has audio and needs nothing.

| Speaker | Where | Text |
|---|---|---|
| HaX | briefing:76 | Sorry about the leave. This is why. (shares an existing else clip; check) |
| Anchor | briefing:312 | Orders like that don't get read by accident, Director. Someone wanted us to see it. |
| Netherton | briefing:314 | Then we go in knowing that. Noted. |
| HaX | briefing:324 | That saves an hour on every keypad tonight. |
| Lantern | briefing:325 | That's the idea. Bring it back. |
| Netherton | closing_debrief:291 | I sent them. |
| HaX | closing_debrief:345-346 | And think how we did it. Onto their catalogue ... (text unchanged, now behind a choice; existing clip) |
| HaX | closing_debrief:347 | Onto the Architect's own server ... Twice over. (unchanged; existing clip) |
| Tran | jesse_tran:32 | I already made a call, by the way. Somebody from Statewide is on his way, and he bills by the job. |
| Tran | jesse_tran:84 | Then we do this the hard way. |
| Narrator (in chat, not voiced unless owner says) | jesse_tran:67 | He shoves the chair back and comes round the desk. |
| Narrator (in chat) | jesse_tran:85 | He stands and rolls his shoulders. |
| Old Coyote | old_coyote:46 | It never ran at night before last night. Fine, it's not my machine. Touch nothing on the way. |
| Old Coyote | old_coyote:101 | I'm paid to walk my round. Nobody pays me to look in the cage. |
| Gary | phone_gary:32 | Archive codes. Ours at St. Catherine's were worse. The chart by the keypad's what you want. |
| Gary | phone_gary:35 | Read it like a shelf mark, not a number. Vigenère. Every letter's shifted by the next letter of the bay's word. |
| Nightshade | phone_nightshade:38 | Sorensen's card is on custom keys. The factory ones won't read it. Don't guess. |
| Nightshade | phone_nightshade:45 | Goodnight, 0x00. |
| Recruiter | phone_recruiter:84, 92 | Forty-seven candidates, and not one points at you. Does your handler know? I have one more name for you. Keep this one too. (one clip) |
| Torres | phone_torres:40 | The old placements are filed under the firm that placed them. Find the firm's box, then read its placing sheet. |
| Sorensen | sorensen_cage:76 | The plan cabinet's. The Architect's own papers. I asked about them in the margin, and nobody answered. So only mine burn. |
| HaX | sorensen_door:58 | One bin is Derek Lawson's file, written up by whoever ran him. It's the only place anyone wrote down why he did what he did. |
| HaX | sorensen_door:62 and hatch:130 | The other's the Social Fabric letters. Last one's about Teresa Villanueva, a union rep in Butte. They're about to ruin her. One of them's ash in a minute. |
| Sorensen | sorensen_door:68, 78, 89, 101, 115 | Put that down. (one shared clip) |
| Sorensen | sorensen_door:70 | Then take it. He'd want to be read. |
| Sorensen | sorensen_door:80 | Then take them. You'd rather save someone who's still walking around. |
| Sorensen | sorensen_door:91 | Then take it. His own words. He always did write a careful note. |
| Sorensen | sorensen_door:103 | Then take that one. The other's going in. |
| Sorensen | sorensen_door:117 | Then take it. You should have chosen at the hatch. |
| Narrator (in chat) | sorensen_door:69, 79, 90, 116 | You keep hold of it. / You keep hold of them. |
| Narrator (in chat) | sorensen_door:102, 100, 114 | You don't. / Derek Lawson's file is on top of the nearer bin. You pull it through as you pass. / One bin by the feed is already empty. ... |
| HaX | sorensen_hatch:126 | Bin by the hatch is Derek Lawson's file, written up by whoever ran him. It's the only place anyone wrote down why he did what he did. |
| Sorensen | sorensen_hatch:191 | Long enough. Nobody ever asks me what I kept. |
| Sorensen | sorensen_hatch:195 | A stamp, and every box that went in the feed, by number, in my head. |

Line numbers are approximate for the current HEAD.
