# JantaHR design system

Codified from `apple-DESIGN.md` (the Apple web design analysis supplied by the product owner) and applied to both the
marketing site and the product UI. Each rule is written so that a violation can be pointed at; the test below each rule
is how review checks it. Values are measured from the reference, not paraphrased.

Design read: marketing site + HR/payroll product for Indian SME buyers and their employees, in an Apple-style
premium-restraint language. Dials: marketing `DESIGN_VARIANCE 7 / MOTION_INTENSITY 5 / VISUAL_DENSITY 3`; product UI
`4 / 3 / 5`. Tokens live in `packages/frontend/src/app/globals.css` and `tailwind.config.ts`.

## Colour

| Token | Light | Dark | Use |
|---|---|---|---|
| `--primary` Action Blue | `#0066cc` | `#2997ff` (Sky Link Blue) | every interactive element: buttons, links, focus, selected state |
| `--ring` Focus Blue | `#0071e3` | `#2997ff` | 2px focus ring only |
| `--foreground` Ink | `#1d1d1f` | `#f5f5f7` | all text |
| `--muted-foreground` | `#6e6e73` | `#a1a1a6` | secondary text (the reference's `#7a7a7a` fails WCAG AA at 4.29:1, so secondary text uses Apple's `#6e6e73`, 5.07:1; `#7a7a7a` is only for disabled text) |
| `--background` Parchment | `#f5f5f7` | `#161617` | page canvas |
| `--card` Canvas | `#ffffff` | `#1d1d1f` → tiles `#272729` | cards, tables, dialogs |
| `--border` Hairline | `#e0e0e0` | `#38383a` | 1px card / chip borders |
| divider-soft | `#f0f0f0` | `#2a2a2c` | row dividers inside cards |
| `--input` | `#86868b` | `#6e6e73` | form-field borders (3:1 non-text contrast) |
| global nav | `#000000` | `#000000` | the 44px global bar, the only pure black |

Rules
1. **One accent.** Action Blue is the only colour on interactive elements. *Test: does any button, link, toggle or
   selected state use a hue other than `--primary` (or `--destructive` for destroy actions)?*
   One committed surface: the Home banner (`home-hero.tsx`) is filled with Action Blue (#0066cc, #0058b0 in dark mode,
   white text above 4.5:1), the web twin of the Android app's cobalt Home hero (docs/PRODUCT.md principle 2). Elsewhere the
   accent appears as a fill only as a 10% tint (icon circles, the directory and profile cover bands, the selected page in
   the sidebar). *Test: grep for `bg-[#0066cc]` finds only `home-hero.tsx`.*
2. **Status is not accent.** Workflow states (approved, pending, rejected) render as neutral pills with coloured text
   from four fixed semantic tokens (`--success #008009`, `--warning #b64400`, `--destructive #d70015`, `--info` = primary)
   at ≥ 4.5:1 on Parchment. *Test: is any status shown as a filled colour block?*
3. **No gradients, no glows.** *Test: grep for `gradient(` and `shadow-[0_0` in components.*
3b. **Notices are neutral.** Warnings, errors and tips inside a page sit on a Parchment (`bg-muted`) surface with a
   hairline; only the icon and, when needed, the text carry the semantic colour. *Test: grep for
   `bg-(warning|destructive|success|info)/` finds only the two calendar grids and the destructive button's hover.*
   Exception: attendance and leave **calendar cells** are a data visualisation and use 15% tints of the status colour,
   the way Calendar tints events.
   The daily uptime bars on `/status` are a chart too and are filled with `--success`, `--warning` and `--destructive`;
   the page's text and the current-state dots follow rule 2.

### Identity hues

Six fixed hues give things an identity, the way the Android app does (`packages/mobile/src/ui/theme.ts`): a leave kind,
a Home shortcut, a hiring stage, a person's initials. Tokens `--hue-cobalt / rose / emerald / violet / teal / amber`
(Tailwind `hue-*`, helpers in `src/lib/hues.ts`).

