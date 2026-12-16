#!/usr/bin/env bash
# Walks the iPhone app on a booted simulator with Maestro: signs in as the demo employee and manager (the build
# talks to this machine's own API and demo seed, never production) and keeps a screenshot of each screen in
# $OUT. One flow per screen, so one failure does not hide the rest. Usage: run.sh <simulator udid> <out dir>
set -u
DEVICE="$1"; OUT="$2"; HERE="$(cd "$(dirname "$0")" && pwd)"
mkdir -p "$OUT"; cd "$OUT" || exit 1
fail=0
flow() { # $1 flow file, then KEY=VALUE pairs
  local f="$1"; shift
  local args=(); for kv in "$@"; do args+=(-e "$kv"); done
  echo "--- $f $*"
  # up to three tries, each capped at 8 minutes: on a cold runner Maestro's driver can hang at the first app launch
  # with no error, and without a cap that one hang used up the whole job
  local ok=1 try
  for try in 1 2 3; do
    if perl -e 'alarm shift; exec @ARGV' 480 maestro --device "$DEVICE" test ${args[@]+"${args[@]}"} "$HERE/$f" > "$OUT/maestro-last.log" 2>&1; then ok=0; fi
    cat "$OUT/maestro-last.log" >> "$OUT/maestro.log"
    [ "$ok" = 0 ] && break
    echo "try $try of $f failed"; tail -8 "$OUT/maestro-last.log"
  done
  if [ "$ok" != 0 ]; then echo "::error::iPhone journey: $f $* failed"; fail=1; fi
  return $ok
}
item() { flow more-item.yaml "ITEM=$1" "NAME=$2" "EXPECT=$3"; }

xcrun simctl ui "$DEVICE" appearance light
# every later flow needs this sign-in: without it they would each wait out their timeouts for nothing
flow sign-in.yaml EMAIL=employee@jantahr.com NAME=employee || { find "$HOME/.maestro/tests" -path '*takeScreenshot*' -name '*.png' -exec cp {} "$OUT/" \; 2>/dev/null; cp -R "$HOME/.maestro/tests" "$OUT/maestro-debug" 2>/dev/null; exit 1; }
flow tabs.yaml NAME=employee
item "Notifications" employee-notifications "NEW|EARLIER|TODAY|No notifications"
item "People" employee-people "[0-9]+ people"
item "Goals and reviews" employee-goals "YOUR GOALS"
item "Expenses" employee-expenses ".*New claim.*"
item "Policies" employee-policies ".*to read.*|.*Read all.*"
item "Holidays" employee-holidays "20[0-9][0-9]|No holidays listed"
item "Settings" employee-settings "SECURITY"

flow sign-in.yaml EMAIL=manager@jantahr.com NAME=manager
item "Approvals" manager-approvals ".*Approve.*|All caught up"
item "My team" manager-team "TODAY|YOUR TEAM"

xcrun simctl ui "$DEVICE" appearance dark
flow tabs.yaml NAME=dark
item "People" dark-people "[0-9]+ people"
item "Approvals" dark-approvals ".*Approve.*|All caught up"
xcrun simctl ui "$DEVICE" appearance light

# Maestro keeps its screenshots under ~/.maestro/tests/<run>/<flow>/takeScreenshot: bring them here, flat
find "$HOME/.maestro/tests" -path '*takeScreenshot*' -name '*.png' -exec cp {} "$OUT/" \; 2>/dev/null
[ "$fail" = 1 ] && cp -R "$HOME/.maestro/tests" "$OUT/maestro-debug" 2>/dev/null
rm -f "$OUT/maestro-last.log"
ls "$OUT"
exit $fail
