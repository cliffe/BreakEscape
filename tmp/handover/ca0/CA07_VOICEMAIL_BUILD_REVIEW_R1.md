# ca07 voicemail play control: build review R1

28 Nov 2026. Read-only review of f2fd9db66, 53d624e5c, 543077819, 2fd483a56, 303419184 on video/ca-trailers-15-01 (worktree b-ca-trailers-next). No browser run: the live proof (games 14265 and 14216, 40 PASS each) is taken as given.

What I ran: `node --test test/js/social-triage-kinds.test.mjs` (28/0), the voicemail validator test (pass), `validate_scenario.rb` on both ca07 erbs (0 errors, no voice-object warnings), `gen_e6_e7_shells.py` into a scratch folder (the generated `ca07_voice_ceo_defend` is byte-identical in JSON to the committed erb), and a Ruby cross-check of the fragment, both erbs, the transcripts, the objects' `voice` strings and the six clip sidecars (all agree; see section 3).

Assumption: the plan at planning_notes/phishing_and_social_engineering/awareness/caepfix/ca07_PLAN.md does not exist in this worktree or the main checkout, so I reviewed against the commit messages, code comments and the build handovers in tmp/handover/ca0/.
Assumption: the narrow or phone mail layout (where "Back to list" shows) can be reached at the training kiosk on a small screen or a narrow window; I did not measure the breakpoint in a browser.
Assumption: ambient office audio (room tone, kit NPC barks) keeps running while the kiosk minigame is open; I did not confirm this live.
Assumption: running the validator rewrote the four ca07 dungeon_graph.html/.md files, which were already modified and uncommitted before I started; I left them as they are and did not commit them.

Result: 0 B, 2 M, 11 m.

## Findings

### M1. "Back to list" leaves the voicemail playing with no way to stop it
- Where: public/break_escape/js/minigames/mail-client/mail-reader.js:154-159 (`back()`), :258-262 (`_renderPane` returns before `paneRenderer` when nothing is selected); inbox-triage-minigame.js:280-285.
- Scenario: on the narrow or phone layout (mail-client-minigame.css:508-519, :649 show `.mail-back`), the player presses Play on the cloned voicemail, then "Back to list". `back()` sets `selectedId = null` and renders. `_renderPane` clears the pane and returns before `paneRenderer` runs, so `clearKindTimers()` never fires. The audio plays on over the list, and its Stop button has gone with the card. The same gap applies to `setMessages()` dropping the selection (`_restart`, mail-reader.js:130).
- Fix: give the reader a hook that runs at the top of every `_renderPane` (for example `opts.beforePane?.()`) and pass `clearKindTimers` from the triage minigame. That covers back(), a cleared selection, emails and every re-render, and the email special case in paneRenderer can go. Add a unit test: play, `reader.back()`, assert `opts.cancelled()` is true and the stop count went up.

### M2. A double-click plays nothing and gives no message
- Where: triage-kinds.js:578-579.
- Scenario: the first click sets state to `loading` synchronously; the second click of a double-click sees `state !== 'idle'` and cancels. The play is dropped and the status line is cleared to empty. Many non-technical staff double-click buttons by habit, so for exactly the audience this episode targets the first try at the main audio beat often does nothing.
- Fix: ignore the second press of a double-click (`if (e.detail > 1) return;` in the handler), or ignore a cancel within about 400 ms of the press. Add a test that two quick clicks leave the card loading or playing.

### m1. Leaving the Sort step does not stop audio
- Where: inbox-triage-minigame.js:421-434 (`_showStep`), :1024 and :353 (`feedbackMode: 'end'` goes to review without a pane render), :1610-1630 (`See result`).
- Scenario: in a set whose last item is a voicemail (or any set with `feedbackMode: 'end'`), Play on the last card's review, then "See result": the result screen shows while the voicemail keeps talking until Finish. ca07 is not affected today (its last card is an email and it uses `immediate`), but the control is engine-wide.
- Fix: call `stopVoicemailAudio()` in `_showStep` when the step is not `sort`.

### m2. A re-render of the same card cuts playback
- Where: inbox-triage-minigame.js:684-687 (`_rerender` for the glossary and explain toggles), :1027 (verdict lock); triage-kinds.js:1122.
- Scenario: the player listens to the clone and opens the glossary or an "explain" toggle on the review card. The pane re-renders, `renderKindSurface` stops the audio and the card resets to Play. The verdict confirm does the same. That is acceptable for a verdict, but the toggles are not leaving the card.
- Fix (optional): if the re-rendered card has the active card's voiceId, re-bind the new control to the running play rather than stopping it. At the least, cover it in a test so the behaviour is a decision rather than an accident.