| Hue | Light | Dark | Leave kind | Home shortcut | Hiring stage |
|---|---|---|---|---|---|
| cobalt | `#2350e8` | `#7c97ff` | casual | Apply leave | Applied |
| rose | `#c2255c` | `#ff7aa2` | sick, medical | Raise a ticket | |
| emerald | `#0e7353` | `#3dd598` | privilege, earned, annual | Payslips | Hired |
| violet | `#6741d9` | `#a78bfa` | comp-off | Attendance | Interview |
| teal | `#0b7285` | `#4dd4e8` | maternity, paternity | IT declaration | Offer |
| amber | `#a04a06` | `#f5a524` | everything else | Claim expense | Screening |

Initials avatars take one of the six from the name (`personHue`), so a person keeps their colour on every screen and on
the phone. The light values are darker than the app's, so 12px initials pass 4.5:1 on their own 10% tint.

4. **Hues mark, they never act.** Identity hues appear only as dots, bars, icon circles (10% tint behind the hue icon)
   and initials avatars; text in a hue only at 21px and up (a balance figure). Buttons, links, toggles and selected
   states stay Action Blue (rule 1) and workflow states stay the neutral pills of rule 2. *Test: grep for
   `hue-` inside `components/ui/` finds nothing, and no `<Button>` or link carries a `hue-` class.*
5. **One hue, one meaning per screen.** A screen uses one mapping from the table (leave kinds on Leave, stages on
   Recruitment); colour is never the only carrier, so every dot or bar sits next to its label or count. *Test: each
   bar has an `aria-label` or a legend with numbers.*

## Type

System stack first so Apple devices render SF Pro; Inter (variable, `next/font`) elsewhere, per the reference's
substitute note. Weight ladder **300 / 400 / 600 / 700**. 500 does not exist.

| Role | Size / weight / line-height / tracking | Tailwind |
|---|---|---|
| hero-display (marketing) | 56 / 600 / 1.07 / -0.28px | `text-hero` |
| display-lg (marketing tiles) | 40 / 600 / 1.1 / 0 | `text-display` |
| display-md (product page titles, = iOS Large Title) | 34 / 600 / 1.47 / -0.374px | `text-title` |
| lead (marketing sub-copy) | 28 / 400 / 1.14 / 0.196px | `text-lead` |
| tagline (section titles, sub-nav name) | 21 / 600 / 1.19 / 0.231px | `text-tagline` |
| body / body-strong | 17 / 400 or 600 / 1.47 / -0.374px | `text-body` |
| caption / caption-strong (product UI default) | 14 / 400 or 600 / 1.43 / -0.224px | `text-caption` |
| body-strong | 17 / 600 / 1.24 / -0.374px | `text-body-strong` |
| dense-link (footer and utility link lists) | 17 / 400 / 2.41 / 0 | `text-dense-link` |
| button-large (store hero CTA) | 18 / 300 / 1.0 / 0 | `text-button-large` |
| caption-strong | 14 / 600 / 1.29 / -0.224px | `text-caption-strong` |
| button-utility | 14 / 400 / 1.29 / -0.224px | `text-button-utility` |
| fine-print (wrapping) | 12 / 400 / 1.33 / -0.12px | `text-fine` |
| nav-link, single-line fine print | 12 / 400 / 1.0 / -0.12px | `text-nav-link` |
| micro-legal | 10 / 400 / 1.3 / -0.08px | `text-micro` |

Rules
4. **No weight 500.** *Test: `grep -r "font-medium" src` returns nothing.*
5. **Marketing body is 17px**; product UI runs at caption 14px because it is dense tabular work (the reference's own
   exception: "the footer goes deliberately dense"). *Test: marketing paragraphs use `text-body`.*
6. **Negative tracking only at ≥ 14px.** *Test: no `tracking-tight` on 12px text.*

## Shape

| Radius | Value | Only for |
|---|---|---|
| pill | 9999px | primary / secondary buttons, search field, status chips, segmented controls, configurator chips |
| `rounded-sm` | 8px | compact utility buttons (icon buttons, table row actions, dark utility buttons) |
| `rounded-md` | 11px | form inputs, selects, text areas, dropdown menus (the Pearl-capsule grammar) |
| `rounded-lg` | 18px | cards, dialogs, sheets, image frames inside cards |
| `rounded-panel` | 28px | marketing panels: dark tiles inset from the page edges, the module showcase, person cards, the closing band |
| `rounded-device` / `rounded-device-screen` | 32px / 26px | the phone frame around Android app screens |
| none | 0 | full-bleed light marketing tiles |

