# Score label findings (fix/ca-score-label)

## Two numbers
1. Debrief percentage = the triage/defend round result (scoreTriage percent: verdict points plus tells named).
   - Computed in public/break_escape/js/minigames/inbox-triage/triage-scoring.js (scoreTriage), stored as the result global
     named by mission.json "resultGlobal" (ca17: episode_e17_acceptable_use_defend_defend_percent).
   - Shown in public/break_escape/js/minigames/episode-runner/debrief-view.js: big figure (folded self-paced run, `aw-band-score`,
     ~l.484-490 old, aria-label "Score N percent") and the summary line "Round score: N%" (~l.494 old).
   - Also: per-message "Score for this message: N of 100" (triage-flags.js messageScoreLine l.319-324; used by debrief-view.js l.301
     and inbox-triage-minigame.js l.1438/1629), and the triage result card `tri-score` (inbox-triage-minigame.js l.1870, aria "Score N percent").
2. Stored mission score = completion. mission.json ca17 "scoring": "completion" -> Game#calculate_task_score
   (app/models/break_escape/game.rb:82-89) = 100 once mission_concluded_at is set, else 0. Written at game.rb:6053/6117 and
   on conclude (games_controller.rb:2590 returns score_for_client, nil when a host owns scoring; game.rb:96-110 host_owns_score?).
   Client gets it as missionScore (app/views/break_escape/games/show.html.erb:244), only for standalone games.
   Mission modes: app/models/break_escape/mission.rb:86-95.
3. Hacktivity (read only): app/views/events/_progress_cell.html.erb shows both: "Best score N%" / the donut (stored score,
   l.37-49) and a "Result N%" row plus First / Best (l.90-96, the awareness result percent, with report rate).
   BreakEscape's ScoreBreakdown (app/models/break_escape/score_breakdown.rb:225-263) builds that result from the result global;
   the 'awareness' policy there scores 100 on complete+pass, else 0 (l.231-233), so even there the stored score is not the percent.

## Fix made (learner wording only)
- debrief-view.js: exported READ_RIGHT_LABEL = "How much you read right".
  - Summary line: "Round score: N%" -> "How much you read right: N%".
  - Folded big figure: gains a label line (`aw-band-score-label`) above N%; aria-label "Score N percent" -> "How much you read right: N percent".
  - Weakest-tell count: "(caught 0 of 1)" -> "(spotted 0 of 1)" (default {counts}; scenario frames such as
    "The sign most often missed: {names} ({counts})." pick it up unchanged).
- awareness-skin.css: `.aw-band-score-label` (16px, no radius, inherits pixel font).
- Tests: test/js/social-episode-views.test.mjs (new "score label" test plus updated pins), social-episode-runner, social-d227-trims,
  social-engine-ux-batch8.

## Left unchanged, listed
- Triage result card and pre/post checks: inbox-triage-minigame.js l.1870 "tri-score" with aria "Score N percent", and the
  "Below the pass mark" line. In pre/post shells (ca_pre_*, ca_post_*, ca_annual_2027_defend) this percentage IS the graded check
  result against a pass mark, so "score" is accurate there. Pinned shells not touched.
- Per-message "Score for this message: N of 100" (triage-flags.js:323, default; no scenario overrides cardScore). It is the marks for
  one reply, shared with the pre/post cards, so left. Owner/CA0 may want "Marks for this message".
- Brief line "Right call is most of the score; naming what you noticed is the rest." (scoreLine in ca11/16/18/19/20 + defend
  scenarios; engine default inbox-triage-minigame.js:657) and ca16 "the ticks count towards your score" (ca16 l.212/403): these call
  the round's marks "the score". Not changed: they describe how marking works before play, but they still use the word.
- Voiced lines: none of the changed strings are NPC lines; no TTS affected.
- Facilitated/hidden-result runs show none of this (showScore false); unchanged.

## Owner question: should the stored score reflect accuracy?
Currently every finisher of a "completion" episode stores 100 whatever they read right (ca17 23% -> 100). Hacktivity therefore
ranks/compares completion, while the Result row shows accuracy. Options: (a) keep, completion is the stored score and the % is
formative feedback (current, now labelled); (b) store the read-right percent for episodes (changes Hacktivity pass/rank semantics,
needs a server and Hacktivity change and the awareness pass-mark policy); (c) keep completion but show the facilitator only the
Result row. Recommend (a) unless facilitators need accuracy in the grade.
