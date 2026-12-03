# FP-D lines: SC3 favour pull (text for FP-B)

Packet FP-D of `showcase/SC3_FAVOUR_PULL_PLAN.md` rev 2 (`3a4130312`), GO at review round 2 (`9cb75310d`,
`showcase/reviews/SC3_FAVOUR_PULL_R1.md`, "Review round 2"). Text only: FP-B pastes these lines into
`scenarios/showcase_deduction_favours/**` (one writer per file) and owns the final ink and JSON. Every target was
read at `2825ea4a0`; line numbers drift, so re-read each one before the edit. (The plan's §6 names this file
`FP-D_lines.md`; the orchestrator asked for `SC3_FP_D_lines.md`. Same packet.)

**Rules applied.** UK English. At most 24 words a line (case sheet `:480`), speaker prefix not counted. Spoken lines
carry no semicolons, dashes or list colons (README_ink_best_practices "Concision"); HaX's timed messages are texts
and keep the colon the shipped ones already use. Person lines carry the speaker prefix; HaX lines carry none. Word
counts in brackets. Parity P-e: every Wren/Pike pair below differs only by the tokens <Name>, <item>, <place>.

**Round 2 folded in.**
- **R2-2, R2-8:** the price is gated on `not sc3_pass_off` (call it **P**) in `ask_favour`, `code_again` and the
  confirm. It is **not** tied to the drawer variant: a master-key opening keeps the price (the pass is still live),
  a second favour loses it. When P is false the price is simply not said (no replacement line).
- **R2-3:** HaX's cancel message is three mutually exclusive mappings. It names the forum console only when it is
  really lost (the cupboard never entered), says the card in the kit is dead only when one is held, and drops
  "That's the price you knew about" (see judgement call J3).
- **R2-5:** the price is said once per channel, short: the ask (or `code_again`), HaX's door line, one narrator line
  at the confirm, HaX's cancel text. The ask says "any day pass of yours", so it never presumes a pass HaX has not
  yet mentioned. "Your day pass" first appears at the confirm, after the fetch, by which time HaX's door text has
  introduced it.
- **R2-7:** both HaX door mappings gain `&& !globalVars.sc3_pass_off`.

**Two conditions used throughout.**
- **P** = `not sc3_pass_off` (ink) / `!globalVars.sc3_pass_off` (data).
- **D** (drawer already open) = `sc3_drawer_open or deduction_favour_<other asker>`. In Wren's ink that is
  `sc3_drawer_open or deduction_favour_sc3_developer`; in Pike's, `sc3_drawer_open or deduction_favour_sc3_manager`.
  The plan's §3 form also ORs in the asker's own flag; that is harmless in `start`, `ask_favour` and `code_again`
  (all already gated `not deduction_favour_<self>`) but **wrong in `favour_done`**, where the asker's own flag can
  sync true mid-knot and flip the line to "I owe you one". Use the other-asker form everywhere for one rule.

**New VARs (FP-B).** Both asker inks: `VAR sc3_pass_off = false`, `VAR sc3_drawer_open = false`, and the other
asker's `VAR deduction_favour_<other> = false`, each with the `// Synced scenario global.` comment. HaX's ink:
`VAR sc3_pass_off = false`, `VAR sc3_drawer_open = false`. Wren's ink loses `VAR sc3_keycard_returned`.

---

## 1. FP-1: the parcel book matches the box

ERB local at the top of `scenario.json.erb` (after `sc3_pass_wait_words`, `:4`):

```erb
<%# FP-1: how the parcel book and the courier scanner describe Tuesday's packet, in the charger box's own words. nil restores the old text. %>
<% sc3_parcel_look = "a small box, taped shut" %>
```

**Parcel book, Tuesday line** (`sc3_reception_drawer.contents[sc3_parcel_book].text`, and the five
`textVariants` that keep Tuesday; the Tue-torn variant is unchanged):

