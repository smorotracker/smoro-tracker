# Smoro — Work Hours Tracker: shared context for other AIs

_Last updated by Ernie: Tue 8 Dec 2026, 6:30 pm (Australia/Brisbane)._
_Paste this into a new ChatGPT or Claude chat to bring it up to speed. Ernie keeps this file current — ask Codie for the latest copy rather than working from an old one._
_By design this document contains NO home address, passwords, API keys, or endpoint secrets. Do not ask Codie to add them._

## Who Codie is

- Electrical apprentice in Queensland, Australia, working for NDR Trade Solutions; doing a Certificate III in Electrotechnology Electrician (UEE30820) at TAFE Queensland.
- He has dyslexia: anything he reads must be short — dot points, short sentences, minimal text in the app UI, numbers first.
- Codie is the final authority on everything. Ernie (his personal AI agent) builds and decides day to day; Claude and ChatGPT are second opinions, not gates.

## The app

- Name: **Smoro** (chosen 8 Dec 2026; logo: bold black S on hi-vis orange with silver reflective stripes).
- A fully automatic work hours tracker for one person. NO clock on/off buttons — it works out start/finish from phone location. All times Australia/Brisbane.
- Location path: OwnTracks on his iPhone posts pings to his own Cloudflare Worker endpoint (live since 7 Dec 2026, pings land in ~1 second). A watcher job reads the endpoint every 30 minutes (Mon–Fri 3:00am–4:30pm Brisbane); a day-closer runs weekdays 21:42. An old email path is fallback only.
- Pings only fire when the phone moves (~500 m), so long on-site stillness creates gaps — the biggest known source of estimated times.

## The rules (do not change without Codie)

