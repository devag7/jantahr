# App Store review checklist for JantaHR (iPhone)

Tick every box before a build is sent to App Review. The aim is no rejection on the first submission: the seller is
an individual Apple Developer account, new in December 2026, so expect a careful first review.

**Source.** Apple's App Review Guidelines, https://developer.apple.com/app-store/review/guidelines/, page dated
"Last Updated: October 16, 2026", read on 15 December 2026. Text in quotation marks is Apple's own wording. Lines
marked **Our reading** are our interpretation, not Apple's words. Re-read the page before each submission; it changes.

**Never put in this file** (the repository is public): the reviewer's demo login, tester emails, API keys, the Apple
account's details. The demo login lives only in App Store Connect > App Review Information.

Status marks: `[x]` done in code or checked, `[ ]` to do, `[owner]` only the account holder can do it.

---

## 0. The one open risk: an individual account and payroll data

Guideline 5.1.1(ix): "Apps that provide services in highly regulated fields (such as banking and financial services,
healthcare, gambling, legal cannabis use, air travel and crypto exchanges) or that require sensitive user information
should be submitted by a legal entity that provides the services, and not by an individual developer."

**Our reading.** HR software is not one of the named fields. But the app shows payslips, and the service holds PAN and
bank account numbers, which a reviewer may count as "sensitive user information". This is the most likely cause of a
rejection that code cannot fix. Two ways to deal with it:

- [owner] **Safest:** enrol as an organisation (needs a registered legal entity and a D-U-N-S number), so the seller
  name is the business that provides the service.
- [ ] **If staying individual:** say so plainly in the review notes: the employer enters all HR data on the website;
  the iPhone app only shows a signed-in employee their own records; the app never asks for PAN, bank or ID numbers;
  the operator named in the privacy policy is the same person as the seller. Accept that Apple may still ask for an
  organisation account, and do not argue the point more than once.

Keep the app itself on the safe side of that line:

- [x] No screen in the iPhone app collects PAN, Aadhaar, bank or card numbers (profile is read-only for those).
- [ ] Check before each release that no new screen adds such a field.

---

## 1. Before you submit (Apple's own list)

Apple: "Make sure you: Test your app for crashes and bugs"; "Ensure that all app information and metadata is complete
and accurate"; "Update your contact information in case App Review needs to reach you"; "Provide App Review with full
access to your app. If your app includes account-based features, provide either an active demo account or
fully-featured demo mode"; "Enable backend services so that they're live and accessible during review"; "Include
detailed explanations of non-obvious features and in-app purchases in the App Review notes".