```
Tue: the 'shelf_life' packet<%= sc3_parcel_look ? " (#{sc3_parcel_look})" : "" %>, off the shelf. Sgd. D. Pike.
```
Renders: `Tue: the 'shelf_life' packet (a small box, taped shut), off the shelf. Sgd. D. Pike.` Brackets, not the
plan's bare commas: "packet, a small box, taped shut, off the shelf" reads as four items. The brackets also match
the label below.

**Courier scanner, Tuesday line** (`sc3_lunt_scanner` text):

```
Tue 16:40 post shelf, the 'shelf_life' packet<%= sc3_parcel_look ? " (#{sc3_parcel_look})" : "" %>: D. Pike.
```
Renders: `Tue 16:40 post shelf, the 'shelf_life' packet (a small box, taped shut): D. Pike.`

**Pike's cell label** (`sc3_developer_parcel.label`; `text` and `place` unchanged):

```
Pike: signed for Tuesday's 'shelf_life' packet, off the shelf (<%= sc3_parcel_look || "a small box" %>)
```
Renders: `Pike: signed for Tuesday's 'shelf_life' packet, off the shelf (a small box, taped shut)`. With `nil` it
returns today's "(a small box)". Monday's line (Osei) and the charger box's observation are untouched.

---

## 2. The door barks (scenario, `bark` on each asker)

Event, condition and `barkDelay` unchanged. No price here (no room under the cap): the HaX door text fires on the
same event and carries it.

| Speaker | Target | Line |
|---|---|---|
| Wren Halloway | `sc3_manager.eventMappings`, `global_variable_changed:sc3_cupboard_tried` | Locked out? My spare keycard's in lost property. Locker room, code 4417. Bring it back and I'll get the parcel book's drawer opened. (23) |
| Dario Pike | `sc3_developer.eventMappings`, same event | Locked out? My charger's in locker 3. Locker room, code 4417. Bring it back and I'll get the parcel book's drawer opened. (22) |

