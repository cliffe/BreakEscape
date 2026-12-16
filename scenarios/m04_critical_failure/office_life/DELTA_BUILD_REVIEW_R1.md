# m04 office-life delta: build review R1 (opus55, 16 Dec)

Diff reviewed: `git diff b2f53c3f79..64e390aef7`. Counts: 0 B / 0 M / 5 m.

Checked clean: HaX mappings appended last (erb :1589-1598); onceOnly per handler (npc-manager.js:1738), no double count; npc_attacked first calm hit only (player-combat.js:61-73), credits guarded by !*_ko; koImmune read only by combat/damage code, walkOut/setVisible/Dee swap unaffected; the mug can't pull Vance from post (own needsHome, npc-needs.js:3858; hostile skipped :1143/:5144; offWhen aes_staff_off; unmet thirst = no_source); room tone types and `server` profile exist; pool gate object form read by engine and TTS extractor; no leaks; STORY_FACTS voices match.

- m1 erb:254 "never met, you went round him" shows alongside :256 "struck in his own office" if Vance is punched without talking. Fix: add `&& !globalVars.robert_vance_attacked` to :254; cover in test/js/m04-office-delta-credits.test.mjs.
- m2 Recipe C3.3 expects the Dee swap after the alarm, but the swap needs `crew_warned !== true` (erb:2846). Fix: C3.3 checks walk-out only; add C3.4 (no alarm, Relay hunting, dee_window_over, leave by a non-Hall-2/SCADA room: crew_hurt true, dee_tied visible; one punch on dee_tied: no damage, no second text; freeing her still sets dee_freed and she walks out). Fallback says "three 4.3 mappings": five.
- m3 erb:2008 mug position estimated before Run M. RESOLVED by Run M (DELTA_MEASURE.md): 5.66 px is the 8 px grid floor; limit relaxed to 6 px.
- m4 ink/m04_closing_debrief.ink:156-163, 467: a punched (not KO'd) Vance can still give the trust>=70 debrief while credits say "struck". Fix: add `and not robert_vance_attacked` to the :156 gate.
- m5 STORY_FACTS.md:90 lists "the nine night crew and their foreman" as unseen, but Gareth, Dee and Sam are now cast rows. Fix: "the other six night crew".

Not checked in code: kettle_boil with roomTone on (Run T3); punched Vance chasing (Run C2.2 observation).
