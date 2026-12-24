#!/usr/bin/env bash
# Signs in to a test build of the app on an emulator and walks the main screens, as an employee and as a manager,
# saving a screenshot and the screen's text for each (android-smoke.yml uploads ./journey). The build talks to the
# CI runner's own API and GoTrue test double (10.0.2.2 is the host as seen from the emulator) with the demo seed's
# accounts, never to production. Fails on a crash or when a screen does not show what it should.
set -u
APK="$1"
PKG=com.devshipit.jantahr
OUT=journey
mkdir -p "$OUT"
fail=0
# the dark and large-text pass below changes emulator settings; put them back however the run ends
trap 'adb shell cmd uimode night no >/dev/null 2>&1; adb shell settings put system font_scale 1.0 >/dev/null 2>&1' EXIT

dump() { adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1; adb exec-out cat /sdcard/ui.xml; }
# taps the first element whose attributes contain $1 (for example 'text="Leave"' or 'content-desc="Work email"')
tap() {
  local b; b=$(dump | tr '>' '\n' | grep -F "$1" | grep -o 'bounds="[^"]*"' | head -1)
  if [ -z "$b" ]; then echo "  could not find $1"; return 1; fi
  [ -n "${JOURNEY_VERBOSE:-}" ] && echo "      tap $1 at $b"
  read -r x1 y1 x2 y2 <<< "$(printf '%s' "$b" | grep -oE '[0-9]+' | tr '\n' ' ')"
  adb shell input tap $(( (x1 + x2) / 2 )) $(( (y1 + y2) / 2 ))
}
# taps a bottom tab: the last element whose attributes contain $1, because cards above the tab bar can carry the same
# words (Home lists "Leave Policy" under Policies to read, which 'content-desc="Leave' would otherwise hit first)
tab() {
  local b; b=$(dump | tr '>' '\n' | grep -F "$1" | grep -o 'bounds="[^"]*"' | tail -1)
  if [ -z "$b" ]; then echo "  could not find tab $1"; return 1; fi
  read -r x1 y1 x2 y2 <<< "$(printf '%s' "$b" | grep -oE '[0-9]+' | tr '\n' ' ')"
  adb shell input tap $(( (x1 + x2) / 2 )) $(( (y1 + y2) / 2 ))
}
shot() {
  sleep "${2:-3}"
  adb exec-out screencap -p > "$OUT/$1.png"
  dump > "$OUT/$1.xml"
  grep -o 'text="[^"]\+"' "$OUT/$1.xml" | sed 's/text="//; s/"$//' > "$OUT/$1.txt"
}
expect() { # $1 screen, $2 text that must be on it
  if grep -qF "$2" "$OUT/$1.txt"; then echo "ok    $1 shows \"$2\""; else
    echo "::error::$1 does not show \"$2\""; fail=1
    # what the screen did show, so a failure can be read from the log alone
    echo "      $1 shows instead:"; head -25 "$OUT/$1.txt" | sed 's/^/        /'
    grep -o 'content-desc="[^"]\+"' "$OUT/$1.xml" | head -15 | sed 's/^/        /'
  fi
}
absent() { # $1 screen, $2 text or content-desc fragment that must NOT be on it
  if grep -qF "$2" "$OUT/$1.xml"; then echo "::error::$1 still shows \"$2\""; fail=1; else echo "ok    $1 hides \"$2\""; fi
}
type_into() { tap "content-desc=\"$1\"" && sleep 0.5 && adb shell input text "$2"; }
sign_in() {
  adb shell am force-stop "$PKG"; adb shell pm clear "$PKG" >/dev/null
  adb shell am start -W -n "$PKG/.MainActivity" >/dev/null
  sleep 8
  # the sign-in screen once, before typing (its status bar icons should be light on cobalt)
  [ -n "${SIGNIN_SHOT:-}" ] || { shot signin 0; SIGNIN_SHOT=1; }
  type_into "Work email" "$1"
  type_into "Password" "$2"
  adb shell input keyevent KEYCODE_BACK   # close the keyboard
  sleep 1; tap 'content-desc="Sign in"' || tap 'text="Sign in"'
}