"The parcel book's drawer" (not the plan's "reception drawer ... The parcel book's in there") keeps the bark under
the cap and names the goal in the bark itself (J1).

---

## 3. Asker inks: `ink/sc3_manager.ink` and `ink/sc3_developer.ink`

### 3.1 Header comments

Wren, lines 1-4 become:
```ink
// SC3 "Hot Desk": Wren Halloway, community manager (an asker). Per SC3_CASE_SHEET.md 11.1, 11.2 and 19.
// Her favour (the spare keycard) has the same shape as Pike's. The locker-room code is said only inside
// { sc3_manager_asked: } blocks. Her reward (the reception drawer, the tip) and its price (the day pass)
// come from the server, not from ink.
```
Pike, lines 1-3 become:
```ink
// SC3 "Hot Desk": Dario Pike, freelance developer (an asker). Per SC3_CASE_SHEET.md 11.1, 11.2 and 19.
// Identical shape to Halloway's. The code 4417 is said only inside { sc3_developer_asked: } blocks. His
// reward (the reception drawer, the tip) and its price (the day pass) come from the server, not from ink.
```

### 3.2 `start` cue (the conditional line only; the greeting line is unchanged)

Outer condition unchanged (`sc3_<x>_asked and not deduction_favour_<self> and not deduction_closed`). Inside it:

```ink
    { sc3_drawer_open or deduction_favour_sc3_developer:
        Wren Halloway: Got a minute? I still need my spare keycard back. Ask me about it.
    - else:
        Wren Halloway: Still after the parcel book? I can help with that. Ask me about my spare keycard.
    }
```
(14; 16.) Pike: the same with `deduction_favour_sc3_manager`, `Dario Pike:` and "my charger". No tags. The cue
opens with the parcel book rather than "Locked out?", because a waiter who has used the pass is no longer locked
out, but is still after the book until the drawer is open (J2).

### 3.3 `ask_favour`

The first line (the item ask, with its `#set_global` tag) and the closing code block are unchanged. The middle
block becomes:

```ink
{ sc3_has_spare_keycard:
    { sc3_drawer_open or deduction_favour_sc3_developer:
        Wren Halloway: Oh, you've got it already! Hand it over and I'll owe you one.
    - else:
        Wren Halloway: Oh, you've got it already! Hand it over and I'll get the reception drawer opened.
        Wren Halloway: The parcel book's in there.
    }
- else:
    { sc3_drawer_open or deduction_favour_sc3_developer:
        Wren Halloway: Bring it back and I'll owe you one.
    - else:
        Wren Halloway: Bring it back and I'll get the reception drawer opened for you. The parcel book's in there.
    }
}
{ not sc3_pass_off:
    Wren Halloway: Mind, you'd be in on my say-so then, so building IT would cancel any day pass of yours.
}
```
Counts: found/D (13), found/not D (15) + (4), bring/D (8), bring/not D (17), price (18).

Pike: the same block with `sc3_has_charger_box`, `deduction_favour_sc3_manager` and `Dario Pike:`. Wren's shipped
"Oh, you've found it already!" becomes Pike's "Oh, you've got it already!" for both, so the pair differs by tokens
only. Both "The forum console lives in there ..." lines go.

### 3.4 `code_again`

Inside the existing `{ sc3_<x>_asked: }`:

```ink
    { sc3_drawer_open or deduction_favour_sc3_developer:
        Wren Halloway: My spare keycard. It's in lost property, locker room, code 4417. Bring it back and I'll owe you one.
    - else:
        Wren Halloway: My spare keycard. It's in lost property, locker room, code 4417. Bring it back and I'll get the parcel book's drawer opened.
    }
    { not sc3_pass_off:
        Wren Halloway: Mind, you'd be in on my say-so then, so building IT would cancel any day pass of yours.
    }
```
(19; 22; 18.) Pike: "My charger. It's in locker 3, locker room, code 4417. Bring it back and I'll owe you one." (18) / "... and
I'll get the parcel book's drawer opened." (21), with his `deduction_favour_sc3_manager`.

Why the price is here too (J4): a desk-first player (desk earned, then the door) has `sc3_<x>_asked` set by the
door trigger, so `ask_favour` is hidden and "What was it you needed?" is their only in-person route. Without this,
that player hears the price only from HaX's text before the fetch.

### 3.5 `hand_over` (the confirm)

The first narrator line(s) and Wren's `checked_at_favour` block are unchanged, and so are both choices. The second
narrator line (22 words today; 30 with the clause, over the cap) splits into three beats:

```ink
Narrator: Hand it over and you'll see everything about Wren Halloway.
{ not sc3_pass_off:
    Narrator: Building IT will cancel your day pass.
}
Narrator: If Wren Halloway is the Collector, this helps the drop. Hand it over now?
```
(10; 7; 14.) Pike: the same with "Dario Pike". The price stands on its own line, so it is heard, and the shipped
question still closes the beat before the choice.

### 3.6 `favour_done`

Wren:
```ink
=== favour_done ===
Narrator: You hand it over. #deduction_favour
Wren Halloway: Thank you! That card has had more adventures this month than I have.
{ sc3_drawer_open or deduction_favour_sc3_developer:
    Wren Halloway: I owe you one, then.
- else:
    Wren Halloway: The reception drawer's open now. The parcel book's in there.
}
-> hub.topics
```
Pike:
```ink
=== favour_done ===
Narrator: You hand it over. #deduction_favour
Dario Pike: Cheers! You've saved my battery and my afternoon.
{ sc3_drawer_open or deduction_favour_sc3_manager:
    Dario Pike: I owe you one, then.
- else:
    Dario Pike: The reception drawer's open now. The parcel book's in there.
}
-> hub.topics
```
(Thanks lines unchanged, one each, in voice; 5; 10.) Gone: Wren's `~ sc3_keycard_returned = true` and its
`#set_global` tag (her thanks line keeps its words without the tag), the `#give_item:keycard` line, "the guest card
counts" line; Pike's "Wren gave me the door app" line. The D gate uses only the **other** asker's flag (see the
top).

---

## 4. HaX

### 4.1 Door texts (`sc3_hax.eventMappings`, `global_variable_changed:sc3_cupboard_tried`, `sendTimedMessage`, delay 5000)

**Offer variant.** Condition: `value === true && globalVars.sc3_offer_open === true && !globalVars.sc3_pass_off && !globalVars.deduction_closed`

