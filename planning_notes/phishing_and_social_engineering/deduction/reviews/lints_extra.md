# Lint and schema items collected by the orchestrator (for the lint fixer, beside lints_R1.md)

Each is a finding against the validator or schema found while building fixtures or docs. Severity is the orchestrator's.

| # | Sev | Item | Source | Fix |
|---|---|---|---|---|
| X1 | major | `social.deduction.verdicts.when` has no default and is not required. The runtime treats absent as `anytime` (`deduction-runtime.js:130`), the server acts only on the literal (`deduction_case.rb:344`): browser and server diverge silently | X2_R1 N1 | Make `when` required: schema `required` + a DL1 error; update the good/ fixtures and any case missing it |
| X2 | major | `socialDeductionActions` schema types `remove_item.item` as an object, but the action takes an item id string | K-C data (`scenario-schema.json:1208`) | Type it as a string (check apply-actions.js and deduction_case.rb for the accepted shape) |
| X3 | major | DL12 reads `closeHint` under `verdicts` (`deduction.rb:2800`); plan §4.1, the schema and the board keep it at the deduction level | K-C data | Read it where the schema puts it; test both |
| X4 | minor | DL32 flags a shared phrase on stopwords ("the"): "has left the network" twice | K-C data | Skip stopwords in DL32's phrase/term matching; test |
| X5 | minor | Engine-wide "unknown field `at`/`cost`" warnings on deduction action lists | K-C data | Allow `at` and `cost` on actions inside deduction lists in the schema (they belong to the runtime, §5.4) |
| X6 | major | `validate_cracking.rb` R2-4 false positive on a deduction cell with two declared routes | K-B data | Being fixed by its own agent (commit "validate_cracking R2-4 skips deduction cells") |
| X7 | minor | Unknown-field warnings: `commandBoard` on a log object, `reason` on `fail_mission` (fixtures D and strict/) | K-D data | Teach the validator field lists these keys (check where they are read) |
| X8 | major | `validate_social/osint.rb:361` "granted by nothing" (14 errors on fixture A, which has an OSINT site) does not see deduction routes (`social.deduction` cells granted by triggers/ink/routes) | K-A data | Count deduction routes as sources for cell facts in that check, deduction scenarios only (invariant 6); test |
| X9 | minor | `scripts/ink_runtime_check/dialoguelint.mjs:1090-1099` labels some person NPCs as phone characters (fixture B Haddad, fixture D steward), so the 25-word phone cap applies wrongly | K-B ink, K-D ink | Fix the phone/person detection (engine-wide tool: corpus dialoguelint ERROR/WARN counts must not change for shipped missions); test |
