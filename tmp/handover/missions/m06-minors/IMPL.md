# m06 minors slice IMPL (fix/m06-minors-1220)
Line numbers on this branch after the edits. erb = scenario.json.erb, phone = ink/m06_phone_agent_0x99.ink.
- m1: erb ~1279 wordlist pickup mapping keeps its flag, timed text "Her list is the words..." removed. Test: m06-minors-1220 (m1).
- m2: phone fund_hint ~737, data-centre variant "The log needs Priya's deposits to match against..." Route m2_fund_hint_in_data_centre.
- m3: phone ~423 key clause cut, one line "Tonight he's standing at Satoshi's door..."; request_lockpick_guide (~990) checkpoint-door line only while not guard_resolved. The option was already offered only after room_entered:security_checkpoint (erb ~1570), so the stale part was the reply. Routes m3_lockpick_guide_checkpoint_line, hax_minder_door, r12.
- m6: erb safe observation "Four-digit executive safe."; plaque observation "A brass desk plaque about the supply of bitcoin." Test m06-minors-1220.
- m10: erb ~1431 and ~1438 trimmed to "Call me about the fund." plus badge sentence. Test.
- m11: phone handler_recommendation: "Watch it. The payout is pre-signed, so we map every cell it reaches, and he can't pull it back." Route m11_watch_recommendation_plain.
- m13: erb ~1845 reworded "Backend's done. Call me when you're ready to leave." (skipIfGlobal not used: extract_offered is an ink-local, not a synced global.) Test.
- mU3: analyst hub option reworded "I've been in Satoshi's office. You should know what you've been drawing." Route mU3_analyst_satoshi_office_option, r34 updated.
- mU6: guard on_lockpick_seen "ringing whoever..." line cut. Route mU6_guard_no_dangling_call, r2 updated.
- t2: phone on_satoshi_ko second "Not Ghost Protocol." cut (kept in the fund call). Test.
Skipped trivials: t4/t5 (the two "twenty minutes out" lines sit in exclusive branches, not a repeat), t6, t8, t14 (no clear one-line fix; t8/t14 need a live look).
Gates: routes 89/0 failed; validator 0 ERROR; mapping drift 0; node m06-*.test.mjs 54 pass; dialoguelint only the existing crowded-hub note.
