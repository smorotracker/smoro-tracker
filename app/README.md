# Smoro — iPhone app

Fully automatic work hours tracker. The app tracks location itself and works out
the hours with the rules in `../CONTEXT.md`. No clock on/off buttons.

Built with Expo (React Native). Same code runs on iPhone and as a web preview.

## Status

**Look (8 Dec 2026):** dark navy with a light-blue accent, matched to codie's web app screenshots. Floating tab bar: Workday, History, Pay, Settings.

**Route line:** "Draw, then sweep" from codie's spec (`src/components/map/RouteLine.tsx`, `routePath.ts`). 5 s loop forever: draw in, one beam sweep, fade out. Colours picked by codie: navy line #3E5468, blue glow #7DD3FC, pale core #CFF1FF. Shown when the map is idle; Replay day shows the real driving trips.

**Built**
- Past-day checker: `npm run replay` replays OwnTracks days in `fixtures/days/` (rule 12 gate).
- Tracking uses expo-location's newer API: pauses while still, relaunches after close (iOS 17+), navigation-accuracy GPS only while driving.
- Rules engine (`src/engine/`): stops, jobs, transit, start, finish, lunch, overtime, pay.
- Background tracking (`src/services/tracking.ts`): location every ~50 m of movement,
  plus fences (geofences) for saved places and a "here" fence where the phone stops.
  Leaving a fence gives the exact leaving time, which fixes the long still-on-site gaps.
- Day closer: locks finished days so they never reopen.
- Home before 3pm: one notification, "Finishing early today?" with Yes / No buttons.
- Fix times (auto vs final, "edited" tag, back to auto), Day off (full / half day),
  History by Thu–Wed week, saved places, QLD public holidays.
- Demo data switch, so the app can be tried without real tracking.

**Added overnight 9 Dec 2026** (display only, no rule changes)
- This week card (Workday + History): hours of 38, a bar per day, days to check.
- Send timesheet: plain-text week through the share sheet, with day notes.
- Payslip check: type the payslip hours for a pay week, see if they match.
- Day notes for the apprentice logbook, with quick chips.
- History: Week / Month switch, month calendar, totals (month, since 1 July, average week).
- Workday: "Full day (7h 36m) at …", then overtime so far.
- Welcome screens on first open (why location Always, save Home).
- Wednesday 5 pm week-check reminder (Settings switch).
- Back up and restore all data as text (Settings). Haptic taps on iPhone.

**Refocus 10 Dec 2026** (codie: savings was too much for a launch app)
- Cut: Savings tab and goals, top bar (menu, avatar, … quick actions), 3-month History lock.
- Pay tab: week pay estimate (free); payslip check + back pay, PDF timesheet/invoice, tax estimate + tax time pack (Pro subscription, A$6.99/mo or A$49.99/yr, 7-day free trial).
- Smoothness: finished days cached, screens draw without spinner flashes, sheets fade + slide and drag down to close, keyboard-aware sheets, Reduce Motion respected.
- Unsure ideas live on `unsure-*` branches and are never merged without codie.

**Tested here**
- 82 checks pass: `npm test`
- Type check passes: `npm run typecheck`
- iPhone project generates with the right permissions: `npx expo prebuild --platform ios --no-install`
- Every screen clicked through in the web preview, no errors.

**Not tested yet (needs a real iPhone)**
- Real background tracking and fences.
- Apple Maps view (`src/components/map/MapCard.native.tsx`).
- Notifications and the Yes / No buttons.
- Battery use.

## When you buy the Apple Developer account

You do NOT need a Mac. Expo builds the app in the cloud.

1. Make a free account at expo.dev.
2. On any computer, in this `app` folder:
   ```
   npm install
   npm install -g eas-cli
   eas login
   eas init
   ```
3. Register your iPhone: `eas device:create`, then open the link on the iPhone.
4. Build a test app for your iPhone:
   ```
   eas build --profile preview --platform ios
   ```
   It asks for your Apple login and sets up the certificates for you.
   When it finishes, scan the QR code with the iPhone to install.
5. Later, for TestFlight: `eas build --profile production --platform ios`, then `eas submit -p ios`.

Before the first build: the app ID is `com.smoro.tracker` (in `app.json`).
Change it first if you want a different one. Apple locks it after the first build.

## First run on the iPhone

The welcome screens walk through it: allow location, then save Home.
Then in Settings → Saved places → **Save where I am** at the Shed and each wholesaler.

## Choices made where the rules were not exact (check with Codie)

1. A Shed visit of any length can clock on (rule 7 says "any length").
2. Stops under 2 minutes count as driving past, even at the Shed or a wholesaler.
3. Going back to an earlier job site later in the day keeps its job number.
4. Still at a site at 9:42pm: finish = last reading there, marked "needs verifying".
5. Wholesaler branches: no branch locations are loaded. Each one is saved by hand
   ("Save where I am"). Auto-detecting any branch needs a list of branch addresses.
6. Public holidays: Ekka and any Anzac Day weekend extra day are not included.
7. All data stays on the phone. Back it up from Settings. Past days from the
   current tracker are not imported.

## Where things are

| Path | What |
|---|---|
| `src/engine/rules.ts` | Every rule number in one place |
| `src/engine/day.ts` | Works out one day |
| `src/engine/stops.ts` | Pings → stops → route rows |
| `src/engine/__tests__/` | Rule checks |
| `src/services/` | Storage, tracking, notifications, day closer |
| `src/screens/`, `src/components/` | Screens |