### m3. A media error or outside pause mid-clip leaves the card on "Stop"
- Where: tts-manager.js:50-52 (the `error` listener only clears `playing`), triage-kinds.js:592-596.
- Scenario: the clip fails to decode part-way through, or a headset button or the OS pauses the element. No `ended` fires, so the card stays `playing`, the bars animate and the button reads "Stop". Pressing Stop recovers.
- Fix: listen for `error` and `pause` on `vmPlayer.audio` while this card owns the play, and go idle (with the no-audio note on error).

### m4. Concurrent first use can build two TTSManagers
- Where: triage-kinds.js:530-539.
- Scenario: the first press starts the dynamic import, the player cancels and presses again before it resolves, and both calls construct a manager. The second overwrites `vmPlayer`, the first is orphaned. It is harmless today because the stale handler exits on its token, but every orphan holds an Audio element.
- Fix: memoise the promise (`vmPlayerPromise ||= ...`) and clear it on failure.

### m5. The accessible name and state disagree with the visible label
- Where: triage-kinds.js:568-573.
- Scenario: in the loading state the visible text is "Loading, press to cancel" but the accessible name is "Stop voicemail from ..." (fails WCAG 2.5.3, label in name). While playing, a screen reader hears "Stop voicemail from Ravinder Sandhu, toggle button, pressed": the label changes and `aria-pressed` flips, so the state is given twice and the two signals disagree. `aria-busy` on a button is not announced by most readers. When the clip ends, the status is set to empty, so nothing says it finished.
- Fix: keep the label-changing button and drop `aria-pressed` and `aria-busy`. Make each accessible name start with the visible text ("Loading, press to cancel: voicemail from ..."). Set the status to "Finished." on end.

### m6. The validator does not check that a voice object stays hidden
- Where: scripts/validate_social/triage.rb:590-608.
- Scenario: a later episode copies the pattern but leaves out `revealOnGlobal`, or sets `interactable: true`, or something sets `vm_voice_never`. A "notes" sprite carrying the transcript then shows up in the room and can be read. Today all six objects are correct (takeable false, interactable false, `revealOnGlobal: vm_voice_never`, which nothing sets), and the proof shows the sprites invisible, so this is a guard for the future. The validator also does not check the 1000-character cap in the /tts route (games_controller.rb:749). The longest voice here is 414 characters; a longer voicemail would come back 400 and show the no-audio note.
- Fix: in `voicemail_voice_checks`, require `interactable: false`, `takeable: false` and a `revealOnGlobal` that nothing in the scenario sets, and error when `voice.length > 1000`. Add cases to the validator test.

### m7. JS and Ruby build the transcript string slightly differently
- Where: triage-kinds.js:518-521 drops lines with no string `text`; triage.rb:603 maps them to `''` and joins, which leaves a double space.
- Scenario: a transcript line without text (for example a stage-direction row) passes the client but fails the validator, or the reverse. ca07 is unaffected.
- Fix: make the Ruby side filter the same way (`select { |l| l.is_a?(Hash) && l['text'].is_a?(String) }`).

### m8. Office audio is not ducked for the voicemail
- Where: office-room-tone.js:62-63 and :101-103 duck only for person-chat and phone-chat.
- Scenario: the clone is styled as "very slightly less expressive". If office room tone or a kit NPC bark plays under it at the kiosk, the learner hears a bed over a quiet comparison. Unverified (see the assumption above).
- Fix: count an active voicemail (`vmActive`) as a heard line in the duck test, or open a conversation flag while one plays.

### m9. Waveform animation scales to half-pixel heights
- Where: public/break_escape/css/inbox-triage-minigame.css:437-440.
- Scenario: `steps(3)` on `scaleY(1 to 0.5)` gives values such as 0.833 and 0.667 on bars of varying pixel heights, so bar ends land on sub-pixels and blur. That falls short of the crisp pixel-art rule. Borders (2px, no radius), the button font (minigame-button) and the 44px target are fine.
- Fix: animate `height` in whole pixels with stepped keyframes, or use scale values that give integer heights for the bar sizes in use.

