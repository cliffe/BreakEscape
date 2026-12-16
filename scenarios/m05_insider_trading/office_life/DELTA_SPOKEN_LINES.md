# m05 W walkthrough fixes: spoken lines changed

All four are Patricia Morgan lines in the "name your suspect" reason menu. The old text of the first two was one line, "That's why he might. It isn't proof that he did. Show me it leaving the building." The old text of the third was "That's how. I need why. People don't do this for nothing." Changed lines need a TTS re-voice (owner rule: any voicing is OK from 22 Nov; the owner decides only the uncertain ones).

| Speaker | File:line | Shown when | Text |
|---|---|---|---|
| Patricia Morgan | ink/m05_npc_patricia_morgan.ink:563 | motive in hand, manifest read (or flag 3 in), front-door pattern not yet reasoned | That's why he might. It isn't proof. A badge number isn't a name. Bring me the upload schedule, or tie that badge to him. |
| Patricia Morgan | ink/m05_npc_patricia_morgan.ink:565 | motive in hand, any other case | That's why he might. It isn't proof he did. Show me it leaving the building. It goes out from the data centre's upload terminal. |
| Patricia Morgan | ink/m05_npc_patricia_morgan.ink:569 | exfil proof in hand, no motive | That's how. I need why. People don't do this for nothing. His office and his file are where I'd look. |
| Patricia (phone) | ink/m05_phone_patricia.ink:337 | as :563 | That's why he might. It isn't proof. A badge number isn't a name. Bring me the upload schedule, or tie that badge to him. |
| Patricia (phone) | ink/m05_phone_patricia.ink:339 | as :565 | That's why he might. It isn't proof he did. Show me it leaving the building. It goes out from the data centre's upload terminal. |
| Patricia (phone) | ink/m05_phone_patricia.ink:343 | as :569 | That's how. I need why. People don't do this for nothing. His office and his file are where I'd look. |

Not spoken, also changed: task title obtain_server_badge is now "Get a badge the server-hallway reader accepts" (was "Get through the server-hallway reader").
