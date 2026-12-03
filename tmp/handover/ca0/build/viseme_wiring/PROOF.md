# Viseme wiring live proof

Branch feat/ca-viseme-wiring. Keyless server on :3465 (stopped), headless Chromium, BE_SPRITE=female_office_worker_v2, fresh games (ca16 15776/15777, ca20 15775), throttleFps(20). All sheets loaded with HTTP 200 (png, json, visemes png/json, headshot).

| Character | World (walk sprite) | Conversation, mid-speech mouth |
|---|---|---|
| Ross Garside (ross_garside_intro, training room) | final/ross_world.png | final/ross_talk_midspeech.png |
| Craig Pickering (open plan, seated at his desk) | final/craig_world.png | final/craig_talk_midspeech.png |
| Samira Nawaz (open plan, seated at her PC, back to camera) | final/samira_world.png | final/samira_talk_midspeech.png (open-mouth frame from a 60 ms burst; the other frames in r5/ show the mouth cycling) |
| Kofi Mensah (ca20 cafe) | final/kofi_world.png | final/kofi_talk_midspeech.png |

Notes
- ross_garside (the hidden second record, walks in during week 1) shares the sheet and ink with the intro record and was not opened separately; the intro record is the proof for both.
- Craig: the walk sprite has a full beard and lighter hair, the talk portrait is stubble and darker. Worth a look.
- Ross, Craig and Kofi talk portraits face right and the ink speaker name matches; the in-world headshot (ross_garside_headshot.png) loaded.
- Raw bursts are in r3/ (ca16), r4/ and r5/ (Samira), ca20/ (Kofi).