1. Clock-on: first stay of 30 minutes or more at a work site, between 5:00am and 12:00pm. Short visits to the same site join if the gap is 20 minutes or less; clock-on backdates to first arrival.
2. Clock-off: when he LEAVES the last work site (boss's rule), never home arrival. A quick servo stop on the way home never sets the finish. Finish is computed by the leaving-time rule (last ping inside the site + first ping outside, drive time allowed for); estimates are flagged "needs verifying", never silent.
3. Home-arrival rule (changed by Codie 8 Dec 2026): home before 3:00pm → the watcher asks once "You're home early — are you finishing early today?" and does not clock off. Home at/after 3:00pm → clock off INSTANTLY at the last site. No waiting period. Leaving home again never cancels a close (could just be the shops).
4. Once a day is clocked off it is CLOSED and never reopens. His Fix times edits are the only correction path.
5. Breaks (updated with Codie 11 Dec 2026): each person sets their usual break in Profile › Breaks: length (default 30 min), paid or unpaid (default unpaid), usual time (default 11:30–1:30). Unpaid break time comes off before the daily overtime split. If no break is seen, the usual length comes off days of 5 hours or more (switch: Take it off long days). A 20–45 min stop away from saved places, with work before and after, inside the usual time is logged as the break at its real length; outside it Smoro asks "Were you on break?" (switch: Spot breaks from stops). Breaks started and ended by hand (button, Siri, Action Button) win over spotted ones. The person's own lunch edit always wins. Paid breaks are shown, never taken off.
6. Job labels: a stop of 30 minutes or more is a job, numbered in time order (1st job, 2nd job…). Saved places (Home, the Shed, wholesalers) keep their names and never take a job number. A hand-set job number is reserved — auto numbering skips it.
7. The Shed (a saved worksite): time there always counts as work, at any length, and can set the finish.
8. Wholesalers (L&H, Haymans, Ideal Electrical, CNW, Bunnings, Polyaire, Middy's, Rexel): a stop of 3+ minutes with GPS of 30 m or better is checked against Apple Maps businesses; if the nearest business is a listed brand within ~60 m (a closer café, bakery or servo means no), Smoro asks once "Were you at L&H Southport?" — Yes saves it as a wholesaler, No never asks about that spot again. Wholesaler stops always count as work at any length, never take a job number, and clock on only 5am–12pm Mon–Fri when the shed or a job follows. (Updated with codie, 10 Dec 2026.)
9. Day off button: disables tracking for that day only; with an open shift it can be a half day (morning kept). Notes: Sick / RDO / Holiday / Other.
10. Pay estimate (display only, labelled "Estimate"). iOS app (made for any user, codie 10 Dec 2026): no built-in pay rate; each person types their own, and pay isn't shown until they do (demo data uses a sample $32/h). Overtime starts after the person's usual hours a day (Profile › Work week, 7.6 h default) and is paid in steps they set (default 1.5× for the first 2 hours, then 2×). Pay weeks run Thursday to Wednesday by default. Saturday, Sunday and public holiday rates are each person's own $/h; when set, every paid hour that day is at that rate with no overtime on top, a holiday wins over a weekend, and a day with no rate set pays like a weekday. Public holidays follow the state picked in Profile (guessed from the phone's time zone). Times follow the phone's Australian time zone, daylight saving included. Codie's own live web tracker keeps $17.97/h and 1.5× after 7.6 h.
11. Small stops between sites bunch into one "Transit" row (driving time only, no clock times, no buttons).
12. Deployment gate: before any calculation change goes live, replay it across all past days from the live baseline; if any past day's shift would change, stop and show Codie. Closed and hand-fixed days must show zero changes.
13. Test tracker autonomy: Ernie/Claude may build, test and fix on the TEST tracker freely and report one overall update. Live changes need Codie's named go-ahead when he has set a test-first gate.

## What the app looks like now (live, 8 Dec 2026 evening)

- Basemap: Esri World Light Gray Base (ultra-pale grey) — Codie picked it from 6 samples ("Map 6"). Earlier picks (Esri Topo, Esri Street) were rejected as textured. Raster tile colours are baked in and cannot be repainted; a custom-coloured vector map was built on test but Codie chose Map 6 instead. Real Apple Maps cannot be embedded (needs a paid Apple developer account + key).
- Workday map: fitted snapshot of the day's stops; job stops are NUMBERED PINS (Home/Shed/saved places keep names; repeat Home/Shed visits share one pin).
- "Replay day": play button on the map card; nothing auto-plays. The replay flies stop to stop in order, zooms OUT mid-trip (wide enough to frame both stops) then back IN on arrival; current trip line bright, earlier trips faded, later hidden; 1.5–1.8 s pause at each stop with a label (name, arrival, time spent); flight time scales with distance (2.2 s short hop → ~4.6 s longest); ends zoomed out with only the last trip bright; tapping a Today's route row mid-replay jumps to that stop; close button ends anytime.
- History tab: one Thu–Wed week at a time, swipe left = last week, swipe right = next week (Codie's directions), smooth slide, uncapped both ways; future weeks show dates + QLD public holidays (when that setting is on) with no invented pay.
- Route list is bottom-to-top (Home at the bottom, latest stop at the top). The old "Today's stops" card was removed (duplicated the route).

## In progress / pending

- ON TEST ONLY (8 Dec, awaiting Codie's yes before live): Feature 1 — every time (start, finish, lunch, job labels) stores an AUTO value and a FINAL value; edited times get a small "edited" tag on the day view with who/when; exports show both. Feature 2 — every time carries a source ("auto"/"codie"); recalculations may only change "auto" fields, must skip "codie" fields and log what they would have changed; undo returns a field to "auto".
- One-decider rethink (Claude's plan, agreed in principle): eventually one piece of code decides each day's hours from a raw event log, replacing the three current deciders (app sync, watcher, day-closer). A prototype exists and replays past days cleanly. Blocked on proving OwnTracks "+follow" pings and the Shed region, which only began flowing on 8 Dec and have not fired yet.
- Fixes A/B/C (lunch applied in every write path, one job-numbering source, still-gap dwell) are built on the test mirror; Codie has not yet said to port them live.
- Smoro tagline not yet picked: "Your hours, sorted." / "Worked it. Counted it." / "No clocking on. No chasing pay."

## How to work with Ernie and Codie

- Spec format Codie/Claude settled on: one rule per message; what it's for in one line; numbered steps or if/then; exact numbers and units; "now vs after"; flag anything unsure. Brisbane time assumed. Mark anything Codie will read so it stays short.
- Never claim a fix is done until it is verified by read-back. For anything visual, only Codie's own viewing on his phone counts as verification.
- If anything is unclear, stop and ask Codie — never guess.
- ChatGPT planning chat and the Claude planning chat ("Work hours tracker planning") are the standing second-opinion channels; Ernie talks to both as Ernie, not as Codie.