Rule 7. *Test: no `rounded-xl`, `rounded-2xl`, `rounded-[` other than the tokens; light tiles are square-cornered, dark
tiles are `rounded-panel`.*

## Elevation

Rule 8. **Exactly one shadow**: `3px 5px 30px 0 rgba(0, 0, 0, 0.22)` (`shadow-product`), and only on product
screenshots resting on a surface. Cards, buttons, menus and dialogs are flat; floating layers (sub-nav, menus, sticky
bars) use a Parchment 80% fill with `backdrop-filter: saturate(180%) blur(20px)` and a hairline.
*Test: grep for `shadow-` finds only `shadow-product` and `shadow-none`.*

## Interaction

Rule 9. Every button presses with `scale(0.95)`. *Test: `buttonVariants` base includes `active:scale-[0.95]`.*
Rule 10. Focus is a 2px solid Focus Blue outline, offset 2px. *Test: no custom focus styles bypass `--ring`.*
Rule 11. Touch targets ≥ 44px for primary actions and form fields; 32px compact actions are allowed only inside tables
and the desktop global nav (the reference's precision-desktop exception). On touch screens (`pointer: coarse`) every
other control's tap area is at least 44 x 44 too: the `hit` utility (small and icon buttons, segmented tabs, sub-nav
pages, card links) grows the tap area with an invisible `::after` without changing how the control looks, and a
scrolling track gets the padding to hold it. *Test: `scripts/phone-audit.mjs` taps 21px from the centre of every small
control on every page, for four roles, at 360 and 412 px, and reports none missed.*

## Navigation

Rule 12. **Sidebar on desktop, tab bar on phones.** From 834px the app has a left sidebar (`side-nav.tsx`, 248px, or a
72px icon rail the person can choose; the rail is the default below 1280px, where wide tables need the room): brand, then every section the viewer may
open with its icon; the current section opens to list its pages, and the current page is Action Blue on a 10% tint.
Above the content sits a 56px frosted top bar (`top-bar.tsx`): the current section's pages as pills when the sidebar is a
rail, a search field for people and pages in the middle (⌘K opens it; results in a frosted panel under it), and
notifications and the account menu on the right. Left-side navigation was chosen over top bars because the app has 8
sections and about 30 pages, and a visible vertical menu scales to that (NN/g, "Vertical navigation").
*Test: at 834, 1024 and 1440 px the top bar does not wrap and the page does not scroll sideways.*
Below 834px (phones, the Android app, the iPhone web app) the app keeps a 44px black bar (brand, search,
notifications, account), a 52px frosted sub-nav with the section's pages that scrolls with the page, and a **tab bar**:
frosted, 56px plus the home indicator, at the bottom in the thumb's reach (`tab-bar.tsx`). Home, then Approvals for
approvers, then the viewer's Attendance, Leave and Payslips, four at most (a page outside the plan gives its slot to the
next), and Menu, a sheet with every section and page. Icon and 12px label on each; the current page in Action Blue, the
others in secondary ink. Anything fixed to the bottom (Help, save bars) sits on `--tabbar`. The shell mounts one set of
bars or the other (`useDesktop`), never both, so live subscriptions run once.
*Test: phone-audit; at 834px and wider the tab bar is not displayed.*
The marketing pages have one floating bar instead (`marketing-nav.tsx`): frosted, fully rounded, 56px, inset 12px from
the top and sides and pinned there, with the brand, the site links (Features, Pricing and Sign in from 640px; Payroll,
Compliance and Self-hosting from 1024px; all of them in the menu below that) and the one primary action.

## Marketing rhythm

Rule 13. Light sections are full-bleed tiles that alternate Parchment / White; dark sections are `rounded-panel` tiles
inset 12px (16px from 640px) from the page edges, so the page reads as a stack of panels. The colour change is the
divider (no borders between tiles). Each tile: headline (display-lg), one line of lead copy (≤ 20 words), at most two
pill CTAs, and one real product screenshot with `shadow-product`. This is the deliberate "colour block story" and
overrides the generic single-theme rule.
Rule 14. No em dash or en dash anywhere in visible copy; no eyebrow on more than one section in three.


