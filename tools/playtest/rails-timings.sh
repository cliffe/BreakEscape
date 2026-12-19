#!/usr/bin/env bash
# Per-file Rails test time from a verbose run (`bin/rails test -v`): prints "seconds<TAB>file", slowest
# first. Each test line reads "Some::ClassTest#test_name = 0.12 s = ."; the seconds are summed per class,
# and each class is matched to the test file that declares it (by its last name segment). A class no file
# declares is printed under its own name. With parallel workers the sum is CPU-side test time, not wall.
#   tools/playtest/rails-timings.sh <rails.txt>     (run from the worktree root)
set -uo pipefail
[ "$#" -eq 1 ] || { echo "usage: $0 <verbose rails output>" >&2; exit 2; }
idx="$(grep -rHoE '^\s*class\s+[A-Za-z0-9_:]+' test --include='*_test.rb' 2>/dev/null \
  | sed -E 's/:\s*class\s+/\t/; s/\t.*::/\t/')"
awk -F'\t' -v idx="$idx" '
  BEGIN { n = split(idx, rows, "\n"); for (i = 1; i <= n; i++) { split(rows[i], c, "\t"); if (c[2] != "" && !(c[2] in file)) file[c[2]] = c[1] } }
  match($0, /^[A-Za-z0-9_:]+#[^ ]+ = [0-9.]+ s = /) {
    split($0, a, "#"); cls = a[1]; sub(/.*::/, "", cls)
    s = $0; sub(/^[^ ]+ = /, "", s); sub(/ s = .*/, "", s)
    key = (cls in file) ? file[cls] : cls; t[key] += s
  }
  END { for (k in t) printf "%.2f\t%s\n", t[k], k }
' "$1" | sort -t"$(printf '\t')" -k1,1nr -k2,2