```
Pass from IT in <%= sc3_pass_wait_words %>. An offer's quicker but costs the pass. Check their story: whoever minds the post knows who's been in.
```
(24 at two minutes; "90 seconds" is also two words.) Introduces the pass, states the price, keeps R3's nudge to
check. Names no member and no job, and does not say "favour".

**No-offer variant.** Condition: `value === true && !globalVars.sc3_offer_open && !globalVars.sc3_pass_off && !globalVars.deduction_closed`. Text unchanged:
`I've asked IT for a pass. <%= sc3_pass_wait_words.capitalize %>, give or take.` (10)

### 4.2 The cancel texts (new; `global_variable_changed:sc3_pass_off`, `onceOnly`, `sendTimedMessage`, delay 1500)

Three mappings; exactly one is true when the pass is cancelled. All open with the same sentence.

| # | Condition | Text |
|---|---|---|
| C1 pass still pending | `value === true && !globalVars.sc3_it_pass_sent && !globalVars.sc3_cupboard_open && !globalVars.deduction_closed` | You're in on a member's say-so, so building IT cancelled your day pass. The IT cupboard and its forum admin console are shut. (23) |
| C2 pass held, cupboard never entered | `value === true && globalVars.sc3_it_pass_sent && !globalVars.sc3_cupboard_open && !globalVars.deduction_closed` | You're in on a member's say-so, so building IT cancelled your day pass. The card in your kit's dead: no cupboard, no forum console. (24) |
| C3 cupboard already entered | `value === true && globalVars.sc3_cupboard_open && !globalVars.deduction_closed` | You're in on a member's say-so, so building IT cancelled your day pass. (13) |

**Data FP-B must add for C1-C3 (not in rev 2):** a client-only global `"sc3_cupboard_open": false`, with the same
comment and R2-6 guard as `sc3_drawer_open` (written only by this mapping, read only by these HaX conditions; never
in a reward, container `textVariant`, `requireGlobal` or reward `condition`). One HaX mapping sets it:
`"eventPattern": "room_entered:sc3_it_cupboard"`, `"condition": "!globalVars.sc3_cupboard_open"`, `onceOnly`,
`"setGlobal": { "sc3_cupboard_open": true }` (the `room_entered:<room>` form is already used at `:465`). After FP-2
the pass is the cupboard's only key, so "entered" equals "the console was reached before the price". If the owner
or FP-B would rather not add a global, use C3's text for all three: it is true in every order, but the console is
then never named (R1 S1).

### 4.3 `start_tip` (`ink/sc3_hax.ink`)

```ink
=== start_tip ===
The floor plan on the wall first, then the members' PC. The forum shows where each post was sent from.
{ sc3_pass_off or sc3_drawer_open:
    The reception drawer's open now. That's where the parcel book is kept.
- else:
    The key to the parcel book is behind the IT cupboard door.
}
-> hub.choices
```
(12.) "Is kept" rather than the plan's "is in it": the book is takeable, so after a pick-up it is in the kit, not
the drawer. States where the book is, not a method. No colon (an ink line). Header gains
`VAR sc3_pass_off = false` and `VAR sc3_drawer_open = false` under `// Synced scenario global.`

---

## 5. Scenario data text

| Target | Field | Text |
|---|---|---|
| `sc3_manager_tip` | `text` | The reception drawer is open to you on Wren Halloway's say-so. The parcel book is kept there. (17) |
| `sc3_manager_tip` | `label` | Halloway: you're in on her say-so |
| `sc3_developer_tip` | `text` | The reception drawer is open to you on Dario Pike's say-so. The parcel book is kept there. (17) |
| `sc3_developer_tip` | `label` | Pike: you're in on his say-so |
| `sc3_reception_drawer` | `observations` | The reception drawer, where the parcel book lives. The master key for the drawers hangs in the IT cupboard. (plan §3, "Locked; " dropped) |
| `favours.sc3_manager` | `debriefLine` | You fetched Wren Halloway's spare keycard before clearing her. She walked out, and the drop went with her. (18) |
| `favours.sc3_manager` | `_why` | Replace the last sentence with: "Her reward, like Pike's, is the server's unlock_object on the reception drawer, then the day-pass price." |
| debrief note, `sc3_manager`, `deduction_favour_sc3_manager && sc3_manager_checked_at_favour` | `text` | You checked Wren Halloway before you helped her. That's how a favour is safe. Building IT still cancelled your day pass. (21) |
| debrief note, `sc3_manager`, `deduction_favour_sc3_manager && !sc3_manager_checked_at_favour` | `text` | You helped Wren Halloway before checking her. She was clear, and the favour cost no more than the day pass. (20) |
| `debrief.closingLine` | last two sentences | And a favour's reward and its price are the same whoever asks: neither could tell you who was guilty. Only what happened afterwards did. (24) |

