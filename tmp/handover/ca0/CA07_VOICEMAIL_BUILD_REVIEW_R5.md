# ca07 voicemail build review, round 5

Scope: triage-kinds.js voicemail control and player, inbox-triage-minigame.js and mail-reader.js
`beforePane`, flip-view.js destroy, the voicemail CSS, validate_social/triage.rb and pretext.rb
(`sets_global?`), ca07_voice_ceo and ca07_voice_ceo_defend. The two focused node test files pass
(55 of 55). The proof log ends FAILS 0. Settled items (400 ms pointer guard, office room tone,
flip-view aftermath hint timer) were not re-raised.

## Blockers
None.

## Majors
None.

## Minors

m1. scripts/validate_social/triage.rb:601. The check requires `ttsVoice` to be a Hash, but its
message promises `{name, style, language}`. A `ttsVoice: {}` or one with no `name` passes. The
route builds the clip from `voice_config['name']` (games_controller tts), so the card would show Play
and then fall to "No audio is available here" at run time, which the validator was meant to catch.
Fix: require non-empty strings for `name` and `style`, and `language` when present, in the same
error; add one test beside "without voice or ttsVoice is an error".

## Checked and clean
- Stop paths: second press, another voicemail, selecting another card, Back to list (null record via
  `beforePane`), `_showStep`, `cleanup`, flip-view `destroy`. Each ends in `stopVoicemailAudio`.
  A stop during fetch, metadata load or `audio.play()` never becomes audible: `cancelled` is read after
  metadata, and a later `play()` supersedes an earlier one (TTSManager `playSeq`).
- Listener and callback release: `unhook` and `onEnded(null)` run on stop and finish. A natural end
  (`pause` while `audio.ended`) is left to `onEnded`. No leaked listeners across replays.
- Re-render of the playing card (glossary, explain, verdict lock) rebinds `running.ui`; the old
  detached nodes are only painted, harmless.
- No synced or stored state: module-level `vmActive` and the one player only.
- All text via textContent; control is a square 2px-border button, 44px minimum, focus ring, reduced
  motion respected; accessible names start with the visible text.
- Server: object `voice` strings resolve through TtsLineResolver (match_form) and the client sends the
  JS-trimmed lines joined by one space, which `js_trim` mirrors. Both scenarios' `voice` strings equal
  their transcripts (validator passes them).
- `sets_global?` regex: spaced form accepted, longer names rejected, one-line anchored.

## Noted, not raised
- Warnings (not errors) for a voice object that is interactable, takeable or lacks `revealOnGlobal`;
  a deliberate severity choice.
- If a room NPC had the same id as a voice object, the route's lookup (NPCs before objects, per room)
  could shadow it; the validator does not check this. No such collision exists in ca07.
- A first Play on a clip not yet cached waits on generation before `audio.play()`; Safari may refuse
  autoplay after a long gap and the card then shows the no-audio line. Falls back safely.
