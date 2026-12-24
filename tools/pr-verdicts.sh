#!/usr/bin/env bash
# Prints merge-bot verdicts that are new since the last run, per PR, and for a
# named stream also the landings it was told about with a "Notify:" PR body line.
# GitHub is the record: the bot's labels and comments, and its landings feed
# issue. Nothing here needs the bot's session.
#
#   tools/pr-verdicts.sh          all streams (BE0 sweep); no landing notices
#   tools/pr-verdicts.sh MI1      only PRs whose body has "Stream: MI1", plus
#                                 landed PRs whose body has "Notify: ..., MI1"
#
# Landing notices come from the bot's pinned issue titled "Merge bot landings
# feed" (`bot-landed: B195 sha=... prs=410,411 notify=PX,MI2 engine=410 ...`
# comments by the owner or a collaborator; design in issue #431), and, for
# landings the feed does not cover, from the Notify: line of merged PRs. Each PR
# is reported once per stream. The feed's issue number is cached for a day.
#
# Prints exactly "no new verdicts" when there is nothing new.
# State: <main checkout>/tmp/handover/ac0/pr-verdicts.state.<stream|all>
# (PR number -> last seen verdict key; "N#<pr>" -> landing already reported).
# The state file is rewritten on every run, so its mtime shows when the stream
# last polled (tools/pr-sweep.sh reads that to tell an offline stream).
#
# Env (tests): PR_GH (gh binary), PR_TOOLS_ROOT (main checkout),
# PR_FEED_ISSUE (feed issue number; otherwise found by title and cached).
set -euo pipefail
# Standard-library Ruby only: drop Bundler's environment, which `bundle exec`
# (CI's node job, a bin/ wrapper) would pass to every ruby call below.
unset RUBYOPT RUBYLIB BUNDLE_GEMFILE BUNDLE_BIN_PATH BUNDLER_SETUP BUNDLER_VERSION
here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
M=${PR_TOOLS_ROOT:-$(cd "$here" && cd "$(git rev-parse --git-common-dir)/.." && pwd)}
GH=${PR_GH:-gh}
REPO=cliffe/BreakEscape
STREAM="${1:-all}"
[[ "$STREAM" =~ ^[A-Za-z0-9_-]+$ ]] || { echo "usage: $0 [stream id]" >&2; exit 2; }
DIR="$M/tmp/handover/ac0"
STATE="$DIR/pr-verdicts.state.$STREAM"
mkdir -p "$DIR"
touch "$STATE"
cd "$M"

# Most recently updated first, not newest first: a verdict or a landing always
# updates its PR, so an old PR still shows up however many were opened after it.
prs=$("$GH" pr list --repo "$REPO" --state all --limit 100 --search 'sort:updated-desc' \
  --json number,state,title,labels,body,comments,mergedAt,updatedAt)

feed='[]'
if [ "$STREAM" != all ]; then
  cache="$DIR/landings-feed.issue"
  issue="${PR_FEED_ISSUE:-}"
  [ -z "$issue" ] && [ -n "$(find "$cache" -mmin -1440 -size +0 2>/dev/null)" ] && issue=$(cat "$cache")
  if [ -z "$issue" ]; then
    issue=$("$GH" issue list --repo "$REPO" --state open --limit 20 \
      --search 'in:title "Merge bot landings feed"' --json number,title 2>/dev/null |
      ruby -rjson -e 'i = JSON.parse($stdin.read).find { |x| x["title"] == "Merge bot landings feed" }; puts i["number"] if i' \
      2>/dev/null || true)
    [[ "$issue" =~ ^[0-9]+$ ]] && echo "$issue" > "$cache"
  fi
  if [[ "$issue" =~ ^[0-9]+$ ]]; then
    since=$(date -u -d '-3 days' +%Y-%m-%dT%H:%M:%SZ)
    # ~10 trains a day: 3 days of landings fit in one page of 100.
    feed=$("$GH" api "repos/$REPO/issues/$issue/comments?since=$since&per_page=100" 2>/dev/null) ||
      { feed='[]'; rm -f "$cache"; }
  fi
fi

feedfile=$(mktemp)
trap 'rm -f "$feedfile"' EXIT
printf '%s' "$feed" > "$feedfile"

