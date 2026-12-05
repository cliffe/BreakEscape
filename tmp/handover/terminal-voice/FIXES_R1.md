# Fixes for CODE_REVIEW_R1 (feat/terminal-theme-voice)

| Finding | What was done | Commit |
|---|---|---|
| Major 1: opening and reply cut each other | Chose "cancel cleanly" for a choice, "wait" for everything else. `PhoneChatUI.addMessages` keeps the opening as a tracked run (`openingDone()`). `handleChoice` calls `fastForwardOpening()` (rest of the opening appears at once, no clip, line now typing finished), skips the opening clip, awaits the run, then takes the choice. `_showStoryLine` awaits `openingDone()` before typing, so no two typewriters or voices overlap. No line is dropped. | 7a2bd3ab63 |
| Major 2: opening beside an explicit knot | The widened first-open rule is now `&& !explicitStartKnot` (in new `_drawOpenedHistory`). Test: explicit non-preloaded knot draws the rows at once, nothing voiced. | 7a2bd3ab63 |
| Major 3: m02 Ghost stage directions | Six inline `*...*` spans moved to `#delivery:` tags (m02_phone_ghost.ink, json recompiled). lab_tesseract_trials `phone_ghost.ink` and m07 `m07_architect_comms.ink` have none. All 649 ink routes pass (tools/run-ink-routes.sh). Note: those six lines' cached TTS audio (if any) is stale; re-voice needs a yes. | d78172597a |
| Major 4: real-path test | Open logic extracted to `_drawOpenedHistory`; tests now drive it with the real ui.addMessages and real PhoneChatHistory.markAllRead: snapshot order, wider rule, explicit knot, choice mid-opening (real handleChoice up to makeChoice), reply waits (real _showStoryLine), close mid-opening then reopen, reopen. Existing lifted-openConversation tests adjusted. The m02 live pickup path is left to the live-check agent. | 7a2bd3ab63 |
| Minor 5: reduced motion | `threadSpeaks`/`_terminalSpeaks` no longer check reduced motion; only typeout pacing changes. Tests updated. | 9e4c103abf |
| Minor 6: voiced terminal calls | `together` path requires `!isVoicedCall(params)`: clip after typeout as before. Test added. Live check of m07 T-30/seattle calls still advised. | 9e4c103abf |
| Minor 9: close mid-opening | `markAllRead(except)`; opening rows are marked read as each types; the loop stops when the conversation is stale. Test: untyped row stays unread and speaks on reopen. | 7a2bd3ab63 |
| Minor 12: /tts timeout | `ApiClient.getTTS` aborts after `TTS_TIMEOUT_MS` (25 s) and returns null. New test file tts-client-timeout.test.mjs; tts-baked-voice-fx lift updated. | 8627e9c7a3 |

## Open (not changed)
- Minor 7 (client uses params.theme, server uses the contact's phoneTheme).
- Minor 8 (skip-all does not skip remaining clips).
- Minor 10 (host path of own_story_line does not filter `>` lines).
- Minor 11 (brittle source-shape tests).
- Live m02 proof (pickup path, double open within 500 ms, choice mid-opening) is for the separate live agent.
