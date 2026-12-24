# AcadaBee: checks and build tools

This branch holds what is needed to change the site safely. The site itself is in the `main` branch, the Android app in `android`.

## Before every change goes live
1. Put the site (the `main` branch) in a folder, for example `../site`, and the version that is live now in `../site-old`.
2. `python3 stamp.py ../site` writes the build stamp into `index.html` and `sw.js`. Run it after the last edit.
3. `cd qa && npm install && npx playwright install chromium` (once), then
   `AB_BANNED="name1,name2" ./run-all.sh` runs every check: about 245 of them, in a real browser.
4. Push only when it says ALL CHECKS PASSED.

## What the checks cover
| File | What it proves |
|---|---|
| `t_static.js` | The files agree with each other (stamp, saved-file list, versions), every question and match pair is well formed, no family name and no secret is in a public file |
| `t_smoke.js` | A round can be played, points land in the database stand-in, the page asks no other site for anything |
| `t_week.js` | The weekly island goal, the week that does not count, saved wins, exam weeks |
| `t_sound.js`, `t_sound_wave.js` | Sounds play on the right events, the mute button works, levels are audible without clipping |
| `t_match.js` | Match the following for both players and every island; no points change |
| `t_offline.js` | The service worker: start without internet, practice-only rounds offline, sync when back, updates never interrupt a round, the hive always wins when it is ahead |
| `t_install.js` | The install card on Android, computers and iPhones; the manifest |
| `t_small.js` | Everything fits a small phone (360 x 640) |
| `t_ask.js` | Dad's ask with text boxes (v2.21): the answers become one note, older versions skip it, an ask without boxes works as before |
| `t_bonus.js` | Bonus points (v2.22): only Dad can write them, they add to the trip and shop points, the boy's Rewards tab lists them, Dad adds and removes them; the queue of asks with dates and the week's task on the Rewards tab |
| `t_studio.js` | The Website Studio page (24 Dec): the 16 picks on a small phone, the brief by WhatsApp or copy without a sign-in, saved as one note for a signed-in player and shown in the app's Notes, Dad's preview; and the service worker never shows the app in place of another page of the site, on a slow connection or offline |
| `t_upgrade.js` | A phone with the live version and scores on it gets the new version: nothing is lost, and the new service worker takes over without interrupting. It reads both versions from the two folders. It signs in as player 2, so What's new items for player 1 only are not counted |

`srv.js` is a small stand-in for the hosting and the database (three users, the write rules, the reward ledger), so no real account is touched.
`AB_PREFIX=/acadabee/ ./run-all.sh` serves the site from a sub-folder, like the live address.

## Private pieces (not in this repository)
- `qa/seed.json`: real play history that the week, match and small-phone tests start from. Without it those three are skipped.
- The family names for `AB_BANNED`.
Both are kept with the private project notes.
