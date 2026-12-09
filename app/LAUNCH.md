# Smoro launch steps

What is ready in code, what needs the Apple account, and what must be tested on a real iPhone.
Written 10 Dec 2026. Code can't be "100% proven" without a phone: GPS in the background only
runs on a real iPhone. Everything that can be checked here is checked (88 tests, web preview).

## Ready in code

- Tracking: background location (iOS live updates), geofences for saved places plus a
  "here" fence for leaving times, Core Motion driving detection (navigation GPS only while
  driving), one sharp fix when driving stops, day closer as a background task.
- Permissions: Always location, Motion, Notifications. Clear messages if "Always" or
  "Precise Location" is off (Settings and welcome screens).
- Info.plist text for every permission (app.json). Background modes: location, fetch, processing.
- Privacy manifest (app.json `ios.privacyManifests`): no tracking, no data collected
  (everything stays on the phone), required-reason APIs declared.
- Pro purchase: `src/services/purchases.ts` (expo-iap, StoreKit 2). Buy, restore, local price.
  Switched OFF (`STORE_LIVE = false`) until the account exists. Pro sheet keeps the free preview until then.
- Build setup: `eas.json` profiles development, preview (TestFlight-style internal), production.
- Export: CSV, text timesheet, PDF timesheet/invoice, tax pack, backup/restore.

## Day 1: when the Apple Developer account is bought (A$149/yr)

1. Apple Developer: create the App ID `com.smoro.tracker` (or change `ios.bundleIdentifier` in app.json first).
2. App Store Connect: New App, name "Smoro" (check it's free; fallback "Smoro Hours").
3. `npx eas-cli@latest login`, then `npx eas-cli@latest build --profile development --platform ios`.
   EAS makes the certificates and profiles. Register codie's iPhone when it asks (it shows a QR code).
4. Install on the iPhone, then work through the test list below for at least 5 work days.
5. In-App Purchase: create a Non-Consumable, Product ID `com.smoro.tracker.pro`, A$9.99, with a
   review screenshot of the Pro sheet. Sign the Paid Apps agreement and add bank and tax details
   (purchases don't work until that's done).
6. Set `STORE_LIVE = true` in `src/services/purchases.ts` and make a new build. Test the purchase
   with a Sandbox tester account (App Store Connect › Users and Access › Sandbox).
7. `eas build --profile production`, then `eas submit`. Fill in the store listing (below).

## Real-iPhone test list (each must pass before release)

Tracking
- [ ] Normal day: home → Shed → job(s) → home. Start and finish within 5 min of real.
- [ ] Long still day at one site (phone on the bench for hours): finish is when you leave, not the last ping.
- [ ] Lunch run home before 3 pm: asks "finishing early?" once, day stays open if No.
- [ ] Driving between jobs after midday: day stays open.
- [ ] Wholesaler stop under 10 min counts as work.
- [ ] Servo stop on the way home doesn't change the finish.
- [ ] App swiped closed (force quit) in the morning: does tracking come back? (Unproven on iOS 26.)
- [ ] Phone restarted mid-day: tracking resumes.
- [ ] Low Power Mode on all day: still tracks; note battery use.
- [ ] Battery: whole work day uses under ~10%. Check Settings › Battery.
- [ ] Precise Location off: clear message, no wrong hours.
- [ ] "Always" turned off in iPhone Settings: switch shows off, message explains.
- [ ] Day closer runs by 9:42 pm and the day never reopens.

Notifications and alerts
- [ ] "On since" and "Off at" alerts arrive at the right times.
- [ ] Wednesday 5 pm week check arrives.
- [ ] "Finishing early?" Yes/No buttons work from the lock screen.

Everything else
- [ ] Share: timesheet text, CSV, PDF timesheet, PDF invoice, tax pack open in Mail/Files.
- [ ] Backup, delete app, reinstall, restore: all days come back.
- [ ] Pro purchase (sandbox), then Restore on a second install.
- [ ] Large text (Settings › Display › Text Size, biggest): nothing cut off.
- [ ] VoiceOver: every button reads sensibly.
- [ ] iPhone SE size and Pro Max size look right.

## App Store listing (to fill in)

- Privacy label: "Data Not Collected" (nothing leaves the phone). Must stay true: add no analytics or crash
  reporting without changing the label.
- Privacy policy URL: required even with no data collected. One page saying the above is enough.
- Background location review: Apple asks why "Always" is needed. Answer: "Smoro works out work start
  and finish times automatically from when you arrive at and leave your work sites. It needs location
  in the background because the user doesn't open the app during the day." Add a short screen recording.
- Category: Business (or Productivity). Age rating 4+.
- Screenshots: 6.9" and 6.5" iPhone. Use demo data.
- Support URL and contact email.

## Still to decide

- App icon and splash colour: the icon and splash are hi-vis orange, but the app is navy with light blue.
- Your own pay rate (branch `unsure-editable-pay-rate`): any user who isn't codie needs it before launch.
- Award rates by apprentice year, and public holidays for states other than QLD.