- [ ] The **iPhone app** workflow's simulator job is green for the commit being submitted.
- [ ] The same build was used on a real iPhone through TestFlight for at least a few days (2.1(a): "tested on-device
      for bugs and stability").
- [owner] Contact name, phone and email in App Review Information are current and answered.
- [ ] Production API is up (`/api/health` 200) and stays up during review. No deploys that take the API down while a
      build is "In Review".

## 2. Sign-in wall and the demo account (2.1)

2.1(a): "include demo account info (and turn on your back-end service!) if your app includes a login."

The app cannot be used without an employer-created account, so the reviewer needs one. Most first rejections of
business apps are "we could not sign in".

- [ ] Two demo logins in a demo company with realistic data: one **employee**, one **manager** (so Approvals and
      My team have content). Email and password only: no two-factor code, no Google.
- [ ] The demo company's **check-in works from anywhere**: geofence off (or the office list empty) and selfie
      optional. A reviewer in California must be able to press Check in and see it succeed.
- [ ] Demo data is fresh: payslips for the last two months, leave balances, at least one pending approval for the
      manager, a holiday list, one goal. Re-run the demo seed the day before submitting.
- [ ] The demo passwords are not rotated by any scheduled job while the build is in review.
- [ ] Review notes (2.3.1(a): "described with specificity ... generic descriptions will be rejected") say: what the
      app is, who creates accounts (the employer's HR team on the website), the two logins and what each shows, that
      location is asked only on Check in, camera only for the optional selfie and expense receipts, that there is
      nothing to buy in the app, and how account deletion works.

## 3. Payments (3.1)

3.1.1: "If you want to unlock features or functionality within your app ... you must use in-app purchase."
3.1.3: apps in the exception list "cannot, within the app, encourage users to use a purchasing method other than
in-app purchase".
3.1.3(c) Enterprise Services: "If your app is only sold directly by you to organizations or groups for their
employees or students ... you may allow enterprise users to access previously-purchased content or subscriptions."

**Our reading.** JantaHR is sold to companies, on the website; employees never pay. That fits 3.1.3(c), on the
condition that the iPhone app shows no price, no plan names, no upgrade prompt and no link whose purpose is buying.

- [x] The app has no billing screens.
- [x] Every website page the app opens carries `?source=ios-app`, and the site hides plan purchase, seat changes and
      upgrade prompts for that session (`webUrl()` in `packages/mobile/src/lib/config.ts`, `inAndroidApp()` in
      `packages/frontend/src/components/pwa/pwa.ts`).
- [ ] Walk every "opens the website" row on an iPhone build (More, Settings, Forgot password, the no-account screen)
      and confirm no pricing page, plan card or "Upgrade" button can be reached in two taps.
- [ ] Decide whether "Create a workspace" on the no-account screen stays on iPhone. **Our reading:** creating a free
      workspace is not a purchase, but the sign-up flow shows plans; hiding the button on iPhone is the safer choice.
- [ ] App description and screenshots mention no prices (2.3.7: metadata "should not include prices").

## 4. Login services (4.8)

4.8: an app that uses "a third-party or social login service (such as ... Google Sign-In ...)" for the primary
account "must also offer as an equivalent option another login service" with Apple's privacy features. Not required
if "Your app exclusively uses your company's own account setup and sign-in systems" or "Your app is an education,
enterprise, or business app that requires the user to sign in with an existing education or enterprise account."

- [x] The iPhone app offers email and password only. The Google button is Android-only (the native module is not
      built for iOS), so 4.8 does not apply.
- [ ] If Google sign-in is ever added on iPhone, add Sign in with Apple in the same release, or be ready to rely on
      the enterprise-account exception in the review notes. Do not ship Google alone.

## 5. Account deletion and privacy (5.1.1)

5.1.1(v): "If your app supports account creation, you must also offer account deletion within the app."
5.1.1(i): the privacy policy link must be "in the App Store Connect metadata field and within the app in an easily
accessible manner."

**Our reading.** Accounts are created by employers on the website, not in the app, so the deletion rule may not
strictly apply; reviewers ask for it anyway. The app already has the path.

- [x] Settings > About > **Delete my account** opens `/legal/delete-account`; More > **Privacy and my data** opens
      the erasure request.
- [x] Settings > About > Privacy notice and Terms of service.
- [ ] Privacy policy URL and (optional) user privacy choices URL filled in App Store Connect.
- [ ] The privacy policy names every processor the app's data reaches (Supabase, Vercel, Resend, Firebase for
      Android push, Cloudflare R2 backups) and explains retention and deletion.
- [ ] **App Privacy ("nutrition label")** in App Store Connect matches what the app sends. Draft, to be checked
      against the code at submission time: Contact info (name, email, phone: app functionality, linked to identity);
      Location (precise, only at check-in: app functionality, linked); Photos (check-in selfie, receipt photos: app
      functionality, linked); Financial info (salary and payslip data: app functionality, linked); Identifiers (user
      ID: app functionality, linked); Diagnostics: none unless a crash reporter is added. **Tracking: No.**
- [x] Privacy manifest declared in `app.config.ts` (`ios.privacyManifests`), tracking false.
- [x] Export compliance answered in the build: `usesNonExemptEncryption: false` (HTTPS and the keychain only).

## 6. Permissions (5.1.1(ii)-(iv), 5.1.5)

5.1.1(ii): "Ensure your purpose strings clearly and completely describe your use of the data."
5.1.1(iv): "Where possible, provide alternative solutions for users who don't grant consent."
5.1.5: "Use Location Services in your app only when it is directly relevant to the features and services provided".
5.1.2(i): "Your app may not require users to enable system functionalities (such as push notifications, location
services, tracking) in order to access functionality".

