# m06 phone hub: stale choices when a global changes while the phone is open

Live proof for the fix in `phone-chat-minigame.js` (`refreshChoicesForGlobals`, `_watchChoiceGlobals`, and the
`onNewThreadMessage` hook). Game 127 symptom: HaX's hub showed 2 choices ("Remind me where we are.", "I'm good
for now.") although `ready_to_extract` was already true; "I'm done here. Bring me in." (ink line 170) showed only
after another choice was picked.

Cause: an open thread keeps the choices it drew. The m06 ready mapping (scenario.json.erb ~1778-1806,
`setGlobal ready_to_extract`) goes through `writeGlobal({openChat:true})`, which writes the new value into the open story
BEFORE it emits `global_variable_changed`, so the story alone never looks stale (the first fix, feef849ad8, compared the
story with gameState and so did nothing live). The fix judges staleness against the globals the drawn choices were evaluated
under (`PhoneChatConversation.recordChoiceGlobals`), then re-reads the resting knot in place (`reevaluateChoicesLive`). A reopen was already handled
(`reopenWithCurrentGlobals`), so a scripted reopen with the flag preset (route r50) cannot show it.

## Seed a game one step short

From the worktree, with a keyless server for it (see the playtest-scenario skill):

```
tools/playtest/new-game.sh m06_follow_the_money --imports=none \
  --set briefing_played=true --set assets_decided=true --set irina_fate_decided=true \
  --set flag1_submitted=true --set flag2_submitted=true --set flag3_submitted=true \
  --set guard_resolved=true
```

`guard_resolved=true` is required: without it HaX's `start` knot goes to `first_call_choices` (ink :117-148), which
never offers the exit, so the proof shows "Holding fine..." / "What should I focus on first?" / "I'll message if I
need you." and fails whatever the code does (live1, game 24558). Before step 3, confirm the choices include
"Remind me where we are." or "I'm good for now." (the hub), not "Holding fine...".

Leave `flag4_submitted` and `ready_to_extract` unset: do not pass `--set flag4_submitted=false` (live2 did, needlessly), the default is already false. Add `--start-room` only if
the briefing is in the way; HaX's phone is carried from the start room. Start the session with `session-start.sh`
and clear any briefing/forced conversation so the inventory tray is free.

## Steps (bridge `eval`, via `cmd.sh`)

1. Open the phone: `{"cmd":"openInventoryItem","item":"phone"}`, then open HaX's thread (`{"cmd":"mg","action":"clickText","args":["Agent HaX"]}`; the `text` key finds nothing, only `args` works; the row is "Agent HaX").
2. Read the hub choices BEFORE the trigger:
   `{"cmd":"eval","fn":"() => Array.from(document.querySelectorAll('.choice-button')).map(b => b.innerText.trim())"}`
   Expect no "I'm done here. Bring me in." (`ready_to_extract` is false).
3. Trigger the last step with the phone still open. This sets the flag and fires an event the ready mapping listens
   on, so the real mapping sets `ready_to_extract` and queues HaX's text (13.5 s delay):
   ```
   {"cmd":"eval","fn":"() => { const g = window.gameState.globalVariables; g.flag4_submitted = true; window.eventDispatcher.emit('global_variable_changed:flag4_submitted', {name:'flag4_submitted', value:true}); window.eventDispatcher.emit('minigame_completed', {}); return g.ready_to_extract; }"}
   ```
   Expect `true` (the mapping ran). If it returns `false`, one of the five other flags is missing from the seed.
4. Wait about 1 s, read the choices again (same eval as step 2) WITHOUT clicking anything.
   PASS: "I'm done here. Bring me in." is in the list (it is the first choice).
   FAIL (old code): still only the two choices.
5. Wait about 15 s for "That's both calls made, and the backend's done..." to arrive, read the choices again.
   PASS: the exit is still there and the thread shows the new text once.
6. Check nothing replayed: the thread must not repeat HaX's earlier lines, and `drainLog` shows no error.

## Second case: text arrives first

Repeat from the seed but, in step 3, only emit `minigame_completed` after setting `flag4_submitted` in the
globals, and wait for the 13.5 s text before reading. The `onNewThreadMessage` hook should leave the exit visible.

## Do not break

- Click a different hub choice after the exit appears: the reply plays once, no duplicate lines.
- With no global changed, the choices do not flicker (the refresh does nothing unless a read global differs).
- A phone call screen or an ending question open at the time is left alone.

Unit test: `test/js/phone-chat-live-global-refresh.test.mjs` (real m06 HaX ink, red on the old minigame via `MINIGAME_SRC`).
