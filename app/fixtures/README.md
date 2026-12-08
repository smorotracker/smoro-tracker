# Past-day checker

Each file in `days/` is one day. `npm test` replays every file through the engine (the rule 12 gate) and fails if a day's hours change.

To add a real day from the live tracker: export that day's OwnTracks messages as a JSON array into `pings`, set `"format": "owntracks"`, add saved places, and set `expect` to the hours codie confirmed. Don't commit a real home address: shift the coordinates or keep real-day files out of git.

Print one day: `REPLAY_FILE=fixtures/days/owntracks-sample.json npm run replay`
