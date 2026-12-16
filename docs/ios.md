# JantaHR on iPhone: scope and release

The iPhone app is the same code as the Android app (`packages/mobile`, React Native on Expo), built for iOS. This
page says what the first iPhone version contains, how it is built and released, and what only the Apple account
holder can do. Two more pages go with it: [ios-app-store.md](ios-app-store.md) is the reference of Apple's rules
and the routes around guideline 5.1.1(ix); [ios/app-review-checklist.md](ios/app-review-checklist.md) is the
working list for this app, with what is done and what is left. Nothing goes to App Review until that list is ticked.

## Scope of the first iPhone version

| Area | iPhone 1.0 | Notes |
|---|---|---|
| Sign-in | Email and password, two-factor code, Face ID / Touch ID lock | No Google button on iPhone (see checklist section 4) |
| Home, check-in and out | Yes | **Location only** (when in use). No selfie on iPhone |
| Attendance calendar, regularisation, comp-off | Yes | |
| Leave: balances, apply, history | Yes | |
| Approvals, My team, People directory | Yes | Manager screens appear by role |
| Holidays, policies, notifications | Yes | |
| Goals and reviews | Yes | When the company has the module on |
| Expenses | Yes | Camera only for a receipt photo |
| Check-in reminders | Yes | Local notifications, scheduled on the phone |
| Payslips | **Website** | More opens `/me/payslips` in Safari; no pay figures in the app |
| HR documents | **Website** | More > My documents opens `/me/profile` |
| Personal details (profile) | **Website** | More > Profile opens `/me/profile` |
| Push from the server (approvals, decisions) | **Not yet** | Needs an APNs key and a server sender; second release |
| Plans, billing, seat changes | **Never in the app** | App Store guideline 3.1.1; the site hides them for `source=ios-app` |
| iPad | No | iPhone only (`supportsTablet: false`) |

The iPhone app is deliberately the lighter one. Salary figures, HR documents (offer letter, ID proofs) and personal
details are not shown or edited in it; those rows open the JantaHR website in Safari itself (not a browser sheet
inside the app), where the person signs in again. One
flag does it, `RECORDS_ON_WEB` in `packages/mobile/src/lib/config.ts` (true on iOS): the Payslips tab and Home pay
card are hidden, the payslip, documents and profile screens redirect to Home, and the check-in card has no selfie
switch. Android keeps all of them. The reason is App Review guideline 5.1.1(ix) (checklist section 0): the less
sensitive data the app itself handles, the smaller the risk for an individual developer account.

## What "native" means here

- The tab bar is UIKit's own (`expo-router/native-tabs`) with SF Symbols. On iOS 26 and later the system draws it as
  Liquid Glass over the content; on earlier versions it is the standard translucent bar.
- Navigation bars, back swipe and sheets come from the native stack.
- Glass is used only where the system provides it. Cards and text sit on plain surfaces, so contrast holds in light
  and dark.
- Wording follows the platform: "Settings", "Face ID", no mention of Android.

Still to do before submission (tracked in the checklist, section 7): a full pass of every screen on an iPhone
simulator and a real iPhone in light and dark, at the largest text size, with fixes for anything that reads as
Android (press feedback, header buttons, spacing under the floating tab bar).

## How a build is made

Everything runs in GitHub Actions on a macOS runner (**Actions > iPhone app**). No Mac with Xcode is needed.

1. **Simulator walkthrough** (every change to the workflow, the app config or the walkthrough, and on demand):
   starts this repository's API with the demo seed on the runner, builds the release app for the simulator against
   it, then signs in as the demo employee and manager with [Maestro](https://maestro.dev) and visits every main
   screen in light and dark (`packages/mobile/ios-journey`). The `ios-simulator` artifact holds a screenshot of
   each. Always open them: the first run of this workflow reported success while the app sat on its splash.
2. **TestFlight upload** (on demand): **Run workflow**, enter a version such as `2.1.0`. The job archives a signed
   build and uploads it to App Store Connect. The build number is the workflow run number, so it always increases.
3. **App Review**: by hand in App Store Connect, from a TestFlight build, after the checklist is complete.

## One-time setup (Apple account holder)

These need the Apple ID and cannot be done by automation:

1. [developer.apple.com](https://developer.apple.com/account): accept the latest agreements. Note the **Team ID**
   (Membership details).
2. Identifiers: register the App ID `com.devshipit.jantahr` (explicit). Capabilities: Push Notifications can stay off
   for 1.0.
3. [App Store Connect](https://appstoreconnect.apple.com) > Apps > **New App**: platform iOS, name JantaHR, primary
   language English (India or U.K.), bundle ID as above, SKU `jantahr-ios`.
4. Users and Access > Integrations > **App Store Connect API** > generate a team key with the **App Manager** role.
   Download the `.p8` file once; note the **Key ID** and **Issuer ID**.
5. In the GitHub repository: Settings > Secrets and variables > Actions, add `APPLE_TEAM_ID`, `ASC_KEY_ID`,
   `ASC_ISSUER_ID` and `ASC_KEY_P8` (the whole text of the `.p8` file). Keep the `.p8` file somewhere you will not
   lose it; never commit it or paste it into a chat.
6. TestFlight: add yourself as an internal tester, install the build, use it for a few days.

## Costs

| Item | Cost |
|---|---|
| Apple Developer Program | US$99 a year |
| GitHub Actions macOS builds | free on a public repository |
