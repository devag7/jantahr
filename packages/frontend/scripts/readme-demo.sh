#!/usr/bin/env bash
# The animated tour at the top of the README (website/assets/demo.gif), made from the real product screenshots in
# public/marketing (scripts/capture-screenshots.mjs and scripts/app-screens.sh): one captioned frame per area,
# cross-faded. Re-run after re-shooting the screenshots.
#
#   scripts/readme-demo.sh
#
# Needs ImageMagick and ffmpeg (Homebrew).
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
SHOTS="$HERE/../public/marketing"
OUT="$HERE/../../../website/assets/demo.gif"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

W=1200; H=750; BG='#f5f5f7'; INK='#1d1d1f'; MUTED='#6e6e73'
FONT="/System/Library/Fonts/HelveticaNeue.ttc"; [ -f "$FONT" ] || FONT="Helvetica"

# frame <n> <title> <subtitle> <image>: caption on Parchment, then the screenshot scaled into the rest of the frame
frame() {
  magick -size ${W}x${H} "xc:$BG" \
    -font "$FONT" -fill "$INK" -pointsize 34 -gravity north -annotate +0+34 "$2" \
    -fill "$MUTED" -pointsize 20 -annotate +0+84 "$3" \
    \( "$4" -resize 1100x590 \) -gravity north -geometry +0+132 -composite "$TMP/f$1.png"
}

frame 1 "Home: what needs you today" "Pending requests, statutory deadlines and attendance at a glance" "$SHOTS/overview-1600.webp"
frame 2 "Payroll: generate, review, approve, pay" "PF, ESI, professional tax, LWF and TDS worked out for every employee" "$SHOTS/payroll-1600.webp"
frame 3 "Compliance: every due date on one calendar" "Each deadline marked filed with its challan number" "$SHOTS/compliance-1600.webp"
frame 4 "Attendance: check-in inside the office radius" "The month on a calendar, corrections approved by the manager" "$SHOTS/attendance-1600.webp"
frame 5 "Hiring: careers page to employee record" "An applicant pipeline that ends in one-step hire" "$SHOTS/recruitment-1600.webp"

# the Android app: five real screens side by side on a dark tile
magick -size 1100x590 xc:'#2a2a2c' "$TMP/phones.png"
x=27   # five 198 px screens, 14 px apart, centred in 1100 px
for s in checkin attendance leave payslips approvals; do
  magick "$SHOTS/app-$s-360.webp" -resize x440 "$TMP/p-$s.png"
  magick "$TMP/phones.png" "$TMP/p-$s.png" -geometry +$x+75 -composite "$TMP/phones.png"
  x=$((x + 212))
done
frame 6 "Android app for employees and managers" "Check in, apply for leave, open payslips, approve requests" "$TMP/phones.png"

# 2.6 s per frame, 0.5 s cross-fade, 10 fps, one shared palette; loops forever
inputs=(); for i in 1 2 3 4 5 6; do inputs+=(-loop 1 -t 3.1 -i "$TMP/f$i.png"); done
ffmpeg -nostdin -loglevel error -y "${inputs[@]}" -filter_complex "\
[0][1]xfade=transition=fade:duration=0.5:offset=2.6[a];\
[a][2]xfade=transition=fade:duration=0.5:offset=5.2[b];\
[b][3]xfade=transition=fade:duration=0.5:offset=7.8[c];\
[c][4]xfade=transition=fade:duration=0.5:offset=10.4[d];\
[d][5]xfade=transition=fade:duration=0.5:offset=13.0,fps=10,scale=960:-1:flags=lanczos,split[s0][s1];\
[s0]palettegen=max_colors=128:stats_mode=diff[p];[s1][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle" \
  -loop 0 "$OUT"
ls -l "$OUT"
