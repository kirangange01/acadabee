#!/bin/bash
# Runs every check against the site folder (default: ../../site, or AB_ROOT=<folder>).
# AB_BANNED="name1,name2" must hold the family names the privacy check looks for; they are never written in these files.
# AB_OLD=<folder with the previous live version> is needed by the upgrade test (default: ../../site-old).
cd "$(dirname "$0")"; fail=0
ROOT="${AB_ROOT:-$(cd ../.. && pwd)/site}"
python3 ../stamp.py "$ROOT" --check || fail=1
for t in t_static.js t_smoke.js t_week.js t_sound.js t_sound_wave.js t_match.js t_offline.js t_install.js t_small.js t_ask.js t_bonus.js t_marks.js t_studio.js t_upgrade.js; do
  [ -f "$t" ] || continue
  out=$(timeout 420 node "$t" 2>&1); code=$?
  echo "$out" | grep -E "^(PASSED|FAILED)|FAIL " ; [ $code -ne 0 ] && { fail=1; echo "   ($t exit $code)"; echo "$out" | tail -5; }
done
[ $fail -eq 0 ] && echo "ALL CHECKS PASSED" || echo "SOME CHECKS FAILED"; exit $fail
