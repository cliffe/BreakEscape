#!/bin/bash
export BREAK_ESCAPE_STANDALONE=true

# stop only the server on :3000; other sessions run their own servers on other ports
fuser -k -TERM 3000/tcp 2>/dev/null; sleep 1
# start the server
bundle exec rails server -b 0.0.0.0 -p 3000 2>&1 &
