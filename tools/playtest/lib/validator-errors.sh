# Which lines of scripts/validate_scenario.rb's output fail a scenario. Sourced by tools/pre-pr.sh and
# tools/playtest/train-check.sh (the merge bot), so the two cannot disagree about what is an error.
# The validator's exit code does not show dialogue-lint errors: count the lines.
# Each function takes the output files and prints the matching lines; it prints nothing when there are none.

# Dialogue-lint errors: "  ERROR <rule> ..." (indented, no cross mark). Any of them fails.
dialogue_lint_error_lines() { cat -- "$@" | grep -aE '^ +ERROR ' || true; }

# The validator's own errors. Those marked "(known:" are reported, not failed.
validator_known_error_lines() { cat -- "$@" | grep -a '❌ ERROR' | grep -a '(known:' || true; }
validator_unknown_error_lines() { cat -- "$@" | grep -a '❌ ERROR' | grep -av '(known:' || true; }
