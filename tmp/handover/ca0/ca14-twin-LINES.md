# ca14 social media DEFEND twin — new vs old player-facing lines

Why: persona playtest (Hamza, 12 Dec, finding M1). The standalone defend episode
`ca14_social_media_defend` was a straight repeat of the full `ca14_social_media`:
same feed cards, same settings, same inbox, same order. The learner answered by
recall, not by spotting. This rewrite gives the defend half FRESH content: new
senders, a different order, one NEW tell (`offsite_move`), a settings switch with
a REAL trade-off — same item counts and the same real/fake mix so scoring shape
holds. The FULL episode is unchanged.

Twin set id: `e14_social_dms_twin` (6 messages, 3 fake / 3 real).
Old defend half reused the full episode's `e14_social_dms` set (shown as OLD below).

Legend: REAL = genuine, trust/handle it (reporting still scores full on the
awareness profile). FAKE = phish, report it. Tell = the on-screen cue that gives
it away. No briefing states a tell before the player looks.

---

## Triage inbox (scored DM set)

### 1. REAL — colleague ask
OLD `e14_colleague_dm` — Thandiwe Moyo @thandiwe.moyo
> Can you send me the studio floor plan for the client visit on Thursday? Ta.
NEW `e14t_colleague_plan` — Yasmin Chaudhry @yasmin.chaudhry
> Morning! Have you got the room booking for Thursday's client review? Want to make sure finance is in the right place. Ta.
Tell: none. A known colleague, ordinary request, normal channel. Handle it.

### 2. FAKE — recon request (new tell angle: who signs off purchases)
OLD `e14_system_fisher` — Elif Demir @elif.makes
> Loved your bridge model on the feed! Out of interest, what software does the studio run day to day?
NEW `e14t_supplier_fisher` — Marcus Pellow @marcus.pellow.cad
> Hi! I supply design studios and spotted your work. Quick one so I can match you up: which CAD and BIM packages does the studio run, and who signs off new software there?
Tell: `recon_request` — a friendly opener that steers to the software you run AND
who approves purchases is scouting, not a sales chat.

### 3. REAL — genuine recruiter (the suspicious-looking real one)
OLD `e14_real_recruiter` — Roseanne Wadsworth, Kettlewick Talent @roseanne.kettlewick
> A practice I work with is hiring a Part 3 architect, and your profile looks a good fit. Shall I send you the brief?
NEW `e14t_real_headhunter` — Ingrid Fossheim, Kettlewick Talent @ingrid.kettlewick
> A practice I work with is hiring a Part 3 architect and your profile is a strong match. Happy to send the brief over here whenever suits, no rush.
Tell: none. Named role, no questions about systems or IT, no push off-platform.
This is the genuine recruiter the fake one below is dressed up as. Reporting
everything is not the win.

### 4. FAKE — fake profile + NEW TELL offsite_move  (kit keyMessage)
OLD `e14_fake_recruiter` — Jordan Vale, Talent Partner @jordan.vale
> [New account, created last week, no other posts.] Hi! Came across your profile, I've a great architecture role that would suit you. To tailor the application, could you send a quick overview of the systems your firm uses and who runs your IT?
NEW `e14t_fake_headhunter` — Priya Nandakumar, Executive Search @priya.exec.search
> [New account, created this week, no other posts.] Your profile is exactly what my client wants. This is confidential, so don't discuss it here. Email me on priya.search@quickhire-mail.example and I'll send the details.
Tells: `fake_profile` (days-old account, no history) + `offsite_move` (NEW tell:
"don't discuss it here, email my personal address" moves you somewhere no one can
check). This is the ca14 kit keyMessage (Report sets `kit_key_caught`).

