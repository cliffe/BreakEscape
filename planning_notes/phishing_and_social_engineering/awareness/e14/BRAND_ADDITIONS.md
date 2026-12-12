# BRAND_SET.md additions from E14 (social media, 2026-10-29)

For the orchestrator to fold into `awareness/BRAND_SET.md` section 3 (Merrin & Sallow Architects).
Do not edit `BRAND_SET.md` directly from here. Company, room, accent and wordmark are built
(`merrin_sallow`, `room_aw_merrin_sallow`, `#8a5a2b`, `MERRIN & SALLOW`); E14 adds four people and no
new company or domain. Everyone is fictional; every address ends `.example`. He/him for Dani Fenwick.

## New cast (add to the Merrin & Sallow section 3 roster)

| Person | Role | Age, background | Address / handle | Used in |
|--------|------|-----------------|------------------|---------|
| Dani Fenwick | Junior architect (OSINT subject; in on the exercise, thanked at the end) | late 20s, mixed heritage (British/Filipino), two years qualified; he/him | `dani.fenwick@merrinsallow.example`, Friendface `@dani.builds` | The oversharing colleague whose public posts the learner pins (attack half); the profile tightened in the privacy panel |
| Jordan Vale | Fake agency "Talent Partner" (not a real person; a reconnaissance probe) | thin, days-old account | Friendface `@jordan.vale` | Defend row 1, the normal-looking phish of the mirror pair |
| Elif Demir | A stranger on the feed (genuine-looking account) | adult, Turkish-British | Friendface `@elif.makes` | Defend row 4, a friendly opener that fishes for the studio's software |
| Harriet Beaumont | A former Merrin & Sallow colleague, now at another practice (genuine) | adult, British | Friendface `@harriet.beaumont` | Defend row 6, the suspicious-looking-genuine half of the mirror pair |

Built cast reused (no change): **Catherine Merrin** (managing partner; a fake second account
`@catherine.merrin.2` is the row-2 connection request, her real profile stays genuine),
**Thandiwe Moyo** (studio manager; genuine colleague DM, row 5; named as Dani's manager in the attack
half), **Yasmin Chaudhry** (finance controller; the attack-half target, row for `df_cover`), and
**Roseanne Wadsworth at Kettlewick Talent** (`kettlewick.example`, the built genuine agency; row 3).

## Diversity note (for the section 3 cast block)

The Merrin & Sallow cast now spans the built ages (20s to 60s) and mixed backgrounds (Catherine Merrin,
Julian Sallow, Thandiwe Moyo, Yasmin Chaudhry, Tomás Carvalho, Oskar Berglund, Leah Abramson). Dani
Fenwick adds a late-20s mixed British/Filipino junior; Elif Demir (Turkish-British) and Harriet
Beaumont (British) are feed-only one-offs.

## Domains and look-alikes