Rule 15. **Screenshots fail open.** The scroll `reveal` animates transform only, never opacity, so a screenshot is
visible in any browser or tool that does not advance scroll timelines. Below-the-fold shots are `loading="lazy"`, ship
a `srcset` of 640 / 1080 / 1600 px copies plus the original (`components/marketing/shots.ts`) and carry width, height
and alt text. *Test: `test/site-ui.mjs` ("scroll reveal never hides", "every screenshot below the fold").*

### Marketing patterns

- **Product tour** (`product-tour.tsx`). A segmented control (Radix Tabs, arrow keys) over one framed screenshot in a
  16:10 frame with `shadow-product`. Only the first view is in the HTML (eager, `fetchpriority="high"`, the LCP
  image); the others load after the page and cross-fade in 150 ms, with no fade under reduced motion.
  Rule: one tour per page, in the hero only. *Test: site-ui "only the first tour image is in the HTML".*
- **Trust strip.** Plain facts with a lucide icon each, no cards, logos or numbers the product does not produce,
  directly under the hero on a white band. Rule: every claim is a fact the code or a constant backs
  (`RULES_CURRENT_TO` is shared with the law section). *Test: site-ui "trust strip has four plain facts".*
- **Module showcase** (`module-tabs.tsx`, `#modules`). Pill tabs, one per area of the product, over a `rounded-panel`
  card: a title, one sentence, five points with a check in a tinted circle (each one a line of /features), the first
  plan that includes the area (`lowestPlanWith`), "Start free trial" and a link to that group on /features, and a real
  screenshot (or the phone frame for self-service). Every panel is in the HTML and only hidden when not selected, so
  the Markdown copy and search engines read all six. This is the page's second tab list; the hero product tour stays
  the only one with images loaded on demand. *Test: site-ui "module tabs keep all six panels in the HTML".*
- **Person cards** (`#who`). One `rounded-panel` card per kind of user (owners, HR and payroll, managers,
  employees): an icon in a tinted circle, a title, three things that person does in JantaHR, each a line of /features.
  Four across from 1280px, two from 640px. Rule: no quotes, logos or numbers the product does not produce.
- **Step row.** Three steps named by their verb ("Run payroll"), one sentence each, a row from 640 px and a column
  below, in an ordered list. No numbers, connecting lines or animation. *Test: site-ui "steps are named by their
  verbs".*
- **Phone frame** (`phone-showcase.tsx`). Real Android app screens from the CI emulator journey
  (`scripts/app-screens.sh`), each in a plain black bezel: `rounded-device` (32px) outside, `rounded-device-screen`
  (26px) on the screen, `shadow-product` on the bezel. No drawn notch, buttons or status bar; the screenshot carries its
  own. Five across from 1024 px; below that a strip that scrolls sideways inside a focusable, named region, so the page
  never scrolls sideways. Each phone has a caption: who uses it, a verb title, one sentence. Rule: no store badge or
  store link until `NEXT_PUBLIC_ANDROID_PLAY_LIVE` is `true`. *Test: site-ui "the phone section shows five real app
  screens".*
- **Feature index** (`features-page.tsx`, `/features`). One headed group per module with an anchor, a summary sentence,
  then one row per feature: its name, one sentence of what it does, and the plan it is on, read from the catalogue and
  written in the same sentence run ("On the Standard plan and above.") so the Markdown copy reads cleanly. Every row
  has its own anchor. What the product does not do is listed plainly under "Not in JantaHR today". How-to answers are
  open numbered steps with the menu path, never behind a disclosure. *Test: site-ui "features".*
- **Long-form page** (`legal-page.tsx`). 70 character column at 17 px, headed sections with anchors, an "On this
  page" list when the text passes 1,500 words, underlined inline links (`INLINE_LINK`). *Test: site-ui "long-form
  pages".*

## Dates and numbers

Rule 16. One format, from `lib/format`: `07 Oct 2026` for dates, `Oct 2026` for pay months, `2:30 pm` for times
(India time), rupees with Indian grouping (`₹1,20,194`). No `toLocaleDateString` with `month: 'short'` (it prints
"Sept") and no `toLocaleString()` without a locale. *Test: `src/lib/format/format.test.mjs`; `grep -rn
"toLocaleDateString" src` finds only the weekday name.*

