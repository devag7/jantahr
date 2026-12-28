# JantaHR in 40 seconds (small-business demo)

A 42-second walk-through for an owner of a small Indian business: payroll with PF, ESI, PT and TDS, payslips on the
phone, check-in and leave, the compliance calendar, the free payroll limit and free setup. Built 28 Dec 2026 from the
real screens of the seeded demo company (dummy data only) that `packages/video/public` and
`packages/frontend/public/marketing` already hold.

| Output | Where |
|---|---|
| 1280x720 web copy, poster and captions | `packages/frontend/public/marketing/demo/` (home page, "See it in 40 seconds") |
| 1920x1080 and 1080x1920 masters, vertical with burned-in captions | rendered by `render.sh`, not in git |

- `scenes.py` draws the seven scene stills (16:9 and 9:16) with Pillow and Inter.
- `render.sh` gives each still a 4% push-in, joins them with 0.4 s fades on the voice's line starts, mixes the voice with
  the pitch video's music at 0.11 and normalises to about -14 LUFS.
- `demo.srt` is the script with its timings (the same lines as the home page's `.vtt`).
- Voice: ElevenLabs `eleven_multilingual_v2`, voice "Yashraj" (library), one take, 317 credits from the monthly plan.

Every claim is from `packages/backend/src/modules/billing/plans.ts` (Free payroll up to 10 employees, Standard from
Rs 49 per employee a month billed yearly) and the live pages (free setup, payslips published on approval). If prices
change, change the script, the stills and `demo.srt`, and render again.