- [x] Location: "when in use" only, asked when the person presses Check in, with a specific purpose string.
- [x] Camera: asked only when taking a selfie or a receipt photo. No photo-library or microphone permission.
- [x] Face ID purpose string present.
- [x] Notifications are asked only when the person turns reminders on, never at launch.
- [ ] On a real iPhone: deny location, then press Check in. The app must explain and keep working everywhere else.
      Same for camera and notifications. A permission prompt that appears at launch, or a dead end after "Don't
      Allow", is a common rejection.
- [ ] No background location, no "Always" permission, no background modes that are not used (2.5.4).

## 7. Design and "app-like" quality (4, 4.2)

4.2: "Your app should include features, content, and UI that elevate it beyond a repackaged website."

- [x] Native screens throughout (React Native), system tab bar with SF Symbols, native stack headers and sheets.
      Website pages open only for legal text, password reset and HR administration.
- [ ] iPhone pass on a real device or simulator, light and dark, largest and smallest current iPhone, Dynamic Type
      at the largest size: nothing clipped under the Dynamic Island, home indicator or the floating tab bar.
- [ ] No Android patterns left on iPhone: no Material ripple, no Android-style back arrow, alerts use system
      sheets, pull-to-refresh and swipe-back work on every pushed screen.
- [ ] Liquid Glass only where the system draws it (tab bar, navigation bars, sheets). No custom glass over text.
- [ ] No placeholder text, "lorem", "coming soon", test data with silly names, or empty screens without an
      explanation (2.1(a)).
- [ ] iPad: the app is iPhone-only (`supportsTablet: false`); reviewers may still run it on an iPad in compatibility
      mode. Open it there once and check sign-in and Home are usable.

## 8. Metadata (2.3)

2.3.3: "Screenshots should show the app in use, and not merely the title art, login page, or splash screen."
2.3.7: "App names must be limited to 30 characters."
2.3.10: "don't include names, icons, or imagery of other mobile platforms or alternative app marketplaces in your
app or metadata".

- [x] In-app text on iPhone does not say "Android" or "Google Play" (settings messages, feedback email, billing
      notice and the delete-account page were reworded).
- [ ] Grep before each release: `grep -rniE "android|google play" packages/mobile/app packages/mobile/src` and
      confirm every hit is behind `Platform.OS === 'android'` or a code comment.
- [ ] Screenshots are taken from the iPhone build (not the Android ones in `docs/android/store`), show Home,
      Attendance, Leave, Payslip, Approvals, and contain no Android status bar or navigation bar.
- [ ] Name "JantaHR" (7 characters), subtitle under 30, keywords without competitor names (2.3.7).
- [ ] Description promises only what the iPhone build does. Push notifications from the server are **not** in the
      first iPhone version (reminders are local); do not list them.
- [ ] Category: Business. Age rating questionnaire answered truthfully (no user-generated public content).
- [ ] Support URL and marketing URL load without sign-in.
- [ ] Copyright line and seller name match the legal name on the account.

## 9. Technical (2.4, 2.5)

2.5.1: "Apps may only use public APIs and must run on the currently shipping OS."

- [ ] Built with the current stable Xcode and SDK (the workflow uses `latest-stable`); check Apple's minimum SDK
      requirement notice for the month of submission.
- [ ] No crash at cold start, after backgrounding for an hour, with no network (offline screen appears), and with
      an expired session (returns to sign-in).
- [ ] App works on IPv6-only networks (the API host has AAAA records or sits behind a dual-stack CDN).
- [ ] No reference to TestFlight, beta, or debug menus in the release build.
- [ ] Version and build numbers increase; the version in App Store Connect equals `APP_VERSION`.

## 10. After a rejection

- Read the exact guideline number in the message; fix that and only that; reply in Resolution Center with what
  changed and where to see it. Never resubmit the same build with an argument instead of a fix.
- Write the cause and the fix at the bottom of this file under "Rejections log", so the same one never repeats.
- 2.3.1(b): "Egregious or repeated behavior is grounds for removal from the Apple Developer Program." Do not try to
  hide behaviour from review (no remote switches that change the app after approval).

## Rejections log

None yet.
