# Terminal voice + widescreen: handover

## Done (committed on feat/terminal-theme-voice)
- phone-call-voice.js: isTerminalThread, threadSpeaks(params, contact, reducedMotion), isTerminalSystemLine;
  phoneLineVoice(..., {terminal}) skips `>` lines; PhoneCallVoice.speak has onStart(durationMs).
- phone-chat-minigame.js: _showStoryLine starts the clip WITH the typeout for terminal threads
  (`together`), awaits both; _terminalSpeaks() (terminal + contact.voice + not reduced motion) lets a
  non-`voiced` terminal contact speak every line; _speakCallLine({together}) skips the pending shuffle
  (done by the caller after history.add). Click/Space skip + close-stop reuse existing _callVoice paths.
- phone-chat-ui.js: paceTypeout(clipMs) re-anchors the typewriter (10-120 ms/char) via _typewriterRepace.
- css/phone-chat-minigame.css: `.phone-messages-container.phone-terminal-theme` 880x550 max, shrinks to viewport.
- app/services/break_escape/tts_line_extractor.rb: terminal_voiced?(npc) (phone + phoneTheme terminal + voice Hash)
  counts as a voiced call, call_knots = all knots, `>` lines skipped (terminal_system_line?). `ruby -c` OK; NO Ruby test yet.
- Existing tests adjusted for new stubs/wiring: finale-voiced-calls, phone-call-delivery, phone-chat-skip-hint,
  phone-terminal-skip (threadSpeaks stub). 79 phone/tts JS files pass (bin/test-js).

## Open
1. New unit tests (node): threadSpeaks gating, phoneLineVoice terminal `>` skip, speak onStart, paceTypeout, skip stops audio
   (use harness style of test/js/phone-terminal-skip.test.mjs), CSS width rule (phone-chat-css-rules.test.mjs style, theme-only).
2. Ruby test in test/unit/break_escape/ (model: tts_line_extractor_calls_test.rb): terminal contact lists all knots, no `>` lines;
   same npc without phoneTheme lists nothing. Run `bin/rubocop` on touched Ruby; run Rails test for tts extractor files only
   (BUNDLE_PATH=/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/vendor/bundle; no db: tasks).
3. Test scenario `scenarios/test-terminal-voice/` (copy test-phone-terminal shape: scenario.json.erb, mission.json, ink + compiled json,
   dungeon graph via validator): terminal NPC with voice (Iapetus-like, "fx": "voice-distortion"), a `> ` line, a spoken line, a choice.
4. Live headless proof on keyless server (tools/playtest/start-keyless-server.sh 3136): screenshot of wide terminal into tmp/,
   network log of POST /tts per spoken line (none for `>`), 503 path with no console errors; close browser, kill server by PID.
   Check 9:16 / small viewport fit.
5. Full `bin/test-js`; commit with explicit paths.

## Findings for the report
- Terminal contacts in scenarios (phoneTheme terminal): m02 ghost + press_terminal_system (no voice config -> silent), m07 the_architect
  (voice, already voiced calls; now speaks hub lines too), test-tesseract-probes, test-phone-terminal, lab_tesseract_trials?,
  test_phone_calls caller_terminal, chat_minigame_demo. Check each for a `voice` config before listing who speaks (only Ghost and Architect confirmed to have one so far).
- Ghost's ink has inline `*unhurried*`: no engine code strips it; voiced lines are sent verbatim (server canonical match), so it would be spoken literally.
  Convention is `#delivery:` tags. Left untouched per brief (rewrite coming).
- Preloaded first-open terminal lines are not voiced for non-`voiced` contacts (not wired).
- Device-level phoneTheme (phone object) can override the contact's; server rule uses the contact's phoneTheme.
- Ghost's m02 phone-chat open mapping is not `voiced`; video-call mappings are voiced:true (person-chat path, already spoke).
