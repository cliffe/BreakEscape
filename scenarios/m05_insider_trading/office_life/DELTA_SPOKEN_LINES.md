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

# Briefing trim

The opening briefing (ink/m05_insider_trading_opening.ink, speaker id opening_briefing) had 8 forced choice screens before "I'm ready. Send me in." (DELTA_LIVE_W row 1). It now has 2: Netherton's stance, then HaX's hub. The stakes and the next step are said before the hub on every route; every other topic is opt-in, and every opt-in screen offers "I'm ready. Send me in." Lines below need TTS; the removed ones are orphan clips to prune.

## New or changed spoken lines

| Speaker | File:line | Shown when | Text |
|---|---|---|---|
| Agent HaX | ink/m05_insider_trading_opening.ink:100 | every route, before the hub (new) | They're the keys to the 999 dispatch network. If the last of them gets out, thirty to forty-five people die in the first wave. |
| Agent HaX | ink/m05_insider_trading_opening.ink:102 | every route, before the hub (new) | Owen Gallagher in IT holds the spare cards, so he's your first lead. Find the insider, and bring me a name with proof. |
| Agent HaX | ink/m05_insider_trading_opening.ink:172 | opt-in, buyers_and_stakes (was "Early modelling: thirty to forty-five excess civilian deaths in the first rollout wave.") | That's how early modelling gets to thirty to forty-five deaths in the first rollout wave. |
| Agent HaX | ink/m05_insider_trading_opening.ink:312 | opt-in, npc_briefing (was "Owen Gallagher, IT. He holds the spare cards and the server-room password, and he logs who gets them.") | Owen in IT also holds the server-room password, and he logs who gets it. |
| Agent HaX | ink/m05_insider_trading_opening.ink:328 | opt-in, resources_briefing (was "... borrowing access on site. Owen in IT is your best bet.") | We can't get you a staff badge, so you'll be borrowing access on site. |

Moved, text unchanged (clips stay valid): "I'm on the phone throughout. Call with what you find." and "Anything you pull off their research server goes in the drop-site terminal in the server room." moved from final_instructions to deployment (:414, :416), so the fast lane hears them.

Choice labels (not voiced): new hub "[What's the damage so far?]", "[Walk me through the objectives.]", "[What's my cover?]", "[I'm ready. Send me in.]"; "[I'm ready. Send me in.]" added to every opt-in knot; npc_briefing "[I'm ready.]" is now "[Anything else?]" (it leads to "Last thing. How are you going to play it?"). Removed: "[How much time do we have?]", "[I'm ready. Give me the objectives.]", "[What do they want it for?]", "[Understood. What do you need from me?]".

## Removed spoken lines (orphan clips to prune)

| Speaker | Was at | Text |
|---|---|---|
| Agent HaX | opening start, after "I'm ready. Give me the objectives." | Straight to it. |
| Agent HaX | timeline_urgency (knot removed; the four hours is in deployment, "keep it" in buyers_and_stakes) | The final upload goes within four hours. |
| Agent HaX | timeline_urgency | Once ENTROPY has the full package, they keep it and use it. Nobody's selling this on. |
| Agent HaX | buyers_and_stakes | Early modelling: thirty to forty-five excess civilian deaths in the first rollout wave. |
| Agent HaX | final_instructions (the toll is now said once, before the hub) | It's the keys to the 999 dispatch network. |
| Agent HaX | final_instructions | Thirty to forty-five lives ride on that upload. Keep the number with you. |
| Agent HaX | npc_briefing | Owen Gallagher, IT. He holds the spare cards and the server-room password, and he logs who gets them. |
| Agent HaX | resources_briefing | We can't get you a staff badge, so you'll be borrowing access on site. Owen in IT is your best bet. |

## Patricia reason-menu lines, dialogue review rewrite

The six W-fix lines above (b59039b745) were choppy (four short sentences each). Rewritten; the b59039b745 versions are orphans if they were voiced.

| Speaker | File:line | Text |
|---|---|---|
| Patricia Morgan | ink/m05_npc_patricia_morgan.ink:563 | That's why he might, but it isn't proof. A badge number isn't a name, so tie that badge to him or bring me the upload schedule. |
| Patricia Morgan | ink/m05_npc_patricia_morgan.ink:565 | That's why he might, but it isn't proof he did. Show me it leaving the building, through the data centre's upload terminal. |
| Patricia Morgan | ink/m05_npc_patricia_morgan.ink:569 | That's how, but I need why. I'd look in his office and his file. |
| Patricia (phone) | ink/m05_phone_patricia.ink:337 | That's why he might, but it isn't proof. A badge number isn't a name, so tie that badge to him or bring me the upload schedule. |
| Patricia (phone) | ink/m05_phone_patricia.ink:339 | That's why he might, but it isn't proof he did. Show me it leaving the building, through the data centre's upload terminal. |
| Patricia (phone) | ink/m05_phone_patricia.ink:343 | That's how, but I need why. I'd look in his office and his file. |