### m10. Housekeeping
- tts_cache/ca07_voice_ceo/*.json sidecars say `"scenario": "ca07_voice_ceo_defend"` (copied across). Check that the prune and audit tools key on the folder and not this field; otherwise fix the field.
- The committed dungeon graphs (HEAD) predate the voice objects, and the regenerated graphs list the three hidden objects as room items ("Voicemail audio (Ravinder Sandhu)" twice). Regenerate and commit them, and consider having the graph skip objects whose `revealOnGlobal` nothing sets.
- The plan path in the brief does not exist (see the assumption above). Commit the plan or correct the reference.

### m11. Test gaps in test/js/social-triage-kinds.test.mjs
Not covered today:
1. Cancel while loading: press, press again before `play` resolves, then resolve. Expect idle, no "Playing", and the late result ignored.
2. Cancel and replay before the first request resolves (token 1 vs 3), with a fake whose first `play` resolves last.
3. A double-click (M2).
4. Back to list and a cleared selection (M1), and the Sort-to-result step change (m1).
5. `ended` from a stale play after a newer one has started, which must not reset the new card. The fake's single `onEnded` slot hides this; a fake that keeps the callback that was registered for each play would test it.
6. A media error or pause mid-clip (m3).
7. A same-card re-render (verdict lock, glossary toggle), asserting the chosen behaviour (m2).
8. The status text on each state and the accessible name in loading and playing (m5).
9. The flip-view path. `renderKindSurface` is shared with episode-runner/flip-view.js:305, :322 and :365, so a voicemail with `voiceId` in a flip or aftermath item would get a Play button there. Nothing on the runner's close path stops it. ca07's flip has no voiceId today; add a test, or keep the control out of flip-view until it has a stop path.

The live proof does not wait for a clip to end naturally, so "idle on end" is proven only by the unit fake. One natural-end check on the shortest clip (0:17) would close that.

## Rules checklist
- textContent only: yes. `el()` uses textContent; the caller name goes through setAttribute; the existing test proves `<b>` is not parsed.
- No player_state growth: yes. Nothing is stored or synced; the test checks the answers carry no audio fields.
- Pixel-art UI: borders, radius and font pass; the animation is m9.
- Accessibility: native button, keyboard reachable, 44px, a polite status region and focus-visible outline all pass; m5 covers labels and state.
- Static import and harness copy lists: not needed. tts-manager.js is a dynamic `import()` that runs only on a press, and tests inject `createPlayer`.
- Hidden objects: never revealed (`vm_voice_never` has no setter) and not interactable or takeable. They match no slot in room_aw_brightwell.json (that map has no notes items), so they are placed at random and hidden. The validator agrees only in the sense that it raises nothing; it does not enforce hiddenness (m6).

## 3. Consistency
- Fragment `voiceObjects` equals the three objects in both erbs exactly.
- Generator: a defend-only run reproduces the committed ca07_voice_ceo_defend erb. The full ca07_voice_ceo erb is hand-authored, and its objects match too.
- Transcripts: each card's lines, trimmed and joined by one space, equal the object's `voice` (all six).
- Clips: each sidecar's text and style equal the object's `voice` and `ttsVoice.style` in both cache folders.
- Durations 0:17, 0:26 and 0:20 are on both erbs and the fragment.
- The erb messages differ from the fragment only in underscore authoring notes (`_worked`, `_clip`, `_note`), which the generator strips.

## 4. Fun and USP (CA rubric, tmp/handover/ac0/CA_FUN_USP_RUBRIC.md)

This is a feature review, not a playtest, so I score only the heuristics this control moves, on the defend twin and the full episode's defend stage. The rest are "not observed".

- F1 early hook: not observed.
- F2 challenge: 2. The control is plain ("Play voicemail", under the waveform, above the transcript) and needs no skill. M2 is the one trap for this audience, and nothing invites a press: the brief never says the voicemails can be heard.
- F3 agency: not observed (the control does not change outcomes, by design).
- F4 living world: 2 (design inference). Three distinct voices make Ravinder and Lindiwe people rather than text, and a South African supervisor next to a British CEO adds to cast variety.
- F5 pace: 2. The clips (17 to 26 s) fit, and playing is optional.
- F6 replay or tell: not observed.
- O1 attacker method shown: 1 in the defend set. The learner hears the result of a clone but sees no attacker step. The bigger chance is the attack episode's flip: `flipAudioClipId` is still unmade. Hearing "your" clone of Ravinder say the line you wrote would be the strongest USP moment in the episode. vm_voice_ravinder_cloned and flip-view's shared `renderKindSurface` make it cheap, once flip-view has a stop path (m11 item 9).
- O2 attacker reasoning: 2. The feedback ("It sounded like him, and a voice on its own doesn't prove who is speaking") lands harder once the learner has heard a voice they cannot tell apart from the real one.
- O3 transfer: 2. The ring-back cue is in the brief and the feedback; the audio makes "the ear is not a check" something the learner has felt.
- O4 tone: 3. Curious, no fear framing.
- A1 accuracy: 3 for what the control claims.
- A2 safe takeaway: 2, with one risk. The clone is styled "slightly less expressive, pitch a little narrower". If a listener can hear that, they may learn "flat voice means fake", the wrong habit the brief warns against ("Nobody will ask whether a voice sounded real"). Have the owner do an A/B listen of the train and cloned clips; if the difference is audible, restyle the clone toward the real voice.
- P1 practice: not changed by this build (Lindiwe's genuine hurried voicemail after the clone is still the counterweight).

Suggestions:
1. Add one sentence to the brief or the first card: "Press Play to hear each voicemail."
2. Get the owner's A/B ear check before the trailer re-plan of beat 8.
3. Voice the flip, after M1 and m11 item 9 are fixed.
