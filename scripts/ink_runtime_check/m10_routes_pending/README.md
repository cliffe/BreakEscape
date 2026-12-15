# m10 routes waiting for their slice

Drafts of the new S0 routes (PLAN 00b_S0_routes.md, "New routes", r82 up). They sit outside `m10_routes/` because
they reference knots, globals and text that S1i, S5 and S6 create, and `tools/run-ink-routes.sh` would fail them now.
Each file's first note says what it waits for. Strings marked PLACEHOLDER are to be replaced with the real text when
the slice lands; then move the file into `m10_routes/` and run it. r90 and r91 are skeletons (S6 and S5).
Promoted into m10_routes/ (S1i): r82-r89, r92, r93. Still pending: r90a/b (S6) and r91a/b (S5).