The full closing line: "The drop handle posted from desk 7 and from the front desk's shared login, and two members signed for the
parcel. A shared login names an account, not a person: one match was never proof, only all three together. And a
favour's reward and its price are the same whoever asks: neither could tell you who was guilty. Only what happened
afterwards did."

Notes on these:
- **The tips** (J5) are true in every order. The plan's "<Name> got the reception drawer opened for you" is false
  for a second favour or after the master key, because the tip is granted on every favour. "On <Name>'s say-so"
  is the price's own fiction, so the tip ties reward and price together. Pronoun her/his is the only extra token.
- **Wren's debriefLine** is shown only for a guilty asker, so it never shows today. It mirrors Pike's and states
  her `onBackfire` (walk-out, drop away), rather than the plan's "The price was your day pass", which would name
  the small price beside a lost drop.
- **Wren's notes** are true in every order: "still cancelled" holds whoever's favour cancelled it, and "cost no
  more than the day pass" holds when hers was the second favour (it cost nothing) or when the pass was already
  used on the cupboard.

---

## 6. Self-check

- **B1 (front desk):** no line places any member at the front desk PC or in the reception chair on Monday or
  Tuesday. "On Wren Halloway's say-so" and "get the reception drawer opened" are about today, not the week.
- **m2-1:** nothing narrows the Monday login's user. Osei's Monday line is untouched; FP-1 is Tuesday only.
- **P-e:** bark, start cue (both), ask reward lines (four), price line, `code_again` (both), confirm (three
  beats), `favour_done` shared line (both), tip text and label differ by <Name>, <item>, <place>, her/his only.
  Thanks lines differ by design (one each, colour).
- **HaX** names no member and no job ("a member's say-so"), never says "favour", and gives no method or state
  readout beyond where the book is and what the pass opens.
- **Every order** (favour before the pass, with the pass held, after the cupboard, after the master key, second
  favour, Pike then Wren): the price is said only while it is still to pay (P); the drawer is promised only while
  it is shut (D); the cancel text names the console only when it is lost (C1, C2); the tip and Wren's notes hold.
- **Leak:** "taped shut" appears only in the book, the scanner and Pike's withheld label.

## 7. Judgement calls

- **J1** Barks say "the parcel book's drawer" (one line, under the cap); `ask_favour` and `favour_done` say "the
  reception drawer" and then "The parcel book's in there." (the object's own name, with room to spare).
- **J2** The not-D start cue opens "Still after the parcel book?", not the plan's "Locked out?", which is false for
  a waiter who has used the pass.
- **J3** "That's the price you knew about" is dropped from the cancel text. The pass was always stated (the ask or
  HaX's door text, then the confirm), but the console was not, so the phrase over-claims in C1 and C2, and R2-5
  asks for fewer repeats.
- **J4** The price line is also in `code_again`, for the desk-first player who never sees `ask_favour`. It is the
  same line, gated on P, so it is said once per conversation route, not twice.
- **J5** Tip text and label reworded from the plan so they hold for a second favour.
- **J6** No "nothing more to lose" line when P is false (R2-2's optional line): saying nothing is shorter and the
  favour's own reward still reads.
- **New data:** C1-C3 need the client-only `sc3_cupboard_open` (§4.2). The fallback (C3 text only) needs nothing.
