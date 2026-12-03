# ROUTEHELD R1: engine review of 48c288e2b (routeHeld and the route-form "already in your case file" line)

Scope: `deduction-runtime.js` (`sendClaim`, `routeFacts`, `routeHeld`), `apply-actions.js` (`factsAlreadyHeld`), `bf-e1-world` and `social-deduction-runtime` tests. Read-only review.

## Verdict

**Ship.** 0 blockers, 0 major, 3 minor, 1 note. The fix does what it says and fails safe: every doubtful case returns "not held", which only means no extra line.

Tests run (Node 22, `bin/test-js`): bf-e1-world, social-deduction-runtime, -events, -hunks, social-apply-actions-deduction, apply-actions-gated-remove, apply-actions-hint-give, deduction-fight-gate, -combat, doom-bar, doom-bar-ui, doom-model. 12 of 12 files pass.

## Correctness by grant shape (apply-actions.js:259-273)

- Plain ids only (non-deduction scenario, or a non-cell fact): `routes` is empty, the path is the old one. `window.deductionRuntime` is never read. Unchanged.
- Route form `grant_fact { route: n }`: the server deletes `fact` and `entry` (deduction_case.rb:1097-1103), so `ids` stays empty and `routes=[n]`. Held only if `routeHeld`.
- `grant_facts { facts: [non-cell ids], route: n }`: both halves are checked (route via the runtime, ids via the globals). Correct.
- Mixed list (plain grant plus route grant): `routes.some(not held)` then `ids.every`. Needs both. Correct.
- Several routes in one list (`grant_facts` with several routes, or several grants): every one must be held. Route numbers are distinct per source (number_grants), and `routeHeld` keys on `via:id:n`, so no clash. Correct.
- `options` reaches `routeHeld` unchanged, and `claimFor` ignores the `batch` key that `claimDeductionRoute` adds, so the key `factsAlreadyHeld` reads is the key `claimRoute` wrote.
- Conditional actions: `condition` is not read (existing documented behaviour), so a route in a not-taken branch is counted. It was never claimed, so `routeHeld` is false and the line is withheld. Safe direction.

## False "already held" checks

- Route earned zero cells: the server returns `granted:false` (`refused`), so `routeFacts.set` never runs. A `granted:true` with `facts:{}` is also false (`facts.length > 0`). No false line.
- Claim failed (refused, 4xx, 5xx, network): `routeFacts` is only set on the granted path. No false line. A refused repeat cannot wipe an earlier success, because the server replays earned cells on a repeat (`passing` includes `earned`, deduction_case.rb:262), so the second answer carries the same list, not `[]`.
- Cells later faded by a backfire tamper: `tamper()` (deduction-runtime.js:1155-1163) only fades a fact that is `!isHeld && !isFaded`, and a held cell is marked saved instead. A fade never removes `se_intel_`, and it never lands on a held cell, so the sequence "earned then faded" cannot occur. A cell faded first and earned later is held and shown "(recovered)"; "already in your case file" is true for it. No false line.
- A held global removed later (test covers one of two): `routeHeld` re-reads the globals each call, so it turns false. Good.
- The retry path (`savedEntries`, deduction-runtime.js ~535, `sendClaim(key, value, {})`) goes through the same `sendClaim`, so a retried route claim also records its cells.

## Memory

`routeFacts` is a closure `Map` inside `installDeductionRuntime`, one key per `ded_pr` route (bounded by the number of cell-granting routes in the scenario, tens at most), value a short id array, overwritten not appended. A reinstall makes a new closure (the old handle is uninstalled and dropped). No growth issue. It is not cleared in `uninstall`, which is harmless as the whole closure is released.

## Findings

