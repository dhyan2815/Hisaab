#!/usr/bin/env bash
# Runs one tester (android or ios), then copies the PDFs the app made on that phone into the report:
# most emulators have no PDF viewer, so the tester can't look inside them.
set -uo pipefail
bash "scripts/$1/run_agent.sh"
code=$?
out="results/$PERSONA/pdf"
mkdir -p "$out"
if [ "$1" = android ]; then
  adb logcat -b main,system,crash -d -t 8000 > "results/$PERSONA/logcat.txt" 2>&1 # test data only; names what crashed or hung
  adb root > /dev/null 2>&1; sleep 3; adb wait-for-device
  adb exec-out "cd /data/data/$APP_ID/cache && tar cf - *.pdf" 2> /dev/null | tar xf - -C "$out" 2> /dev/null
else
  data=$(xcrun simctl get_app_container "$UDID" "$APP_ID" data) && cp "$data"/Library/Caches/*.pdf "$out/" 2> /dev/null
fi
echo "PDFs saved: $(find "$out" -name '*.pdf' | wc -l)"
exit "$code"
