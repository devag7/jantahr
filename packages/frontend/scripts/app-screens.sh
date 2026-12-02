#!/usr/bin/env bash
# The Android app screens on the home page ("On the phone" section, components/marketing/shots.ts), made from the
# real 1080x2400 emulator screenshots the "Android app on an emulator" workflow saves in its `android-journey`
# artifact (packages/mobile/scripts/journey.sh signs in as the demo employee and manager and walks every screen).
#
#   scripts/app-screens.sh [run-id]
#
# Default run: 44689063917 (main at 2790ba9, 20 Nov 2026; packages/mobile has not changed since). Writes a 720 px
# original and a 360 px copy of each screen as WebP into public/marketing. Needs gh, ImageMagick and cwebp (Homebrew).
set -euo pipefail

RUN="${1:-44689063917}"
OUT="$(cd "$(dirname "$0")/.." && pwd)/public/marketing"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

gh run download "$RUN" -R devag7/jantahr -n android-journey -D "$TMP"

# public name : journey screenshot
for pair in app-checkin:employee-home app-attendance:employee-attendance app-leave:employee-leave \
            app-payslips:employee-payslips app-approvals:manager-approvals; do
  name="${pair%%:*}"; src="$TMP/${pair#*:}.png"
  for w in 720 360; do
    magick "$src" -resize "${w}x" -strip "$TMP/$name-$w.png"
    dest="$OUT/$name-$w.webp"; [ "$w" = 720 ] && dest="$OUT/$name.webp"
    cwebp -quiet -q 82 -m 6 "$TMP/$name-$w.png" -o "$dest"
  done
done
ls -l "$OUT"/app-*.webp
