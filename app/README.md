# Smoro iOS app

Expo (React Native, TypeScript) app. Built in the cloud with EAS, so no Mac is needed.

## Status (8 Dec 2026)

- **Engine** (`src/engine/`): the one decider. Raw location events in, one day's hours out. 28 tests, including the replay gate.
- **Screens** (`src/app/`, Expo Router): Today (hours card, workday map, Replay day, route bottom-to-top, day off, early-finish question), History (Thu–Wed pay weeks, swipe left = last week, right = next week, QLD holidays), Places (save where I am now, tracking on/off, demo day).
- **Tracking** (`src/location/tracking.ts`): live updates + geofences + driving detection. See Tracking design.
- **Demo day**: turn on in Places to see a made-up day on the simulator or a phone with no real data.
- The engine is ported from the written rules in `../CONTEXT.md`, **not** from the live tracker's code. Before it replaces anything, real past days must pass the replay gate.

## Replay harness (test days without a phone)

- `npm test` replays every file in `fixtures/days/` and fails if a day's hours change (rule 12).
- `REPLAY_FILE=fixtures/days/owntracks-sample.json npm run replay` prints one day.
- OwnTracks exports load directly (`"format": "owntracks"`), so real past days from the live tracker can be checked. See `fixtures/README.md`.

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
| 12 Replay gate | Harness built; needs real past days exported from the live tracker |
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
- expo-location 58's new background API covers live updates, relaunch after termination (iOS 17+), and motion activity, so no custom Swift is needed for these.
- Still needs a small custom Swift module later for iOS visits and Core Motion history backfill. Builds fine on EAS.

### Real-device test items (can't be tested in the cloud)

- [ ] **Force-quit:** does significant-change or a geofence relaunch Smoro after it's swiped away? Apple's docs say yes, but developers report it stopped working on iOS 26. Treat as unproven until tested on codie's iPhone.
- [ ] Battery use over a full work day
- [ ] Geofence leave times at the Shed vs real leave time
- [ ] GPS on/off switching when driving starts and stops

## Not built yet

- iOS visits and Core Motion history backfill (custom Swift module)
- Fix times screen (edit start, finish, lunch, job numbers) and the "edited" tag details
- Exports (auto and final values)
- App icon and splash in Smoro orange
- Picking the nearest 20 geofences when there are more saved places
