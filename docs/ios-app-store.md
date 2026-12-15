# iPhone app: App Store review checklist

JantaHR's iPhone app (`packages/mobile`, bundle ID `com.devshipit.jantahr`) is published from an **individual** Apple Developer account.
This checklist collects Apple's rules that matter for it, read from Apple's own pages on 2026-12-15. Anything not confirmed on an
Apple page is marked **[unconfirmed]**. Re-check the guidelines before each submission. Section 6 is specific to JantaHR.
What has been done in code for each point, and what is left, is tracked in `docs/ios/app-review-checklist.md`; the scope and
release steps are in `docs/ios.md`. Route A of section 8 is the one that was built (with expense claims kept in the app).
See also `docs/android.md` for the Play side.

Sources:
- App Review Guidelines: https://developer.apple.com/app-store/review/guidelines/
- App Review (common issues, review times, appeals): https://developer.apple.com/distribute/app-review
- Upcoming requirements: https://developer.apple.com/support/upcoming-requirements/
- Third-party SDK requirements: https://developer.apple.com/support/third-party-SDK-requirements
- Enrollment (individual vs organization): https://developer.apple.com/help/account/membership/program-enrollment/
- EU DSA trader status: https://developer.apple.com/help/app-store-connect/manage-compliance-information/manage-european-union-digital-services-act-trader-requirements
- Unlisted app distribution: https://developer.apple.com/support/unlisted-app-distribution
- Account deletion: https://developer.apple.com/support/offering-account-deletion-in-your-app

---

## 1. What "individual" changes

- [ ] **Seller name is your personal legal name** on every App Store page, not a brand. Apple: "your personal legal name will be listed as the seller". Only an organization (a legal entity with a D-U-N-S number) shows a company name. Converting later means contacting Apple Developer Support.
- [ ] **Highly regulated or sensitive-data apps (guideline 5.1.1(ix))**: apps "in highly regulated fields (such as banking and financial services, healthcare, gambling, legal cannabis use, air travel and crypto exchanges) or that require sensitive user information should be submitted by a legal entity that provides the services, and not by an individual developer." An HR/payroll app handles salary, bank and ID data, so this is the **biggest rejection risk for JantaHR on an individual account** (see section 6). 3.2.1(viii) adds that trading/investing/money-management apps must come from the financial institution itself, and 3.1.5(i) that crypto wallets need an organization account.
- [ ] **EU trader status (Digital Services Act)**: you must declare trader or non-trader in App Store Connect (Business > Agreements > Compliance). A trader's **address, phone and email are published** on the EU product page; an individual cannot hide that except with a P.O. box plus a document linking it to you. Apps without trader status are removed from the EU store (since 17 Feb 2025). If you sell anything (subscriptions, paid app), you are a trader. Option: leave the 27 EU countries out of availability until you want EU sales. Apple still asks you to declare a status.
- [ ] **Bank and tax**: Paid Applications agreement, bank account (holder address required) and tax forms in App Store Connect before any paid app or in-app purchase can go live.

## 2. Build and technical requirements (hard rejects at upload)

- [ ] Built with **Xcode 26 or later** and an iOS 26 / macOS 26 SDK (required since 28 Apr 2026).
- [ ] Deployment target **iOS 13 or later** (since 9 Sep 2026).
- [ ] **Privacy manifest** (`PrivacyInfo.xcprivacy`): declare approved reasons for every "required reason API" your code or any SDK uses (UserDefaults, file timestamps, disk space, system boot time, active keyboards). Since 1 May 2024.
- [ ] **Third-party SDKs** on Apple's list (Firebase*, GoogleSignIn, GoogleUtilities, OneSignal, Lottie, hermes, Capacitor, Cordova, Flutter and its plugins, SDWebImage, Alamofire and others) must ship their own privacy manifest and, as binaries, a signature. Expo/React Native: check `npx expo-doctor` and the archive's privacy report in Xcode (Product > Archive > Generate Privacy Report).
- [ ] **Purpose strings** in Info.plist for every permission (location, camera, photos, Face ID, microphone, contacts, notifications). Each must say why, in plain words. Vague strings are a named common rejection.
- [ ] **Age rating**: answer the new age-rating questionnaire (13+/16+/18+ system; questions were due 31 Jan 2026 for existing apps).
- [ ] App Tracking Transparency prompt only if you track across apps/sites; otherwise no IDFA use at all.
- [ ] Push: use an APNs **auth key (.p8)** from Certificates, Identifiers & Profiles; Firebase Cloud Messaging on iOS needs that key uploaded to the Firebase project.
- [ ] TLS 1.2+ everywhere (App Transport Security on, no arbitrary loads).
- [ ] Test on a real iPhone on the current iOS, plus the smallest supported screen. Crashes are the top rejection.

## 3. Account, login and data rules

