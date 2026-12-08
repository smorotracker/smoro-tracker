# Smoro iOS app

Expo (React Native, TypeScript) app. Built in the cloud with EAS, so no Mac is needed.

## Status (8 Dec 2026)

- `src/engine/` is the one decider: raw location events in, one day's hours out. Pure TypeScript, no phone code, 23 tests.
- It is ported from the written rules in `../CONTEXT.md`, **not** from the live tracker's code. Before it replaces anything, it must pass the rule 12 replay gate against real past days.
- `src/location/tracking.ts` runs background location (movement pings) and geofences on saved places (max 20 on iOS).
- `App.tsx` is a first screen only: today's start, finish, paid hours and overtime.

## Rules covered by the engine

| Rule | Covered |
| --- | --- |
| 1 Clock-on (30 min, 5am–12pm, 20 min join, backdate) | Yes |
| 2 Clock-off at leaving the last site, drive time allowed | Yes |
| 3 Home before 3pm asks, at/after 3pm closes | Yes |
| 4 Closed days never reopen, edits only | Yes |
| 5 Lunch 30 min on 5 h+ days, edit wins | Yes |
| 6 Job numbers, hand-set numbers reserved | Yes |
| 7 Shed counts as work at any length | Yes |
| 8 Wholesalers ~60 m, work at any length, clock-on Mon–Fri | Yes (auto-saving a new branch is not built) |
| 9 Day off / half day | Yes (notes stored, no UI yet) |
| 10 Pay estimate, Thu–Wed weeks | Yes |
| 11 Transit rows | Yes |
| 12 Replay gate | Not yet: needs exported past days |
| 13 Test tracker | n/a |

Every time stores `auto` and `final` with a source (`auto` / `codie`), matching features 1 and 2.

## Commands

```bash
npm install
npm test            # engine tests
npm run typecheck
npx eas-cli@latest build --profile development --platform ios   # needs the paid Apple account
```

## Tracking design (agreed 8 Dec 2026)

- Always-on, low power: significant-location-change (about 500 m, set by iOS), geofences on saved places (max 20), and iOS visits.
- Driving: Core Motion activity ("automotive") switches high-accuracy GPS on only while driving, for exact transit times, then off again.
- Core Motion keeps about 7 days of activity history, so driving periods can be backfilled even when the app wasn't running.
- Needs one custom Swift module (significant-change, visits, Core Motion). expo-location doesn't expose these. Builds fine on EAS.

### Real-device test items (can't be tested in the cloud)

- [ ] **Force-quit:** does significant-change or a geofence relaunch Smoro after it's swiped away? Apple's docs say yes, but developers report it stopped working on iOS 26. Treat as unproven until tested on codie's iPhone.
- [ ] Battery use over a full work day
- [ ] Geofence leave times at the Shed vs real leave time
- [ ] GPS on/off switching when driving starts and stops

## Not built yet

- iOS "visits" (needs a small custom Swift module; builds fine on EAS)
- Map, replay day, history, places screen, edits screen, day off button
- Expo Router (the template starts without it; add when there is more than one screen)
- Picking the nearest 20 geofences when there are more saved places
