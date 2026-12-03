# Lure judge port (packet plan)

Status: PLAN ONLY. Written 3 Dec 2026. Owner pick `lodge_lures_mailbox: b` ("port the server lure judge as its own packet",
OWNER_ANSWERS_2026-12-03b.md:25). It is the old LODGE_FIX_PLAN Q2 (line 533), which that plan deferred as "size M".

## What the pick means (and a correction)

There is **no server lure judge to port**. The "server" in the pick is the destination, not an existing thing. The lure judge is client code:

- `public/break_escape/js/systems/phish-rules.js` (688 lines): `evaluateMessage(target, message, ctx)` runs the open check (sender trust, else the
  subject's topic in `target.interests.topics`) and each factor in `FACTOR_ORDER` (senderTrust, senderAuth, addressedTo, pretextRelevant, attachment,
  urgency, link). `landed = open.opened && no required factor failed`.
- `public/break_escape/js/systems/mail-runner.js`: runs the send, picks the reply, and applies the target's `outcome.setGlobal` on the client.
- The server's `send_phish!` (`app/models/break_escape/capture_proofs.rb:489-560`, route `POST se/phish_send`) judges **something else**: whether a built
  landing-page kit landed (`phish_page_build_landed?`). Its `valid_send_message?` (about line 566) only bounds the body ("does NOT judge the message").
  Nothing server-side reads `requiredFactors`, `primedFor`, `factorStrings` or `interests`.

So "port" means: write a Ruby factor judge, call it from the send path, and make the result **server-written**, so a landed lure can open a mailbox.

## What exists in eh_lodge

- Two `social.phishTargets` (`scenarios/eh_lodge/scenario.json.erb`, about 4866-5035): `lodge_lure_forum` (Menon, `webmaster@rlyeh-society.example`) and
  `lodge_lure_collector` (Oduya, `requiresIntelToAttempt: ["oduya_address"]`). Both carry `requiredFactors: ["pretextRelevant"]`, `primedFor`
  (`distinctiveValues` + `minDistinct: 1`), `interests.topics`, subjects with `requiresTemplate`, `replies`, `hints`, and
  `outcome.setGlobal` (`lodge_lure_forum_landed`, `lodge_lure_collector_landed`, today client-written, read only by the debrief line, Siobhan's aside
  and the planned acknowledgement lines).
- The mailboxes `lodge_menon` and `lodge_oduya` open on `acct_lodge_menon` and `acct_lodge_oduya` (`mailClient.accounts[].unlockedBy`). Those globals are
  server-written by `onEarn` on the **where** facts (door log, locked devices) since LODGE_FIX_PLAN P5 closed F-002. The lures open nothing today.
- The server already receives what a pretext judge needs: `send_phish!` takes `slots`, `templates`, `fromAccount`, `headerFrom`, `to`, `subject`, `link`,
  `attachment`, and validates them against authored ids.

## What porting means for eh_lodge

Minimum useful port (recommended): a Ruby `LureJudge` covering exactly the open check and `pretextRelevant` (the only required factor on either lodge
target), driven by the authored `primedFor`, `interests`, `subjects[].requiresTemplate` and the template `slots`/`implies`. A landed lure then
server-writes a global and, if the owner wants the pay-off, the mailbox grant:

- **Landing global:** `lodge_lure_*_landed` becomes server-owned (added to the server-owned set, as `server_deduction_global_names` /
  `SERVER_OWNED_GLOBAL_NAMES` do for other server writes) and the client's `outcome.setGlobal` for it is no longer trusted.
- **Mailbox opening (the "phish pays off" beat):** a landed forum lure sets `acct_lodge_menon`; a landed collector lure sets `acct_lodge_oduya`.
  This is a second route to each mailbox beside the door log.

## Design choices that need the owner or BE0 (why this is a plan, not a build)

1. **Does a landed lure open the mailbox, or only set the landing global?** The owner pick says mailbox. But LODGE_FIX_PLAN P5 closed F-002 because an
   open-room route made Oduya decidable from the opening rooms. A lure-opened Oduya mailbox needs `oduya_address` intel (`requiresIntelToAttempt`) and
   the guest-mailbox newsletter for the pretext, so it is gated, but DL8 (the validator walk, E1) must be taught that a lure is a route and re-proven
   to report 0 guilty from the opening rooms. Recommendation: yes, open the mailbox, behind the existing intel gate, and re-run the walk.
