#!/bin/bash
# Filter for a bootstrap reply: pipe cmd.sh's output through it instead of discarding it.
#
#   tools/playtest/cmd.sh "$GID" '{"cmd":"bootstrap",...}' 120 | tools/playtest/bootstrap-check.sh
#
# bootstrap leaves a deduction or doom confirm ("Go below", "Not yet", "Fight", "Keep going") to the player
# and returns settled:false with confirmPending:{text,buttons}. A route that dropped the reply carried on
# against a blocked game. This prints a loud line on stderr and exits 3 when confirmPending is present, so a
# route under `set -e -o pipefail` stops and any other route at least logs it. Otherwise it prints nothing and
# exits 0 (the reply is still discarded, as before). BOOTSTRAP_CHECK_ECHO=1 also echoes the reply on stdout.
reply=$(cat)
[ "${BOOTSTRAP_CHECK_ECHO:-0}" = 1 ] && printf '%s\n' "$reply"
if printf '%s' "$reply" | grep -q '"confirmPending":[[:space:]]*{'; then
  detail=$(printf '%s' "$reply" | grep -o '"confirmPending":[[:space:]]*{[^}]*}' | head -n1 | cut -c1-300)
  echo "BOOTSTRAP BLOCKED: settled:false, a game confirm is waiting. Answer it with dismiss {label} or bootstrap leaveConfirms:false. $detail" >&2
  exit 3
fi
exit 0
