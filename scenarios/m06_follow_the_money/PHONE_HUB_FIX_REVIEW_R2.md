# Phone hub fix review R2 (delta 3be11cf69b..HEAD)

Findings are appended per check below.

## Check log

### C1. Snapshot timing and Escape cache (read so far)
- recordChoiceGlobals runs in continue() before tags (conversation.js:488-490), after restoreState it is nulled (706) and every open path then re-records (reopenWithCurrentGlobals 859, goToEntryKnot+continue, settleOnSeenLines 1723). B1 path is addressed: prior values come from the snapshot, not the story. Event dispatcher passes (data, eventName) to wildcard listeners (npc-events.js:55-58), so the name fallback works.
- Escape: _escapeActionFor caches per KeyboardEvent in a WeakMap; both listener orders give the same action (phone-chat-minigame.js:405-420). Forced call: no base handler is registered (base-minigame.js:329) and handleKeyPress gets 'none'. Ringer call: base handler is removed by _dropBaseEscOnRingerCall.