2. **Scope of the Ruby judge.** Lodge-only subset (open + pretextRelevant, about 80 lines) versus the full `evaluateMessage` (senderAuth, link,
   attachment, urgency, 15 or so other scenarios with `phishTargets`). The full port is a bigger packet and risks drifting from the JS. Recommendation:
   the subset, with a validator error (DL-new) when a target on a scenario that opts in uses a factor the Ruby judge does not implement.
3. **One judge or two.** The client keeps judging for its replies and meter; the server judges for the grant. They must agree. Needs a parity test over
   shared fixtures (the pattern of `test/models/break_escape/phish_score_parity_test.rb`).
4. **Opt-in.** Gate the server judge on a scenario key (for example `social.serverLureJudge: true`) so the 15 other scenarios are untouched.
5. **The send path.** `send_phish!` demands a `kitId` and a built landing page (invalid without them). The lodge lures are link-less pretext mails.
   The judge needs its own route or a kit-less branch (for example `POST se/lure_send`), plus a client change in `se-phish-send-client.js` and
   `mail-runner.js` to post the composed message and apply the server's answer rather than `outcome.setGlobal`.
6. **Replay and abuse.** Server record per target (`sePhishSends`-style), first landing wins, no un-landing, attempt cap, intel gate re-checked on the
   server (`requiresIntelToAttempt`, `requiresTemplate`).

## Files to change

- New: `lib/break_escape/lure_judge.rb` (the judge) and `test/lib/break_escape/lure_judge_test.rb`.
- `app/models/break_escape/capture_proofs.rb` (record the lure verdict, grant via the same server-write path as `onEarn`; `valid_send_message?` kept).
- `app/models/break_escape/game.rb` (server-owned global names; the grant writes through `server_write_record` so the answer carries it back).
- `app/controllers/break_escape/games_controller.rb` and `config/routes.rb` (the route, plus its entries in the auth/skip lists near lines 38 and 123).
- `public/break_escape/js/systems/se-phish-send-client.js`, `mail-runner.js` (post, apply the answer, stop writing the landing global on the client).
- `scenarios/eh_lodge/scenario.json.erb` (opt-in key; `onEarn`-style grant rows or an `outcome.grant`; keep the existing replies). **Another agent is
  editing this file: land this hunk last, staged by hunk.**
- `scripts/validate_social/deduction.rb` (DL8 follows a lure to its mailbox) and `scripts/validate_social/mail.rb` (unsupported factor on an opted-in
  target), with `test/js/validator-social-*.test.mjs` cases.
- `README_scenario_design.md` (the opt-in key, one paragraph).

## Tests and live proof

- Ruby: judge unit cases (pretext passes on a distinctive slot value, fails on a generic one; open via topic and via sender; intel gate; wrong
  template for the subject); parity test against `phish-rules.js` on the same fixtures; model test that a landed lure sets the server-owned global
  and the `acct_` grant once, and a tampered client `sync_state` cannot write `lodge_lure_*_landed`; controller test for the route (refusals, replay).
- JS: `bin/test-js` for `social-phish-rules`, `social-mail-runner` and the new client post/apply path.
- Validator at 0 errors on `eh_lodge` and the corpus; DL8 re-walk reports 0 guilty from the opening rooms after the lure route is added.
- Live (Haiku plays, port 3043 or the brief's port): send the forum lure with the hosting pretext from the guest account, see the reply, see Menon's
  mailbox appear without the door log; send a wrong pretext, see the miss and hint, mailbox stays shut; reload and confirm it persists; Oduya without
  `oduya_address` cannot attempt; the debrief MFA line and Siobhan's aside still fire from the now server-written global.

## Size and verdict

Size M (new Ruby judge, a new route, client wiring, two validator changes, a parity suite), with the design choices above. Not built in this pass.
Suggested order: choices 1, 2 and 4 settled by BE0; then the judge and parity tests; then the route and client; then the lodge hunk and the DL8 change;
then live proof.