### M1 (minor) A partially earned route says "already" while a later cell can still be earned
deduction-runtime.js:477 and :512; server deduction_case.rb:260-264.
A route claim earns only the cells that pass `deduction_claim_ok?`. `routeFacts` records only the cells that were granted, and `routeHeld` checks that set, not the route's full cell list. Scenario: a route covers two cells, and one passes on click 1 (the other needs, say, a mail the player has not yet found, `found_mail_claim_ok?`). Click 2 happens after the mail is found: `factsAlreadyHeld` is read before the claim, sees the one earned cell held, and shows "Noted: already in your case file" on the same click that earns the second cell. The player gets a new-cell toast next to an "already" line. Rare (needs a multi-cell route with differing per-cell gates), cosmetic, and the line is a hint footer. Cheap fix if wanted: record the claim only when `Object.keys(answer.facts).length` equals the grant's cell count, or have the server include the route's total in the answer. Not worth blocking.

### M2 (minor) Test gaps
test/js/social-deduction-runtime.test.mjs:590-604, test/js/bf-e1-world.test.mjs:77-93.
Covered: unsettled, held, one cell lost, other route number, other object, osint with no id. Not covered: a refused claim leaves `routeHeld` false; a `granted:true` with no cells is false; a failed repeat does not clear an earlier success; a mixed list (plain id plus route) and a two-route list through `factsAlreadyHeld`; a real runtime wired to real `applyActions` (the bf-e1 test uses a stub with a flag). The logic reads correct above, so these are pin-down tests, not bug finders.

### M3 (minor) Reload: the first click after a reload shows no "already" line
deduction-runtime.js:506-507 (comment says so).
Does it matter to a player? Barely. After a reload the first click on a source that was claimed before shows the hint panel text without the "Noted: already in your case file." footer (and the replayed claim then grants nothing new, so no toast). The second click shows it. The player loses a reassurance line once per source per reload; nothing is lost or wrong, and the cells are in the case file. Reloads in a mission are uncommon, so I would not spend effort here. This is also the same behaviour a player had before the commit, so it is not a regression.
A cheap fix does not exist client-side as the brief hoped: the client cannot derive route-to-cells from held cells plus the source's cell list, because the deduction case withholds exactly that tie (withhold_case_ties!, `route` form with no ids; unearned and earned cell entries carry no route list to the browser). If it is ever wanted, the cheap way is server-side: let the case view or the claim answer for a repeat carry a per-route `held` flag, or persist the `ded_pr` cell list in a small `ded_prh:` global through `writeState` (it would sync, so one more state key per route). Both are bigger than the benefit. Recommend: leave, keep the code comment.

### N1 (note) Declaration order
deduction-runtime.js:507 (`const routeFacts`) is declared after `sendClaim` (:477) uses it. Safe today: the `.set` runs after `await request(...)`, i.e. after install has finished, and no sync path calls it earlier. If anyone ever makes a claim settle synchronously during install, it would hit the temporal dead zone. Moving the `const` up beside the other install-level state would remove the trap. No action required.

## Counts

blocker 0, major 0, minor 3, note 1.

## Fixes (round 1)

- **M1:** accepted. A code comment at the `routeFacts.set` in `sendClaim` (deduction-runtime.js) records the limit: only the cells a claim answer granted are kept, so a multi-cell route with different per-cell gates can say "already" on the click that earns its last cell. Rare, cosmetic, left.
- **M3:** accepted, left as is (the existing comment stays).
- **M2:** tests added. social-deduction-runtime.test.mjs: "routeHeld: a refused claim, a claim that granted no cells, and a failed repeat never say held". bf-e1-world.test.mjs: a mixed list (plain id plus route) and a two-route list through `factsAlreadyHeld`. deduction-fight-gate.test.mjs: "routeHeld end to end", a real runtime wired to the real `applyActions` (click 1 no line, click 2 "Noted: already in your case file.").
- **N1:** `const routeFacts` moved above `sendClaim` in deduction-runtime.js.
- Run (Node 22): bf-e1-world 11/11, social-deduction-runtime 56/56, deduction-fight-gate 31/31; the nine files bf-e1-world, social-deduction-runtime, -events, -hunks, social-apply-actions-deduction, apply-actions-gated-remove, apply-actions-hint-give, deduction-fight-gate, -combat all pass (9 of 9).
