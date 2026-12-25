#!/bin/bash
export BREAK_ESCAPE_STANDALONE=true

# before stopping anything: test runs wipe the test databases, so no server may use one
if [ "${RAILS_ENV:-${RACK_ENV:-development}}" = test ] || [[ "${DATABASE_URL:-}" == *break_escape_test* ]]; then
  echo "Not starting: RAILS_ENV or DATABASE_URL points at a test database, and test runs wipe those. Unset it." >&2; exit 2
fi
# stop only the server on :3000; other sessions run their own servers on other ports
fuser -k -TERM 3000/tcp 2>/dev/null; sleep 1
# start the server
bundle exec rails server -b 0.0.0.0 -p 3000 2>&1 &
