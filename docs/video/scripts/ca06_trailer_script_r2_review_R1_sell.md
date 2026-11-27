# ca06 trailer script r2: review R1, sell and truth

27 Nov 2026. Read against the first draft (rev R0, not committed), claims checked against `scenarios/ca06_texts_and_qr/` and the phone minigame. Result: 0 Blocker, 0 Major, 3 Minor.

Does it sell? Yes, and better than the shipped cut, which never said what a QR code does to you. The reveal shot is the lesson being done, and it answers Zainab. One caution on truth, which the draft already respects: the learner never makes a QR code or a notice. They write one message that points at one (`scenario.json.erb:535`). No line says "you make the code".

| Rule | Result | Evidence |
|---|---|---|
| S1 | pass | Unvoiced `choice` is 3.41 s |
| S2 | pass | Imperatives: "Pretend to be Facilities.", "Ask her to scan the parking code.", "...send it to Kaylee." |
| S3 | pass | v22 is in the third person ("Scammers stick..."); the learner's own attack is the message |
| S4, S5 | pass | Chips 16, 18 and 17 characters at `:185-210`, `:330-349`, `:208`/`:411` |
| S6 | pass | Buttons sit over the canteen code, which is genuine; a careful viewer could refuse it |
| S7 | pass | The revealed address is a `.example` one |
| T1 | pass | v20, ten words, over a QR code |
| T2 | pass | v25; `:413`; the button exists at `triage-kinds.js:553` |
| T3 | pass, with Minor 3 | |
| T4 | pass, with Minor 1 | Parking code sent, parking code found |
| T6, T7 | pass | Hook is the notice; "Is it one of ours?" is answered by the reveal |
| T9 | pass | No research shot; builder 5.45 s; the notice and sticker are the image |
| T11 | pass, with Minor 2 | Lines re-opened: `:535`, `:565`, `:789`, `:413`, `:243-244`, `:256`, `:417`, `:421`, `:1081`, `:1096`, `:1241` |

## Findings

1. **Minor, T4/T11.** The episode has three parking stories: the learner's YardPass registration (`:535`), Zainab's permit "needs renewing" (`:1096`) and the barrier's contactless payment (`:243`). The trailer says "the parking code" for all three, which holds, but the episode could use one story. Log it.
2. **Minor, T3.** v21 "This one wants your card details." comes about 30 s before the same notice returns as the defend item. It works because the code is on screen under the line; check on the first render.
3. **Minor, T3.** The title says "Texts" and no text message is shown. The chips cover it. Owner's call.