adb install -r "$APK" >/dev/null
adb logcat -c
# a clean status bar for the screenshots (Android's demo mode: fixed time, full battery and signal, no notifications)
adb shell settings put global sysui_demo_allowed 1
demo() { adb shell am broadcast -a com.android.systemui.demo -e command "$@" >/dev/null; }
demo enter; demo clock -e hhmm 0941; demo battery -e level 100 -e plugged false; demo network -e wifi show -e level 4
demo network -e mobile show -e datatype none -e level 4; demo notifications -e visible false

echo "--- employee"
sign_in employee@jantahr.com Demo@1234
shot employee-home 10;            expect employee-home "Check in"; expect employee-home "LEAVE LEFT"
# the notifications card: "Turn on" brings Android's permission prompt (this build has no Firebase, so no token)
tap 'text="Turn on"' && sleep 2 && { tap 'text="Allow"' || true; }; shot employee-push 3
# bottom-bar items carry their label as content-desc (More's adds the badge: "More, 14 new notifications")
tap 'content-desc="Attendance'; shot employee-attendance; expect employee-attendance "Present"
tap 'content-desc="Leave'; shot employee-leave;      expect employee-leave "Apply for leave"
tap 'text="Apply for leave"'; shot employee-apply-leave; expect employee-apply-leave "DATES"
adb shell input keyevent KEYCODE_BACK; sleep 1
tap 'content-desc="Payslips'; shot employee-payslips;   expect employee-payslips "Sep 2026"
tap 'text="Sep 2026"'; shot employee-payslip;    expect employee-payslip "Take-home for"
adb shell input keyevent KEYCODE_BACK; sleep 1
tap 'content-desc="More'; shot employee-more;       expect employee-more "Vikram Singh"
tap 'text="Notifications"'; shot employee-notifications
adb shell input keyevent KEYCODE_BACK; sleep 1
tap 'text="People"'; shot employee-people;     expect employee-people "people"
# Enter submits the search, which also closes the keyboard (a Back press would leave the screen if no keyboard showed)
type_into "Search people" "priya" && adb shell input keyevent KEYCODE_ENTER; shot employee-people-search 2; expect employee-people-search "Priya Nair"
tap 'text="Priya Nair"'; shot employee-person;    expect employee-person "Reports to"; expect employee-person "Work email"
adb shell input keyevent KEYCODE_BACK; sleep 1; adb shell input keyevent KEYCODE_BACK; sleep 1
# goals and reviews, read only (a goal written here would land in the manager's Approvals the next section uses)
tap 'text="Goals and reviews"'; shot employee-goals 4; expect employee-goals "Ship payroll integrations"; expect employee-goals "Waiting for approval"
tap 'text="Annual Review'; shot employee-review;  expect employee-review "Final rating"; absent employee-review "Salary"
adb shell input keyevent KEYCODE_BACK; sleep 1; adb shell input keyevent KEYCODE_BACK; sleep 1
tap 'content-desc="Home'; shot employee-home-again 2

echo "--- manager"
sign_in manager@jantahr.com Demo@1234
shot manager-home 10;      expect manager-home "waiting for you"
tap 'content-desc="More'; shot manager-more;        expect manager-more "Approvals"
tap 'text="Approvals"';    shot manager-approvals;   expect manager-approvals "Approve"
tap 'text="Reject"';       shot manager-reject-sheet 2; expect manager-reject-sheet "Reject this request?"
adb shell input keyevent KEYCODE_BACK; sleep 1
adb shell input keyevent KEYCODE_BACK; sleep 1
tap 'text="My team"';      shot manager-team;        expect manager-team "in today"

