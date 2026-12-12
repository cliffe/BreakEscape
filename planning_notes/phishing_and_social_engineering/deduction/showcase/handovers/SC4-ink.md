# SC4 "The Vigil": ink and bell text handover

The six stories in `scenarios/showcase_deduction_tamper/ink/` are written over the stubs. Every knot, gate, grant and
tag of the case sheet's §11 is kept. The speaker prefixes are `Pip Arden:` and `Dr Linnet Vale:`, as the data
handover says. Each line in the stories is at most 22 words, and each phone line at most 21. The names are original.

## What changed

- **The four members** come from one template, so their shape, line counts and choice order are identical. The
  template is the scratch script `ded-sc4-ink/gen_members.py`, which is not in the repo. Edit the `.ink` files
  directly from now on.
  - Crane and Vale give their guarded answer in the same construction (P-g). Oakes throws the question back. Hale
    jokes about candles.
  - Each accusation reaction is two lines in the speaker's own voice. It opens "My name, then.", then says where they
    will be. It neither admits nor denies anything.
  - The confirm in `accuse_warn` now names the member and the cost ("a record will burn for it"). Its first choice is
    "Not yet.".
- **Pip.** In each wary prompt the safe choice comes first: "Leave it." before the press. The faded variants grant
  nothing. Her meeting line about Dr Vale now says only what she saw ("wasn't with them on the stair").
- **HaX.**
  - `crypt_warn` offers "Not yet." first.
  - The nudge's closing line repeats the warning that every name burns something, so the player can hear it again.
  - The last-bell lines now agree: the vigil waits at the stair until the player goes down.
  - The close warning states the cost: anyone unnamed goes down cleared.
- **The bell text (P10b-E14).** The four stall bells carry `confirmTitle` "TOLL THE STALL BELL?" and
  `confirmButtonText` "TOLL IT - IT CANNOT BE UNRUNG".
- **The chalice.** `sc4_chalice_wiped` moves from (8, 3) to (7, 3). The validator's 0 px warning is gone.
  - Note: the case sheet §2 says the two chalices share one tile. The orchestrator asked for one tile apart.
  - Only one of the two is ever visible. Check the altar rail in the first playtest screenshot.

## Proof

- `bin/inklecate`: all six compile.
- The validator (`--strict-social --no-graph`) gives 0 errors, 6 warnings and no DL finding. All six warnings
  predate this work: two `facts` schema warnings, the HaX delay, the lockpick graph, and `remove_world_item`.
- dialoguelint: "Totals by rule: none".
- inkcheck and loopcheck: clean on `start` and `hub` of all six stories, over a state matrix (closed, wary, faded,
  smudged, last bell, briefed and decidable).

## Blind reads

Two fresh Sonnet readers were not told the truth.

- **Read 1.** By tone, the reader thought Crane and Vale guilty, Oakes innocent and Hale ambiguous. They also flagged
  a repeated reaction template, an unclear "Mine", a burn warning they could not hear again, and HaX contradicting
  himself about the last bell. All of these were fixed.
- **Read 2.** By tone, the reader thought Crane and Vale guilty (60 %), Hale innocent (55 %) and Oakes innocent
  (60 %). Two of those four calls are wrong, so the tone does not decide the case. The "not hiding" and "not running"
  lines appeared in only two reactions; they were removed. The unclear close line was fixed.

Left as the sheet fixes them:
- Pip's neutral lines carry hearsay (voices through the door, the stipend).
- The key topic has no faded variant.
- The chalice topic appears only after the event that unlocks it.
- Every ask costs trust.
