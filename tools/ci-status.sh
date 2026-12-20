#!/usr/bin/env bash
# ci-status.sh: report GitHub Actions CI failures for main and open PRs.
#
# The merge bot tests on its own suites, so a red GitHub CI can go unseen.
# Run this from the PR sweep. It prints:
#   - main: latest completed run, and when red the first red commit since the
#     last green one plus the failing jobs and test files;
#   - each open PR whose latest completed run failed, with its failing test
#     files, marked "(also red on main)" when main fails the same files.
#
# Usage: tools/ci-status.sh [--quiet]   (--quiet: print nothing when all green)
# Exit: 0 main green, 1 main red, 2 usage or gh error.
# Env: CI_STATUS_REPO (default: gh's current repo), CI_STATUS_GH (default: gh).
set -uo pipefail

GH=${CI_STATUS_GH:-gh}
REPO_ARGS=()
[ -n "${CI_STATUS_REPO:-}" ] && REPO_ARGS=(--repo "$CI_STATUS_REPO")
QUIET=0
case "${1:-}" in
  --quiet) QUIET=1 ;;
  "") ;;
  *) echo "usage: $0 [--quiet]" >&2; exit 2 ;;
esac

command -v jq >/dev/null 2>&1 || { echo "ci-status: jq is required" >&2; exit 2; }

out=()
say() { out+=("$*"); }

# Failing jobs and test files of one run id, as "job: file, file".
failures() {
  local id=$1 jobs files
  jobs=$("$GH" run view "$id" "${REPO_ARGS[@]}" --json jobs 2>/dev/null \
    | jq -r '[.jobs[]|select(.conclusion=="failure")|.name]|join(", ")' 2>/dev/null)
  files=$("$GH" run view "$id" "${REPO_ARGS[@]}" --log-failed 2>/dev/null \
    | grep -oE '(=== FAILED: [^ ]+|FAIL  [^ ]+\.test\.[a-z]+|rspec \./[^ ]+|[0-9]+\) [A-Za-z:]+Test#?[^ ]*|Failure:.{0,80})' \
    | sed -E 's/^=== FAILED: //; s/^FAIL  //' | sort -u | head -15 | paste -sd' ' -)
  printf '%s | %s' "${jobs:-?}" "${files:-see log}"
}

runs=$("$GH" run list "${REPO_ARGS[@]}" --branch main --limit 40 \
  --json databaseId,conclusion,status,headSha,createdAt 2>/dev/null) || {
  echo "ci-status: gh run list failed" >&2; exit 2; }

latest=$(jq -r '[.[]|select(.status=="completed")][0] // empty
  | "\(.databaseId) \(.conclusion) \(.headSha[0:10]) \(.createdAt)"' <<<"$runs")
main_red=0
main_files=""
if [ -z "$latest" ]; then
  say "main: no completed CI run in the last 40"
else
  read -r id concl sha at <<<"$latest"
  if [ "$concl" = success ]; then
    [ $QUIET = 0 ] && say "main: green at $sha ($at)"
  else
    main_red=1
    first_red=$(jq -r '[.[]|select(.status=="completed")]
      | (map(.conclusion=="success")|index(true)) as $g
      | (if $g == null then . else .[0:$g] end) | last
      | "\(.headSha[0:10]) \(.createdAt)"' <<<"$runs")
      nred=$(jq '[.[]|select(.status=="completed")]
      | (map(.conclusion=="success")|index(true)) // length' <<<"$runs")
    f=$(failures "$id")
    main_files=${f#*| }
    say "main: RED ($concl) at $sha ($at); red for $nred run(s) since first red $first_red"
    say "  failing: $f"
    say "  run: $("$GH" run view "$id" "${REPO_ARGS[@]}" --json url 2>/dev/null | jq -r .url 2>/dev/null)"
  fi
fi

prs=$("$GH" pr list "${REPO_ARGS[@]}" --state open --author @me \
  --json number,headRefName,isDraft,title 2>/dev/null) || prs='[]'
while IFS=$'\t' read -r num branch draft title; do
  [ -z "$num" ] && continue
  r=$("$GH" run list "${REPO_ARGS[@]}" --branch "$branch" --limit 5 \
    --json databaseId,conclusion,status,headSha 2>/dev/null \
    | jq -r '[.[]|select(.status=="completed")][0] // empty
      | "\(.databaseId) \(.conclusion) \(.headSha[0:10])"')
  [ -z "$r" ] && continue
  read -r id concl sha <<<"$r"
  [ "$concl" = success ] && continue
  f=$(failures "$id")
  files=${f#*| }
  tag=""
  if [ -n "$main_files" ]; then
    tag=" (also red on main)"
    for x in $files; do case " $main_files " in *" $x "*) ;; *) tag=" (NEW vs main)";; esac; done
  fi
  d=""; [ "$draft" = true ] && d=" draft"
  say "#$num$d $sha: $concl$tag: $f"
done < <(jq -r '.[]|[.number,.headRefName,.isDraft,.title]|@tsv' <<<"$prs")

if [ ${#out[@]} -gt 0 ]; then printf '%s\n' "${out[@]}"; fi
exit $main_red