echo "--- modules switched off (Settings > Modules on the web)"
# the admin switches modules through the runner's own API and GoTrue test double, as the web page does
ADMIN=$(curl -s -X POST "http://localhost:9999/auth/v1/token?grant_type=password" -H "apikey: anon-local" -H "Content-Type: application/json" \
  -d '{"email":"admin@jantahr.com","password":"Admin@123"}' | sed -n 's/.*"access_token":"\([^"]*\)".*/\1/p')
modules() { curl -s -o /dev/null -w "%{http_code}" -X PUT http://localhost:3002/company/modules -H "Authorization: Bearer $ADMIN" -H "Content-Type: application/json" -d "{\"disabled\":$1}"; }
sign_in employee@jantahr.com Demo@1234
sleep 10; tap 'content-desc="Attendance'; shot modules-before 3; expect modules-before "Present"
# switched off while the employee has Attendance open: the next refresh is refused, and the screen says why
code=$(modules '["attendance","payroll"]'); [ "$code" = 200 ] && echo "ok    attendance and payroll switched off" || { echo "::error::switching modules off answered $code"; fail=1; }
# the refresh is refused (MODULE_OFF), the switches are re-read, the open tab disappears and the app lands on Home
adb shell input swipe 540 700 540 1700 400; shot modules-open-tab 6; expect modules-open-tab "LEAVE LEFT"
absent modules-open-tab 'content-desc="Attendance'; absent modules-open-tab "take-home"
# a fresh start: no Attendance or Payslips tab, no check-in card, no payslip shortcut
sign_in employee@jantahr.com Demo@1234
shot modules-off-home 10; expect modules-off-home "LEAVE LEFT"; absent modules-off-home "Check in"; absent modules-off-home 'content-desc="Attendance'; absent modules-off-home 'content-desc="Payslips'; absent modules-off-home "take-home"
tab 'content-desc="Leave'; shot modules-off-leave; expect modules-off-leave "Apply for leave"
tab 'content-desc="More'; tap 'text="Notifications"'; shot modules-off-notifications 3
code=$(modules '[]'); [ "$code" = 200 ] && echo "ok    modules switched back on" || { echo "::error::switching modules on answered $code"; fail=1; }
sign_in employee@jantahr.com Demo@1234
shot modules-on-home 10; expect modules-on-home "Check in"
tap 'content-desc="Payslips'; shot modules-on-payslips; expect modules-on-payslips "Sep 2026"

echo "--- dark mode and large text"
# a few key screens only: this job runs on every push to main
adb shell cmd uimode night yes >/dev/null; sleep 3
tap 'content-desc="Home'; shot dark-home 3;   expect dark-home "Check in"
tab 'content-desc="Leave'; shot dark-leave;   expect dark-leave "Apply for leave"
tap 'content-desc="More'; tap 'text="People"'; shot dark-people; expect dark-people "people"
adb shell input keyevent KEYCODE_BACK; sleep 1
tap 'text="Goals and reviews"'; shot dark-goals 4; expect dark-goals "Ship payroll integrations"
adb shell input keyevent KEYCODE_BACK; sleep 1
# most people open the app already in dark mode: a cold start, where the status bar must have light icons too
adb shell am force-stop "$PKG"; adb shell am start -W -n "$PKG/.MainActivity" >/dev/null; shot dark-cold-home 8; expect dark-cold-home "Check in"
adb shell cmd uimode night no >/dev/null
adb shell settings put system font_scale 1.6; sleep 3
tap 'content-desc="Home'; shot large-text-home 3; expect large-text-home "Check in"
tap 'content-desc="More'; shot large-text-more;   expect large-text-more "People"
adb shell settings put system font_scale 1.0

adb logcat -d > "$OUT/logcat.txt"
if grep -q "FATAL EXCEPTION" "$OUT/logcat.txt" && grep -q "Process: $PKG" "$OUT/logcat.txt"; then echo "::error::The app crashed"; grep -A25 "FATAL EXCEPTION" "$OUT/logcat.txt" | head -40; fail=1; fi
grep -E "ReactNativeJS.*(Error|Warning)" "$OUT/logcat.txt" | head -20 || true
exit $fail
