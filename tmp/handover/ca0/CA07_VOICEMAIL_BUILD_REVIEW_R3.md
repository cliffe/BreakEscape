# CA07 voicemail Play control: build review R3 (delta of 6d98d4ca6, bd0fb5be4, e0d7f3897)

Verdict: 0 B, 0 M, 2 m, 3 nits. All five R2 minors and both nits are resolved. Focused node tests pass (54/54). Live proof ca07_r2b FAILS 0; screenshots (wave, outside pause, Stopped.) match.

## R2 findings
- m1 whole-pixel wave: resolved. `step-end` with five keyframes holds each value; every value is an even whole pixel (h = round(1.5n)*2, offsets 4/8/4, floor 4px); container is 32px with align-items:center, so a centred top is whole. Proof sampled only even px values. Test reads the CSS text, so reverting to `steps(3,end)` or an odd offset fails it.
- m2 outside pause: resolved. `finish(note, true)` calls unhook() before `vmPlayer.stop()`, so the pause that stop() itself raises cannot re-enter. The error path is the same: TTSManager's own error handler sets playing=false, so stop() does not pause again. Outside pause now reads "Stopped." and clears the src. No re-trigger of pause or ended found.
- m3 time guard: resolved; behaviour is as intended (see m-1 for the one edge).
- m4 validator: resolved for the setter cases tested (see m-2 for gaps).
- m5 test gaps: resolved. Listener-leak counter, onEnded release, same-card re-render while loading, flip-view test now draws the aftermath voicemail itself.
- nit onEnded release: resolved (finish and me.stop both call onEnded(null); the player is the voicemail's own TTSManager instance, not the game's shared one, so nulling it cannot clear another speaker's callback).
- nit NBSP/BOM: resolved. I compared Ruby `js_trim`'s class with JS `trim()` over the whole BMP: identical set (0009-000D, 0020, 00A0, 1680, 2000-200A, 2028, 2029, 202F, 205F, 3000, FEFF). U+0085 correctly excluded.

## Findings

m-1. triage-kinds.js:588-592 (guard). The guard starts at press time (`startedAt`), not at play start, and applies in the loading state too. A mouse or touch Stop/cancel within 400 ms of Play is swallowed silently (detail 1). Humans rarely do this; scripted drivers (Playwright `.click()` reports detail 1, trailer take scripts) that press Play then Stop quickly will see nothing happen. Keyboard and synthetic `.click()` (detail 0) are unaffected. Fix: none needed for players; if a take script hits it, wait 450 ms or use `el.click()`. Optionally note it in the comment.

m-2. scripts/validate_social/pretext.rb:581 via triage.rb `global_value_used?`. The ink check is `include?("#set_global:#{name}")`. (a) Under-warns the spaced tag form `# set_global:name`, which the scenarios use (4 occurrences vs 537 unspaced); a gate set that way would not warn. (b) Only ink under social story roots is read, so an NPC story elsewhere that sets the gate is missed. (c) Over-matches prefixes (`#set_global:vm_never_2` matches `vm_never`), a harmless extra warning. The new ink test also contains the spaced line but the unspaced line makes it pass, so (a) is untested. Fix: match `/#\s*set_global:#{Regexp.escape(name)}(?:[:\s]|$)/` in the shared helper and add a spaced-only test case. (b) is a warning-only gap; leave it unless cheap.

Nits
- n1. `Stopped.` set twice in a row is not re-announced by some screen readers (same text, textContent unchanged). Only matters if the user presses Play, Stop, Play, Stop with no change in between; each Play passes through "Loading..."/"Playing.", so in practice it re-announces. No action.
- n2. TTSManager.stop() only pauses when `playing` is true. After an outside pause, `playing` is still true (pause does not clear it), so it pauses again harmlessly; an error clears it first. No bug, noting for the next reader.
- n3. The trim test does not cover U+0085 (NEL, which JS does not trim). Add `\u0085` mid-line case if the validator is touched again.

## Checks requested
- Time guard vs legitimate Stop: only the sub-400 ms pointer case (m-1). Keyboard toggles always. A re-rendered card keeps the same session `startedAt`, so a later Stop works.
- stop() inside pause handler: listeners removed first, so no re-entry. finish after me.stop returns early (`cancelled`).
- onEnded(null) racing a newer play: me.stop runs only via stopVoicemailAudio, which runs before the new session is created, and the new session sets its onEnded after awaiting the player. A cancelled session's finish returns before touching the player. No race found.
- Test strength: guard test fails if the guard is reverted (second detail-1 press would stop); leak/Stopped./onEnded tests fail if the unhook, stop() or onEnded(null) calls are removed; CSS test fails on a revert; the NBSP/BOM validator test fails with Ruby `strip`. The ink and initial-true validator tests fail if sets_global? or the `all_globals` check is removed.
- Rules: all status and label text via textContent/setAttribute; no stored or synced state (vmActive is module-local, nothing added to player_state); pixel UI unchanged (2px border, no radius, no tweening, reduced-motion disables the animation); "Stopped." is in a `role=status` `aria-live=polite` region and the button name changes with state.