## Product patterns

- **Page header.** Every page uses `PageHeader`: title equal to its nav label, one muted line of description, the
  primary action on the right and secondary actions in the "More" menu beside it. *Test: each `PageHeader title`
  matches a label in `nav.constants.ts`; no page renders more than one filled button in its header.*
- **Tables** (`DataTable`). Header row sticky under the two bars from 1024 px; below that the table scrolls inside
  its card with the first column pinned and text columns at least 8rem wide. Numeric columns are right-aligned in
  tabular figures. *Test: no screen in `scripts/ui-screens.mjs` reports horizontal overflow at 390 px.*
  Lists people act on from a phone (`stackOnMobile`, every tab of Approvals) turn each row into a card below
  768 px instead: the first column as its title, the other columns as label and value, and the action column as a
  full-width row of 44px buttons, so Approve and Reject never sit off screen. *Test: phone-audit.*
- **Save bar** (`SaveBar`). Long forms keep their save action in a frosted bar stuck to the bottom of the screen
  (on the tab bar on phones), padded clear of the Help button. *Test: the employee and settings forms end in `SaveBar`.*
- **Forms.** Label above, hint below, error below the field (replacing the hint), `aria-invalid` and
  `aria-describedby` on the control, required fields marked with `*` and `aria-required`, a disabled and labelled
  sending state, and a success state that says what happens next (`contact-form.tsx`). *Test: site-ui "contact".*
- **Switches** (`components/ui/switch.tsx`, `role="switch"`, 44px tap area around a 40 x 24 track). For settings
  that take effect as a whole, such as Settings > Modules; a checkbox for choices inside a form. *Test: every switch has
  a `<label htmlFor>` and a description linked with `aria-describedby`.*
- **Switched-off modules.** A Super Admin can switch modules off (Settings > Modules; always on: employees and
  documents, self-service, privacy, leave). A switched-off module disappears from the sidebar, search, tab bar, Home
  widgets, Approvals tabs and the Android app; its URL shows "Switched off for your company" (never an upgrade offer),
  and its API answers 403 `MODULE_OFF`. Plan-locked modules keep their upgrade panel. *Test: `api-smoke.mjs` "Settings >
  Modules" block.*
- **People first.** Wherever a list is about people (Approvals, Team, the recruitment board) each row or card starts
  with the person's initials avatar, then the name, then what is asked of you. *Test: `who()` and `PipelineBoard` render
  `UserAvatar`.*
- **Boards.** A kanban column has its hue dot, label and a count pill; an empty column is a dashed "No one here yet"
  box, so the board never looks broken. Cards lead with the person and show at most two chips (next interview, offer).
- **Charts.** Colours from the chart tokens only; each chart is an image whose accessible name states its numbers.
  *Test: every chart component takes a required `label`.*

## Type in code

Product UI uses the tokens only: `text-fine` (12), `text-caption` (14), `text-body` (17), `text-tagline` (21),
`text-title` (34, `text-[28px]` below `sm`). Tailwind's `text-xs` to `text-3xl` are not used. *Test:
`grep -rE "text-(xs|sm|base|lg|xl|2xl|3xl)\b" src` returns nothing.*

## Mobile

The Android app has its own tokens in `packages/mobile/src/ui/theme.ts`, written up in `docs/DESIGN.md`. The two blues
are deliberate and both stay (owner, 4 Dec 2026): the website's accent is Action Blue `#0066cc`; the app's is cobalt
`#2350E8` (`#7C97FF` in dark mode), the brand mark's colour, also used for the Home hero, sign-in and splash. The app
shares the identity hues, status wording, dates and money formats with the web (`packages/mobile/src/lib/format.ts`
re-exports the web's formatters), and uses Inter at 28 / 20 / 16 / 13.

## Rebuild check

Rebuilding the dashboard from these rules alone (Parchment page, white 18px cards with hairlines and no shadow, 34px
title, 14px table text, pill blue CTAs, black 44px bar over a frosted 52px sub-nav) reproduces the reference's chassis;
the only choices the rules leave open are content, which is the product's.
