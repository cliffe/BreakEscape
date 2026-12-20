# EH1 plain words report

Branch eh1/plain-words-ui, from origin/main 7a8f1310c0.

## Item 1: pretext chip

Rule: `judgeAsk` in `public/break_escape/js/systems/pretext-judge.js:408` grants when `influenceAfter >= floorUsed`
(`influenceAfter` is influence plus the ask's own `pressure`). It is client-side JS; no Ruby under app/ or lib/ reads an ask floor.
So the wording is "or higher".

| | String |
|---|---|
| Before | `needs -20 or better, now at -20.` |
| After | `needs influence -20 or higher, now at -20.` |

Code: `pretext-chrome.js:109`. Tests: `test/js/social-influence-pip.test.mjs` (5 strings, lines 125-127, 141, 150).

Contradictory rows: the REFUSED fixtures (lines 127 and 150) read "needs influence -20 or higher, now at -20", which the rule would grant.
I did not change them and I have no verified reason. What I can see: `now at` is walked back from the log's entries, and a refused row stores no
pressure entry, while `judgeAsk` tests influence plus pressure. A real refusal at exactly the floor would therefore not occur with
pressure 0; the fixture is likely hand-built. Worth a look by whoever owns the walk-back (`formatPretextTells`): does a refused ask with pressure show the
pre-pressure value?

Scenario/docs hits for the old chip text (`tools/scenario_grep.rb 'or better' scenarios`): 5 hits, all unrelated ink prose
(`lab_malware_metasploit/ink/instructor.ink:425,663`, `lab_physical_pentest/ink/ruth_debrief.ink:356` and their compiled .json). No walkthrough or README quotes the chip.
docs: only `docs/IDEAS_BACKLOG.md:564` (the backlog entry itself; not edited).

## Item 2: helpdesk lines

Client maps the answer in `systems/helpdesk-client.js:131-135` (`resultOf`); the form shows it via `resultLine` (`helpdesk-request-minigame.js:53`).

`unavailable` (server 422, `reason: 'unavailable'`), all in `app/models/break_escape/helpdesk_access.rb`:

| Cause | Where |
|---|---|
| Desk's person not in the scenario, account-only, knocked out, or not met (and no reachable phone line) | :78 via `helpdesk_npc_serving?` :166-173 |
| The PC the form was opened on is unknown or its login session is locked | :79 via `helpdesk_pc_open?` :193-199 |
| Requested `what` is not one of the desk's resets | :80 |
| Desk burned (tries used up, `onFailGlobal` set) | :83 via `helpdesk_burned?` :453 |

The body is only `{reason: 'unavailable'}`, so the client cannot tell these apart. They are deliberately one answer. I kept one line.

`failed` (result `error`, any other answer):

| Cause | Where |
|---|---|
| 400 bad_request: empty or non-string field, bad answers map, body over 4 KB | `helpdesk_actions.rb:26,35-43,46-57` (hard to reach from the form: username is trimmed, non-empty, cut at 64) |
| 404 not_found: unknown desk id (scenario error) | `helpdesk_access.rb:76` |
| Network failure, 401/403 from the policy, 5xx, unreadable answer | client `helpdesk-client.js:106-115,131-135` |
| No client send function | `helpdesk-request-minigame.js:197` |

| Key | Before | After |
|---|---|---|
| unavailable | The desk cannot take this request now. | The desk is not taking requests right now. Speak to whoever runs it, and check this computer is not locked. |
| failed | The request could not be sent. | The request did not go through. Try again. If it keeps happening, reload the game. |

Both are engine UI text, not NPC speech, so nothing was flagged for the scenarios. Tests: the `LINES` table and the `resultLine`/render
checks in `test/js/helpdesk-request.test.mjs` (unavailable, not_found, bad_request, an unknown result, a rejected send).

## Tests

- `node test/js/social-influence-pip.test.mjs`: 10 pass.
- `node test/js/helpdesk-request.test.mjs`: 27 pass.
- `bin/test-js test/js/social-* test/js/helpdesk-*`: 221 files pass, 0 fail.

## Left alone

- `se-lure-send-client.js` has its own "could not be sent" lines; out of scope.
- `docs/IDEAS_BACKLOG.md` entries for both items are not marked done (EH1 to decide).
- The two REFUSED fixture rows above.
