#!/usr/bin/env bash
# Lists, per mission, the grading finding ids closed by PRs landed on main
# since a given commit (PX's grading convention, 21 Dec).
#
#   tools/closes-tally.sh <since-ref> [<until-ref>]     (until defaults to origin/main)
#
# A PR body names what it closes on one or more lines:
#   Closes: m09 m2 t4             mission m09, findings m2 and t4
#   Closes: m09 m2; m10 b1        several missions on one line, split by ";"
# The first word of each group is the mission, the rest are finding ids
# (commas between ids are fine). A group starting with "#" is GitHub's own
# "Closes #12" and is ignored.
# Landed PRs are read from the merge commits between the refs ("Train B193:
# merge #419" and "(#419)" subjects), so only what reached main counts.
#
# Output, one line per mission, ids in order, each with the PR that closed it:
#   m09  m2 #410, t4 #412
#
# Env (tests): PR_GH (gh binary).
set -euo pipefail
# Standard-library Ruby only: drop Bundler's environment, which `bundle exec`
# (CI's node job, a bin/ wrapper) would pass to every ruby call below.
unset RUBYOPT RUBYLIB BUNDLE_GEMFILE BUNDLE_BIN_PATH BUNDLER_SETUP BUNDLER_VERSION
GH=${PR_GH:-gh}
REPO=cliffe/BreakEscape
since="${1:-}"; until="${2:-origin/main}"
[ -n "$since" ] || { echo "usage: $0 <since-ref> [<until-ref>]" >&2; exit 2; }
git rev-parse -q --verify "$since^{commit}" >/dev/null || { echo "unknown ref: $since" >&2; exit 2; }
git rev-parse -q --verify "$until^{commit}" >/dev/null || { echo "unknown ref: $until" >&2; exit 2; }

# Bot merges ("merge #N") count wherever they sit, octopus trains included;
# squash subjects ("(#N)") only on main's own line, so a PR branch's commit
# that mentions another PR does not count as a landing.
nums=$( { git log --merges --format=%s "$since..$until" | grep -oE 'merge #[0-9]+'
          git log --first-parent --no-merges --format=%s "$since..$until" | grep -oE '\(#[0-9]+\)'
        } | grep -oE '[0-9]+' | sort -un || true)
[ -n "$nums" ] || { echo "no landed PRs in $since..$until"; exit 0; }

# PR JSON goes through files: one argv string is capped at 128 KB.
bodies=$(mktemp)
trap 'rm -f "$bodies"' EXIT
"$GH" pr list --repo "$REPO" --state merged --limit 200 --json number,body > "$bodies"
missing=$(ruby -rjson -e 'have = JSON.parse(File.read(ARGV[0])).map { |p| p["number"] }; puts(ARGV[1].split.map(&:to_i) - have)' "$bodies" "$nums")
for n in $missing; do
  one=$("$GH" pr view "$n" --repo "$REPO" --json number,body 2>/dev/null) || continue
  printf '%s' "$one" | ruby -rjson -e 'f = ARGV[0]; File.write(f, JSON.generate(JSON.parse(File.read(f)) << JSON.parse($stdin.read)))' "$bodies"
done

ruby -rjson -e '
  want = ARGV[1].split.map(&:to_i)
  tally = Hash.new { |h, k| h[k] = {} }
  JSON.parse(File.read(ARGV[0])).select { |p| want.include?(p["number"]) }.sort_by { |p| p["number"] }.each do |p|
    p["body"].to_s.scan(/^Closes:[ \t]*(.*)$/i).flatten.each do |line|
      line.split(";").each do |group|
        mission, *ids = group.split(/[\s,]+/).reject(&:empty?)
        next if mission.nil? || ids.empty? || mission.start_with?("#")
        ids.each { |id| tally[mission.downcase][id.downcase] ||= p["number"] }
      end
    end
  end
  if tally.empty?
    puts "no Closes: lines in #{want.size} landed PR(s)"
  else
    nat = ->(s) { s.scan(/\d+|\D+/).map { |x| x =~ /\d/ ? [0, x.to_i] : [1, x] } }
    tally.sort_by { |m, _| nat.(m) }.each do |m, ids|
      puts "#{m}  " + ids.sort_by { |id, _| nat.(id) }.map { |id, n| "#{id} ##{n}" }.join(", ")
    end
  end
' "$bodies" "$nums"
