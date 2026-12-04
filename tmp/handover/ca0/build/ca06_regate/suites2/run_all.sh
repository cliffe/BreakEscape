#!/bin/bash
cd /home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca06-regate
L=tmp/handover/ca0/build/ca06_regate/suites2
export BUNDLE_PATH=/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/vendor/bundle
RV=$(cat .ruby-version)
RBENV_VERSION=$RV bin/test-js > $L/test_js.log 2>&1; echo "exit=$?" >> $L/test_js.log
flock /home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/tmp/tests.lock env BUNDLE_PATH=$BUNDLE_PATH RBENV_VERSION=$RV BE_TEST_WORKERS=8 bin/rails test > $L/rails_test.log 2>&1; echo "exit=$?" >> $L/rails_test.log
ruby tools/check_mapping_index_drift.rb main > $L/mapping_drift.log 2>&1; echo "exit=$?" >> $L/mapping_drift.log
python3 -I planning_notes/phishing_and_social_engineering/awareness/test_proof5.py > $L/test_proof5.log 2>&1; echo "exit=$?" >> $L/test_proof5.log
echo DONE > $L/ALL_DONE
