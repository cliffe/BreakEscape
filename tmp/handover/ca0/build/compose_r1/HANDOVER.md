# compose_r1 handover (branch fix/ca-compose-r1)

Commit c1032802bc: X3 engine fix + test + ca06 data + schema, single-subject fixed text, phone-width CSS (media block only).
Second commit (see git log): CSS for `.mail-client--phone` (the phone frame is narrow at ANY viewport, so max-width media alone never hit ca06 at 1920).

## X3 cause
Urgency is the max of the pretext and ask urgency, but the factor's authored redFlag quoted only the ask ("today, or you'll be clamped"). A high pretext with a calm ask showed text from the unselected ask. Fix: templates may carry `urgencyFlag` (schema + phish-rules.js urgencyFlagOf); the highest-urgency chosen template speaks. ca06 data: urgencyFlag on pretext_qr_permit and ask_scan; factor redFlag made generic. Only ca06 needed data changes (survey of all ca*/test_ca* scenarios, every combination).
Test: test/js/ca-compose-flags-quote-chosen-text.test.mjs (18 pass).

## Done
- validator --strict-social ca06: 0 errors, graph unchanged.
- Live (desktop 1920x1080, game 15900): pretext "Quick one before Friday" + calm ask shows only the Friday flag, no clamp (desk_02). Shots in this folder.

## NOT done
- Live proof after the `.mail-client--phone` CSS: re-run drive script (scratchpad r8work/drive_ca06.sh GAME VW VH PREFIX; stop the previous session first, the tag is the game id) at 1920x1080 and 360x740, check the flag meter sits after Ask, Send sticky, calm pretext gives 0 flags; plus ca01 or ca04 at 360x740 and ca01 at 1920 unchanged (wide layout rules untouched).
- Merge main; then validator on ca06, bin/test-js, full Rails with flock, check_mapping_index_drift, test_proof5.py; ops-unchanged/parity re-record if they complain for ca06.
- 04-4 partial: Subject single option is now text (tests updated). Sender name/address slot pickers with one option NOT changed (auto-choosing changes evidence-pick semantics). "Sent view keeps unsent pretext options" not located/fixed.
- Server stopped, sessions closed. New game needed (new-game.sh ca06_texts_and_qr, BE_SPRITE=female_office_worker_v2, port 3465).