- [ ] **Account deletion (5.1.1(v))**: if the app supports account creation, people must be able to **start** deleting the whole account from inside the app, easy to find (usually account settings). Deactivate-only is not enough. If deletion finishes on a website, link **directly** to that page. A phone call, email or chat flow is allowed only for highly regulated apps (5.1.1(ix)). Deletion may take time if you say how long and confirm when done; say what you must legally keep. Sign in with Apple apps must revoke the user's tokens via Apple's REST API. Source: https://developer.apple.com/support/offering-account-deletion-in-your-app
- [ ] Don't force a login for features that don't need an account.
- [ ] **Login services (4.8)**: if you offer Google/Facebook/X/LinkedIn sign-in for the primary account, also offer an equivalent private option (Sign in with Apple qualifies). Not needed if: only your own email/password system; or an "education, enterprise, or business app that requires the user to sign in with an existing education or enterprise account"; or a government e-ID; or a client for a specific third-party service.
- [ ] **Data use (5.1.2)**: ask before sharing personal data with anyone, **including third-party AI** (Apple added this wording). Never make location, notifications or tracking a condition for using the app.
- [ ] **Privacy policy URL** in App Store Connect and inside the app; it must say what you collect, how, who it's shared with, retention and deletion.
- [ ] **App Privacy "nutrition label"** in App Store Connect must match the app and every SDK (analytics, crash reporting, push). Xcode's privacy report helps.

## 4. Payments

- [ ] Digital features, subscriptions, premium content: **in-app purchase** (3.1.1). No license keys, QR unlocks or your own payment page inside the app.
- [ ] **United States storefront**: buttons and links to your own web checkout are allowed (no entitlement needed). **Every other storefront, including India**: no buttons, links or calls to action that lead to outside payment (3.1.1(a), 3.1.3 intro). Plan your India build accordingly.
- [ ] **3.1.3(b) Multiplatform**: users can use what they bought on the web, provided those items are **also** offered as in-app purchases in the app.
- [ ] **3.1.3(c) Enterprise services**: "If your app is only sold directly by you to organizations or groups for their employees or students ... you may allow enterprise users to access previously-purchased content or subscriptions. Consumer, single user, or family sales must use in-app purchase." This is the route for a B2B app like JantaHR: no IAP, no purchase UI in the app.
- [ ] Physical goods and real-world services (food, rides, consulting) use normal payments, not IAP.
- [ ] Every configured IAP must be visible and working for the reviewer, or explained in Review Notes (2.1(b)).

## 5. Metadata and the review itself

