# test_ca_slip_scene (A1: slip-gated post-defend beat)

Start room: `ep_room` (kiosk, Host, Clerk). A defend-only episode (`brief`, `defend`, `debrief`) whose post-defend beat has `slipGlobal: kit_key_caught`. The key message is `ep_bank` (the changed bank details phish); `kit_key_caught` is true only if it was reported (or verified or deleted).
`scenarios/test_ca_slip_scene_only/` is the same scenario with `slipOnly: true`.

The scene: Go on the slip card makes the Host bark line 1 (`episode_step_away`, sets `kit_slip_out`). A 4 s timer sets `kit_slip_line2`, the Clerk barks line 2 and sets `kit_slip_done`. A 45 s timer is the backstop for `kit_slip_done`. The kiosk brings the player back about 4 s after the done global.

Routes:

1. Slip: open the kiosk, finish the brief, in the defend round Trust the bank-details message. After the result saves, the saving card shows ("Saving your result...", no buttons) and is replaced by the slip card: "Go and see what happened" only, no Skip. Click it, hear the two lines, get brought back to the debrief.
2. No slip: report the bank-details message. The card is the normal optional one: "Go and see" and "Straight to the debrief" (in `test_ca_slip_scene_only`: no card, straight to the debrief).
3. Slip, then reload on the slip card: the slip card shows again. Reload during saving: saving shows again.
4. Slip, Go, then reopen the kiosk from the room: the hold card ("I'm done out there"). Press it: debrief opens, `kit_slip_done` true.
5. slipOnly clean: no card, straight to the debrief.
6. slipOnly slip: the slip card, Go only.

Status: validated (0 errors); unit tests in `test/js/episode-slip-beat.test.mjs`; live proof under `tmp/handover/ca0/a1/`.
