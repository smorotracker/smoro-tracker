# Replay fixtures

Each file in `days/` is one real or made-up day. `npm test` replays every file through the engine (the rule 12 gate). If a day's result changes, the test fails and shows what moved.

To add a real day from the live tracker: export that day's OwnTracks messages as a JSON array, put them in `events`, set `"format": "owntracks"`, add saved places, and set `expect` to the hours codie confirmed. Never commit a real home address: replace coordinates or keep real-day files out of git.

To print one day: `REPLAY_FILE=fixtures/days/owntracks-sample.json npm run replay`
