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
- Pro subscription: `src/services/purchases.ts` (expo-iap, StoreKit 2). Monthly A$6.99 or yearly
  A$49.99, 7-day free trial. Buy, restore, manage, local prices, Pro synced from the App Store on start.
  Switched OFF (`STORE_LIVE = false`) until the account exists. Pro sheet keeps the free preview until then.
- Build setup: `eas.json` profiles development, preview (TestFlight-style internal), production.
- Export: CSV, text timesheet, PDF timesheet/invoice, tax pack, backup/restore.

## Day 1: when the Apple Developer account is bought (A$149/yr)

1. Apple Developer: create the App ID `com.smoro.tracker` (or change `ios.bundleIdentifier` in app.json first).
   Turn on iCloud (CloudKit/Documents) for it and create the container `iCloud.com.smoro.tracker`
   (EAS can sync this capability; check it did). The iCloud backup needs it.
2. App Store Connect: New App, name "Smoro" (check it's free; fallback "Smoro Hours").
3. `npx eas-cli@latest login`, then `npx eas-cli@latest build --profile development --platform ios`.
   EAS makes the certificates and profiles. Register codie's iPhone when it asks (it shows a QR code).
4. Install on the iPhone, then work through the test list below for at least 5 work days.
5. Subscriptions: create a subscription group "Smoro Pro" with two auto-renewable products:
   `com.smoro.tracker.pro.monthly` (1 month, A$6.99) and `com.smoro.tracker.pro.yearly` (1 year, A$49.99).
   Give each a 1-week free introductory offer. Add a review screenshot of the Pro sheet.
   Sign the Paid Apps agreement and add bank and tax details (purchases don't work until that's done).
6. Publish the privacy policy page, put its link in `PRIVACY_URL` (`src/config.ts`).
   It then shows in the Pro sheet and at the bottom of Profile.
   Apple rejects subscription apps without Terms and Privacy links in the app. Terms uses Apple's
   standard EULA (already linked).
7. Set `STORE_LIVE = true` in `src/services/purchases.ts` and make a new build. Test with a Sandbox
   tester account (App Store Connect › Users and Access › Sandbox). Sandbox renews fast (a month = 5 min).
8. Add the Esri ArcGIS key to `TILE_URL` (`src/components/map/shared.ts`).
9. Run `npm run launch-check`. It must say "ready for the App Store". EAS runs the same check
   before every production build and stops the build if anything above is still missing.
10. `eas build --profile production`, then `eas submit`. Fill in the store listing (below).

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

Clock on / off by hand
- [ ] Hold Clock on with automatic tracking on: your time wins, GPS start is ignored that day.
- [ ] Leave work while clocked on: "Still clocked on?" arrives once; "Clock off then" sets the finish to when you left.
- [ ] Automatic tracking off: Clock on and Clock off work with no GPS; 10-hour "Still clocked on?" reminder arrives.
- [ ] A quick tap only shows "Hold the button"; a pocket can't clock you on.

Notifications and alerts
- [ ] "On since" and "Off at" alerts arrive at the right times.
- [ ] Wednesday 5 pm week check arrives.
- [ ] "Finishing early?" Yes/No buttons work from the lock screen.

Everything else
- [ ] Share: timesheet text, CSV, PDF timesheet, PDF invoice, tax pack open in Mail/Files.
- [ ] Backup, delete app, reinstall, restore: all days come back.
- [ ] iCloud backup: Profile › Back up now shows the time. Delete the app, reinstall: welcome screen offers "Restore from iCloud", days and places come back, tracking asks for location again.
- [ ] iCloud signed out or iCloud Drive off for Smoro: clear message, nothing breaks.
- [ ] Daily iCloud backup happens without opening the app (check the time in Profile next day).
- [ ] Siri: "Clock on with Smoro" with the app closed: Siri says the time, the Workday shows it when opened.
- [ ] Action Button set to the Clock on shortcut: same result. "Clock off with Smoro" sets the finish.
- [ ] Siri clock on while the app is open: the Workday updates straight away.
- [ ] Shortcuts app lists Smoro's Clock on, Clock off, Start break and End break.
- [ ] Siri: "Start break with Smoro" then "End break with Smoro" with the app closed: the Workday shows the break and hours drop by its length.
- [ ] Break spotted: stop 20–45 min at a café between two jobs around 12: logged as Break, no question. Same stop at 2:30 pm: one "Were you on break?" notification; Yes and No buttons work from the lock screen.
- [ ] Fix times › Add a break on a past day: hours drop by its length; Remove puts them back.
- [ ] Real 30 min job at lunchtime logged as a break: "Not a break?" turns it back into a stop.
- [ ] Workday map: fills the screen, sheet drags smoothly between menu, half and map; touching the map drops the sheet; route line redraws after you pan.
- [ ] Map dots: names only show once zoomed in (under ~4.5 km across), and the dot stays on the place.
- [ ] Hold on the map: pin drops, New stop opens; Add stop shows it on the day; Fix times › Remove takes it away; Save place adds a Location.
- [ ] Car logbook: start with the dash odometer, drive a work day, trips show with km; PDF opens.
- [ ] Time zones: set the iPhone to Sydney (Settings › General › Date & Time): start, finish and day edges are right. Check a day across the October and April clock change if possible. (Uses Intl time zones in Hermes: if they're missing, Smoro stays on Brisbane time.)
- [ ] New user: no pay rate set shows "Add your pay rate" on Pay, not $0. The welcome screen's rate step saves it.
- [ ] Overtime steps: a 10-hour day with 1.5× for 2 h then 2× matches a hand calculation.
- [ ] Public holiday rate set: a worked holiday pays at that rate in History › Pay and the invoice.
- [ ] Start trial (sandbox), then Restore on a second install.
- [ ] Cancel in Manage subscription: Pro turns off after it ends, free features keep working.
- [ ] Switch monthly to yearly works.
- [ ] Large text (Settings › Display › Text Size, biggest): nothing cut off.
- [ ] Wholesaler question: stop 3+ min at a wholesaler (e.g. Middy's): "Were you at …?" arrives once. Yes saves it (Locations shows it). Stop at a bakery next door: no question. Say No once: never asked there again.
- [ ] Face ID lock: turn on in Profile › Security, close the app, reopen: asks for Face ID; cancel falls back to passcode; tracking still records while locked.
- [ ] Profile photo: pick from Photos, crop square, shows on Workday; survives an app restart.
- [ ] VoiceOver: every button reads sensibly.
- [ ] iPhone SE size and Pro Max size look right.

- Map sheet (PR 51): Fix times, Add a break, Edit place, Day off etc. open INSIDE the tab sheet (Done
  goes back). Profile/Settings still pops up. Tap a stop or place (list or map dot) and the map glides to it.
  Before work / day off: saved places only, no Play. Day running: today's stops only. Replay flies
  every stop on a real busy day with names showing.

## App Store listing (to fill in)

- Privacy label: "Data Not Collected" (nothing leaves the phone). Must stay true: add no analytics or crash
  reporting without changing the label.
- Privacy policy URL: required even with no data collected. One page saying the above is enough.
- Description must state the subscription: price, length, free trial, auto-renews, link to Terms (EULA)
  and Privacy Policy.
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

## Widget + Live Activity (branch unsure-live-activity-widget only)

- Home Screen widget "Smoro week" (small): week hours, progress bar, today's status.
- Live Activity on the Lock Screen / Dynamic Island while a shift is open: "On since 5:53 am" + live counter.
- iOS rule: a Live Activity can only START while the app is open. It then updates and ends by itself
  in the background. iOS also removes it after 8 hours on screen.
- Needs an App Group (`group.com.smoro.tracker`) on the App ID; EAS sets up the extension's ID and
  signing on the first build. Real-iPhone tests: widget shows the right week, activity starts on open,
  counter ticks, it ends at "Off at", nothing shows in demo mode.