- [ ] **Demo account** that works on the day of review, with the backend switched on (2.1(a)). Apple: over 40% of unresolved issues are guideline 2.1. Put it in App Review Information, never in the repo.
- [ ] Review Notes explain anything non-obvious: who the users are, how accounts are created, why permissions are needed, what changed (generic notes are rejected, 2.3.1(a)).
- [ ] Screenshots show the app **in use**, not the login screen or splash (2.3.3); match the current build.
- [ ] App name up to 30 characters, no keyword stuffing, no competitor names (2.3.7). Metadata must suit 4+ even if the app is rated higher (2.3.8).
- [ ] Working **support URL** with contact details; no placeholder text or "coming soon" anywhere.
- [ ] **Minimum functionality (4.2)**: must be more than a repackaged website. Web views for core flows are a common reject; native screens for the main jobs.
- [ ] **Spam (4.3)**: one app, not many near-identical bundle IDs; no clone of a saturated category (wallpapers, flashlights, fortune telling, etc.) unless clearly different. Repeated similar submissions can get the developer account removed, so plan each new app idea against this.
- [ ] **2.5.2**: no downloading code that adds features after review (over-the-air JS updates are fine for bug fixes only **[unconfirmed: Apple's exact limit for JS bundle updates; keep OTA updates to fixes]**).
- [ ] Review time: most apps within 24-48 hours. Expedited review only for a critical bug fix or a dated event. One appeal per rejection to the App Review Board, with specific reasons.

## 6. JantaHR iOS (HR/payroll, B2B): specific risks

- [ ] **5.1.1(ix) individual account**: the app shows salary slips, bank, PAN and ID data ("sensitive user information"). Mitigations, in order: (1) Review Notes that JantaHR is HR software sold to companies, accounts are created by the employer, no money moves through the app; (2) keep sensitive screens read-only; (3) if rejected on 5.1.1(ix), the fix is enrolling an organization (needs a registered company and D-U-N-S), not an appeal **[judgement, not an Apple statement]**.
- [ ] **No purchase UI** in the iOS app (3.1.3(c)): today the app opens site pages with `?source=android-app` so the site hides plan purchases. iOS needs the same (for example `?source=ios-app`, or reuse the flag), and no sign-up-a-company flow inside the iOS app.
- [ ] **4.8**: the current Google sign-in module is Android-only, so iOS shows email/password only, which needs no Sign in with Apple. If Google sign-in is added on iOS, either rely on the "existing enterprise account" exception (employees can only sign in to accounts their employer created) and say so in Review Notes, or add Sign in with Apple.
- [ ] **Account deletion**: employees don't create accounts in the app (the employer does), so 5.1.1(v) may not strictly apply, but add a Delete account item in the app's settings that opens the site's delete-account page directly, to pre-empt the question. Because payroll records must legally be kept, the page should say what is kept and for how long.
- [ ] **Demo**: a reviewer login on the demo company (employee role), with attendance, leave and a payslip filled in. Note any location/office geofence so the reviewer can check in from anywhere.
- [ ] **Purpose strings** exist for location, camera, Face ID (app.config.ts); photos are blocked. Check the wording reads well on iOS.
- [ ] **Push and reminders** are Android-only in code today: iOS needs an APNs key in Firebase and the `Platform.OS === 'android'` gates lifted.
- [ ] Consider **unlisted distribution** (link-only, still reviewed) if public review keeps failing; request with Apple's form after submitting. Eligibility for individual accounts isn't stated on Apple's page **[unconfirmed]**.
- [ ] TestFlight external testers need a beta review too; internal testers (up to 100 App Store Connect users) don't.

## 7. Before every submission (short form)

1. Xcode 26 build, iOS 13+ target, privacy manifest present, privacy report reviewed.
2. Real-device run, no crash, every permission prompt read once.
3. Demo login works today; Review Notes written; screenshots from this build.
4. Privacy label, privacy policy, support URL, age rating all current.
5. No outside-payment links outside the US storefront; IAP visible if used.
6. Trader status set if the app is sold in the EU.

## 8. Workarounds for rule 5.1.1(ix) on an individual account (JantaHR)

Researched 2026-12-15. What the rule and real rejections show:
- The rule covers regulated fields **or** apps "that require sensitive user information". Payroll is not on Apple's named list, but salary, PAN and ID data can be read as sensitive. This is App Review's judgement, so no route below is a guarantee.
- Real rejections on Apple's forums ask for two things: the account must be an **organization**, and the **seller name must match whoever provides the service**. Apple has said a permission letter does not fix it. Cases were broader than expected: an app listing a client's events (https://developer.apple.com/forums/thread/717500), a handwashing app during COVID (https://developer.apple.com/forums/thread/131731), a clinic app with a mismatched seller name (https://developer.apple.com/forums/thread/750018).
- The JantaHR Android app is **not** free of sensitive data today: it shows payslips (gross, deductions, take-home; the PDF carries masked PAN and UAN), HR-uploaded documents, expense claims, and a check-in selfie with location. Google Play has no equivalent of this rule, which is why Android never hit it.

### Route A: companion-scope iPhone app (recommended first)
Ship an iPhone app that does the everyday jobs and leaves money and identity data on the website.
- **In the app**: sign in, attendance check-in (location only), leave apply/balance/calendar, approvals for managers, holidays, policies, team and people directory (work details only), goals, notifications.
- **On the website, opened in Safari** (not shown inside the app): payslips and their PDFs, salary structure, documents, expense claims, bank/ID/personal details, all admin and payroll screens. Opening the site in Safari keeps that data out of the app; inside an in-app web view it would still count as the app showing it **[judgement]**.
- **Selfie check-in off on iOS** for the first release (a face photo is sensitive data).
- **App Store wording**: "JantaHR for employees: mark attendance, apply for leave, approve requests and get HR notifications. Payroll and documents stay on your company's JantaHR website." Category Business. No salary or payslip screenshots.
- **Review Notes**: JantaHR is HR software sold to companies; employee accounts are created by the employer (no sign-up in the app); the iPhone app shows no salary, bank, tax ID, ID document or health data and stores none on the device; payroll stays on the web; demo employee login below.
- **Privacy label**: contact info, location (check-in), user ID; no financial info, no sensitive info.
- **Seller name must match the operator**: the seller shows as the account holder's legal name, so the site's "Operated by" line (terms, privacy, contact) must name the same person, not just "JantaHR". Apple's rejections turn on this match.
- Later versions can add payslips back only after Route B.

### Route B: publish from an organization account
- Apple accepts only legal entities as organizations (sole proprietorships enroll as individuals); a D-U-N-S number is free through Apple's lookup and takes up to about a week (https://developer.apple.com/support/D-U-N-S/). An individual membership can be converted by contacting Apple Developer Support (https://developer.apple.com/help/account/membership/program-enrollment/). With an organization account, payslips and documents can come back into the iPhone app.

### Route C: things that do not avoid the rule
- **Custom apps (Apple Business Manager)** and **unlisted apps** still go through App Review under the same guidelines (https://support.apple.com/guide/deployment/dep0113f6e18, https://developer.apple.com/support/unlisted-app-distribution). Custom apps also need each client company to use Apple Business Manager.
- **Enterprise Program** is for a company's own internal apps only, not for selling to clients **[general knowledge, not re-checked]**.

### Route D: the web app on iPhone (works today, no review)
- The site already works as an iPhone home-screen app via Safari's Add to Home Screen. No App Store, no review, all features including payslips. Web push for home-screen web apps has been on iOS since 16.4 **[general knowledge, not re-checked]**. Weakness: no App Store presence for marketing.

### Order
1. Route A for the first App Store release, with Route D as the fallback link for full features.
2. If App Review still rejects under 5.1.1(ix): answer once in the Resolution Center with the scope above; if it stands, Route B.
