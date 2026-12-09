# Smoro — iPhone app

Fully automatic work hours tracker. The app tracks location itself and works out
the hours with the rules in `../CONTEXT.md`. No clock on/off buttons.

Built with Expo (React Native). Same code runs on iPhone and as a web preview.

## Status

**Built**
- Rules engine (`src/engine/`): stops, jobs, transit, start, finish, lunch, overtime, pay.
- Background tracking (`src/services/tracking.ts`): location every ~50 m of movement,
  plus fences (geofences) for saved places and a "here" fence where the phone stops.
  Leaving a fence gives the exact leaving time, which fixes the long still-on-site gaps.
- Day closer: locks finished days so they never reopen.
- Home before 3pm: one notification, "Finishing early today?" with Yes / No buttons.
- Fix times (auto vs final, "edited" tag, back to auto), Day off (full / half day),
  History by Thu–Wed week, saved places, QLD public holidays.
- Demo data switch, so the app can be tried without real tracking.

**Tested here**
- 45 checks pass (rules + wholesaler finding): `npm test`
- Lint passes: `npm run lint`
- Type check passes: `npm run typecheck`
- iPhone project generates with the right permissions: `npx expo prebuild --platform ios --no-install`
- Every screen clicked through in the web preview, no errors.

**Not tested yet (needs a real iPhone)**
- Real background tracking and fences.
- Apple Maps view (`src/components/map/MapCard.native.tsx`).
- Notifications and the Yes / No buttons.
- Wholesaler finding with Apple Maps (`modules/place-search`).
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

1. Settings → turn **Demo data** off.
2. Turn **Location tracking** on. Pick **Allow While Using**, then **Change to Always Allow** when asked.
3. Saved places → **+ Add a place** for Home and the Shed. Either stand there
   ("Where I am now") or type the address. Wholesalers can be added the same way,
   or left for the app to find.

## Look

Dark navy with a light-blue accent, matching the old tracker. Every colour is
in `src/theme.ts`. Tabs: Workday, History, Settings. The Smoro logo sits at the
top (no photo avatar). Times show as "6:15 am", hours as "7h 29m".

## Taken from the Muse tracker (9 Dec 2026)

- **Savings tab**: Bali goal ($1,500, 1–12 Feb 2027), Update balance, bills to tick off, add or delete.
  Kept on the phone. Never changes hours or pay.
- **Start earlier?** A short stop (5–29 min) before clock-on, 5am–12pm, not a saved place, offered as a card.
  Tap "Start here" to use it, "Undo" to go back. Servo, cafe and shop stops are dropped (Apple Maps check,
  40 m). The first stop of the day is skipped if he slept there. Max 3. Only shown in the current pay week.
- **Check finish** also shows when he got home over an hour after leaving site.
- **Wholesalers to look for**: editable list in Settings. New brands match on every word.
- **Settings**: pings today and average GPS accuracy.
- **History**: ordinary and overtime split (hours × rate).
- **Holidays**: Ekka (Wednesday 10–16 Aug) and Anzac Day on a Sunday → Monday.

Left out on purpose:
- Light theme switch (you asked for the dark look).
- Paid travel switch: travel between sites is already inside start → finish, so it would count twice.
- OwnTracks / Make setup: Smoro tracks by itself.
- Hard-coded home addresses: add Home and Maddy's place with "+ Add a place" (type: Home).

## Wholesalers: found automatically

When Codie stops somewhere that is not saved (2 min or more), the phone asks Apple Maps
what is there (`modules/place-search`, a small iPhone-only module; free, no key).
If it is L&H, Haymans, Ideal Electrical, CNW, Bunnings or Polyaire within 150 m:

- It is saved straight away where he stopped (60 m circle) and counts as work.
- No notification. A red dot shows on Settings.
- Settings → To check: map, name, address (small). **Keep** or **Delete**.
- Delete: that spot is never auto-saved again. Days already closed do not change (rule 4).
- No signal: it tries again on the next location update.

Brand names and search words: `src/engine/wholesalers.ts`.
Needs a real iPhone build to test (the web preview shows a sample one to check).

## Choices made where the rules were not exact (check with Codie)

1. ~~A Shed visit of any length can clock on.~~ **Confirmed by Codie, 8 Dec 2026.**
2. Stops under 2 minutes count as driving past, even at the Shed or a wholesaler.
3. ~~Going back to an earlier job site later in the day keeps its job number.~~ **Confirmed by Codie, 8 Dec 2026.**
4. Still at a site at 9:42pm: finish = last reading there, marked "needs verifying".
5. ~~Wholesaler branches.~~ **Decided by Codie, 8 Dec 2026:** both. The app notices
   wholesalers by itself (below) and places can still be added by hand.
6. Public holidays: Ekka and any Anzac Day weekend extra day are not included.
7. All data stays on the phone. No backup or export yet. Past days from the
   current tracker are not imported.

## Where things are

| Path | What |
|---|---|
| `src/engine/rules.ts` | Every rule number in one place |
| `src/engine/day.ts` | Works out one day |
| `src/engine/stops.ts` | Pings → stops → route rows |
| `src/engine/__tests__/` | Rule checks |
| `src/engine/wholesalers.ts` | Wholesaler brands and matching |
| `modules/place-search/` | iPhone-only Apple Maps search |
| `src/services/` | Storage, tracking, notifications, day closer |
| `src/screens/`, `src/components/` | Screens |