printf '%s' "$prs" | ruby -rjson -e '
  stream, state_file, feed_file = ARGV
  seen = File.readlines(state_file).map { |l| l.split("\t", 2) }.to_h { |k, v| [k, v.to_s.chomp] }
  prs = JSON.parse($stdin.read)
  out = []
  # Notify: drop ( ) and [ ] text, nested too; an unclosed bracket drops the rest.
  # Keep identical in pr-sweep.sh and pr-verdicts.sh.
  unbracket = lambda do |text|
    t = text.to_s.dup
    nil while t.gsub!(/\([^()\[\]]*\)|\[[^()\[\]]*\]/, " ")
    t.sub(/[(\[].*/, "")
  end
  notify_of = ->(body) { unbracket.(body.to_s[/^Notify:[ \t]*(.*)$/i, 1]).split(/[,\s]+/).grep(/\A[A-Za-z0-9_-]+\z/) }

  prs.each do |pr|
    s = pr["body"].to_s[/^Stream:\s*(\S+)/i, 1] || "?"
    next unless stream == "all" || s.casecmp?(stream)
    labels = pr["labels"].map { |l| l["name"] }.select { |n| n.start_with?("bot:") || n == "needs-owner" }
    bot = pr["comments"].select { |c| c["body"] =~ /\A\s*(bot-verdict:|Landed in Train)/i }.last
    first = bot ? bot["body"].lines.first.strip[0, 160] : ""
    key = [pr["state"], labels.sort.join(","), first].join("|")
    next if key == "OPEN||"            # untested so far
    next if seen[pr["number"].to_s] == key
    seen[pr["number"].to_s] = key
    out << format("#%d  %-6s %-8s [%s]  %s\n      %s", pr["number"], s, pr["state"], labels.join(","), pr["title"][0, 60], first)
  end

  if stream != "all"
    by_num = prs.to_h { |p| [p["number"], p] }
    feed = (JSON.parse(File.read(feed_file)) rescue [])
    feed = [] unless feed.is_a?(Array)
    feed.each do |c|
      next unless c.is_a?(Hash) && %w[OWNER MEMBER COLLABORATOR].include?(c["author_association"])
      line = c["body"].to_s.lines.first.to_s.strip
      next unless line.start_with?("bot-landed:")
      f = line.scan(/(\w+)=(\S+)/).to_h
      notify = f["notify"].to_s.split(",")
      next unless notify.any? { |n| n.casecmp?(stream) }
      train = line.split[1]
      sha = f["sha"].to_s[0, 10]
      engine = f["engine"].to_s.split(",").map(&:to_i)
      nums = f["prs"].to_s.split(",").map(&:to_i)
      # Name the PRs that asked for this stream when the PR list shows them.
      asked = nums.select { |n| by_num[n] && notify_of.(by_num[n]["body"]).any? { |x| x.casecmp?(stream) } }
      nums = asked unless asked.empty?
      nums.each do |n|
        next if seen.key?("N##{n}")
        seen["N##{n}"] = train
        title = by_num[n] ? by_num[n]["title"].to_s[0, 60] : ""
        eng = engine.include?(n) ? " engine" : ""
        out << format("#%d  landed in %s %s%s  %s\n      you were notified (Notify: %s)", n, train, sha, eng, title, notify.join(", "))
      end
    end
    prs.each do |pr|
      next unless pr["state"] == "MERGED"
      n = pr["number"]
      notify = notify_of.(pr["body"])
      next unless notify.any? { |x| x.casecmp?(stream) }
      next if seen.key?("N##{n}")
      seen["N##{n}"] = "pr"
      out << format("#%d  landed %s  %s\n      you were notified (Notify: %s)", n, pr["mergedAt"].to_s[0, 16], pr["title"].to_s[0, 60], notify.join(", "))
    end
  end

  File.write(state_file, seen.map { |k, v| "#{k}\t#{v}\n" }.join)
  puts(out.empty? ? "no new verdicts" : out)
' "$STREAM" "$STATE" "$feedfile"

# GitHub CI watch (added 19 Dec): the bot tests on its own suites, so a red
# GitHub CI can go unseen. Prints only when something is red.
if [ "$STREAM" = all ] && [ -x tools/ci-status.sh ]; then
  echo "--- GitHub CI"
  tools/ci-status.sh --quiet || true
fi