E14 adds **no new company or domain.** The invented professional network and feed are Friendface
(`friendface.example`, E4's social host); all E14 cast appear there as `@handle` direct messages, not as
email addresses, so no new look-alike is introduced. The built firm look-alikes `merrin-sallow.example`
and `merrinsallow-studio.example` are not used by E14 content. The fake Catherine account is a duplicate
*profile* (`@catherine.merrin.2`), not a look-alike domain.

## Name-clash search (grep across `scenarios planning_notes docs`, run 2026-10-29)

- **Fenwick:** no hits in built `scenarios/`. Hits are in planning notes only: `e8/defend.json` (the note
  referencing E14 as the Fenwick owner), the unbuilt `sector_01_healthcare/game_design.md` and
  `03_WORLD_AND_CAST.md` (Arthur Fenwick, a hospital patient, bed-sprite background character, no sender,
  no email, no dialogue), and E14's own plan/review logs. Arthur Fenwick is a different first name, a
  different company and a different, unbuilt sector module, so a learner on the core awareness course
  never meets both. The E8 one-off client firm `marsden-holloway.example` carries no "Fenwick". **Kept.**
- **Dani:** a first name only; does not clash as a surname. Note the built **Daniel Osei** (accounts,
  Seren Valley Mushrooms, `daniel.osei@serenvalley.example`): a different full name, first-name form and
  company; no confusion.
- **Jordan Vale:** used only in `e16/BRAND_ADDITIONS.md`, where E16 explicitly keeps its own offer handle
  *distinct from* E14's Jordan Vale. So the name is E14's; no clash.
- **Demir / Elif:** no hits. Clear.
- **Beaumont / Harriet:** no hits. Clear.
- **Vale** (surname alone): only in `e16` (the cross-reference above). Clear.

## Pre-ship web searches owed (companies/people as real businesses)

Owed before release, per `00_README.md` §12 and P11: **Fenwick** (as a surname / a real business, e.g.
the department store), and the new one-off names **Elif Demir** and **Harriet Beaumont**. "Dani Fenwick",
"Jordan Vale", Merrin & Sallow and Kettlewick Talent are already on the standing pre-ship list.

## Defend-twin cast (R1212 M1: the standalone `ca14_social_media_defend` fresh set)

The persona playtest (Hamza, 12 Dec, M1) found the standalone defend episode repeated the full
episode's senders verbatim, so the learner answered by recall. A fresh triage set `e14_social_dms_twin`
replaces them with new senders. New names, varied in background and age, no company/domain added:

- **Yasmin Chaudhry** (`@yasmin.chaudhry`) — finance controller, already built E14 cast (attack half);
  reused here as a real colleague ask. British Pakistani, 40s. REAL.
- **Marcus Pellow** (`@marcus.pellow.cad`) — fictitious "supplier" scout, FAKE (recon on CAD/BIM + who signs
  off purchases). White British, 30s. A plausible-looking account, not a thin one: the tell is the ask.
- **Ingrid Fossheim at Kettlewick Talent** (`@ingrid.kettlewick`) — a second named consultant at the
  already-built genuine agency Kettlewick Talent (`kettlewick.example`). Norwegian, 40s. REAL (the
  genuine recruiter the fake one is dressed up as). Shares the firm with Roseanne Wadsworth; distinct person.
- **Priya Nandakumar, "Executive Search"** (`@priya.exec.search`) — fictitious thin profile, FAKE
  (`fake_profile` + the new `offsite_move` tell; personal email `priya.search@quickhire-mail.example`).
  British Indian, 30s. This is the kit keyMessage. The `quickhire-mail.example` address is an invented
  free-mail-style provider (renamed 12 Dec from a name too close to a real mail brand) used only as on-screen phish bait, not a sender domain.
- **"Merrin & Sallow IT Service Desk"** (`@merrinsallow.it`) — a brand-new social account impersonating the learner's
  own internal IT desk, FAKE (`fake_profile` + `recon_request`). Not a person; an impersonation account.
  Spelled out in full (12 Dec, BE0): "M&S" reads as the retailer to learners.
- **Adaeze Nwankwo** (`@adaeze.designs`) — fictitious former colleague offering a lead, REAL (reads like
  a pitch; asks nothing about your work). British Nigerian, 30s. Mirrors the feed drill's handover card,
  where "Adaeze is covering my projects" appears as the named cover person.

New scenario-local tell: **`offsite_move`** ("Pushing the chat off the platform").

### Name-clash search (defend-twin names, grep across `scenarios planning_notes docs`, run 2026-12-12)
- **Marcus Pellow / Pellow:** no hits in built `scenarios/`. Clear.
- **Ingrid Fossheim / Fossheim:** no hits. Clear.
- **Priya Nandakumar / Nandakumar:** no hits. Clear.
- **Adaeze Nwankwo / Nwankwo:** no hits. Clear.
- **Kettlewick Talent:** already E14's built agency; Ingrid is a second consultant there, no clash.

### Web search, 12 Dec (tmp/handover/ca0/ca14-twin-namecheck.md)
"Marcus Webb" (a notable former NBA player) and "Ingrid Solberg" (a notable Norwegian CEO) were swapped for
Marcus Pellow and Ingrid Fossheim; neither new name found a match. Marcus Webb was also a sis02_energy NPC
(BRAND_SET: the most reused name in the product), which the scenarios-only grep above missed. Priya Nandakumar, Adaeze Nwankwo,
quickhire-mail and Kettlewick Talent: clear.

### Pre-ship web searches owed (added for the defend twin)
Owed before release, per `00_README.md` §12 and P11, as real businesses/people: **Marcus Pellow**,
**Ingrid Fossheim**, **Priya Nandakumar** and **Adaeze Nwankwo**. The invented bait domain
`quickhire-mail.example` must stay a non-resolving `.example`. The fake IT desk is spelled
"Merrin & Sallow IT Service Desk" so it cannot read as the retailer.