### 5. FAKE — impersonated internal IT desk (fake profile + recon)
OLD `e14_fake_merrin` — Catherine Merrin @catherine.merrin.2
> [New account, created this week, 3 connections.] Hi, let's connect. Always good to stay close to the team.
NEW `e14t_fake_servicedesk` — Merrin & Sallow IT Service Desk @merrinsallow.it
> [New account, created this week, 2 connections.] Hi, we're updating staff records. Please reply with the apps you sign in to each day and your line manager's name so we can match your access. Thanks!
Tells: `fake_profile` (brand-new social account in your own IT desk's name) +
`recon_request` (your apps + manager map your access). "Updating records" is the
cover, not the reason.

### 6. REAL — former colleague offering a lead (reads like a pitch)
OLD `e14_old_colleague` — Harriet Beaumont @harriet.beaumont
> Good to reconnect! We've a junior role opening here if you fancy it, happy to put your name forward. No pressure either way.
NEW `e14t_old_colleague_lead` — Adaeze Nwankwo @adaeze.designs
> Lovely to see you doing well! We've a mid-weight role opening here and I thought of you. No pressure, shall I introduce you to our studio lead?
Tell: none. A real former colleague asking nothing about your work or your firm's
systems. The tell is what someone asks for, not how warm the message is.

---

## Feed sort drill (unscored teaching: Post / Tweak / Hold)

| OLD card | NEW card | Answer | New cue |
|---|---|---|---|
| e14_feed_lanyard (anniversary selfie, lanyard/pass) | e14t_feed_conference (conference photo, name badge with employer + job title) | tweak | crop/blur the badge |
| e14_feed_system ('buried in the new finance system') | e14t_feed_handover ('off three weeks, Adaeze covering all my live projects') | hold | absence + who's covering = when you're away and who to lean on in your name |
| e14_feed_whiteboard (team photo, whiteboard of clients/dates) | e14t_feed_lunch (team lunch, courier board through window shows building name + floor) | tweak | crop the window; it maps where the office is |
| e14_feed_leave ('two weeks off, house-sitter sorted') | e14t_feed_newnumber ('new work mobile, save the number 07xxx') | hold | work number in the open invites scam texts and pretext calls |
| e14_feed_pet (dog walk, connections only) | e14t_feed_run (charity 10k, just you + medal, connections only) | post | nothing a stranger can use |
| e14_feed_screen (desk, monitor off) | e14t_feed_casestudy (project render the firm already published, reshared) | post | already public and cleared by the firm |
| e14_feed_school (child's first day, school tagged) | e14t_feed_firstcar ('first car you owned' tag game, 'red Corsa, I remember the reg') | hold | first car is a common security-question answer |

NEW tweak/hold cues give the drill a different shape: it now leans on a leave
HANDOVER naming the cover person, a posted WORK NUMBER, a WINDOW VIEW (building
+ floor) rather than a whiteboard, and a security-question "tag game" rather than
a school tag. Balance kept: 2 post / 2 tweak / 3 hold.

---

## Privacy settings panel (unscored view-only) — one switch now has a REAL trade-off

Same five underlying facts (df_profile / df_leave / df_system / df_badge / df_pet),
reworded and reordered. `pp_discoverable` now carries a genuine cost.

OLD `pp_profile`: Set your profile and work details (employer, team, manager) to connections only
NEW `pp_discoverable`: Turn off 'let anyone find me by search' and set your employer, team and manager to connections only
  TRADE-OFF hint shown under the label: "this also hides you from the genuine
  recruiters and old colleagues trying to reach you, like the real messages in
  this inbox. Worth it if your profile is personal; leave search on if being
  found is how work finds you." (The honest tension with messages 3 and 6.)

OLD `pp_posts` -> NEW `pp_away`: Keep leave and travel dates to connections only, and hide your connections list
OLD `pp_systems` -> NEW `pp_systems`: Don't name the studio's software or suppliers in posts, and take down any reshared job advert that does
OLD `pp_photos` -> NEW `pp_background`: Check what's behind you before posting: crop out badges, screens and window views, and turn off location tags
OLD `pp_security_answer` -> NEW `pp_answers`: Keep pet names, first car, birthday and school out of public view; use a made-up security answer saved in your password manager

---

## New scenario-local tell introduced

`offsite_move` — "Pushing the chat off the platform". Chip label and skill name
declared in the twin set's `channelTells` / `flagChips` / `skillNames`, with a
per-message `factorStrings` redFlag. Modelled on the existing local tells
(`fake_profile`, `recon_request`). Used on message 4 (`e14t_fake_headhunter`).
