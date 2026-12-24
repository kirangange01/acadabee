# AcadaBee

A daily learning game made by kids, for kids. This folder is the website (GitHub Pages).

- `index.html`, `support.js`, `acadabee-lib.js`, `acadabee-data.js`: the app.
- `site.js`: family sign-in and the private "hive" (Supabase) that keeps everyone's progress in sync across devices.
- `config.js`: the Supabase project URL and the **publishable** key. Never put the secret key or any password here.
- `sw.js`: the service worker. It keeps a copy of the app on the device, so the installed app starts without internet and repeat visits load fast. Nothing from the hive is ever saved by it.
- `manifest.webmanifest`, `icon-*.png`: what a phone needs to put the app on the home screen.
- `school.html`, `school.js`: the School board (homework and notices from the class groups). Files live in the private Supabase storage folder `school/<family>/`; only Dad's account can add them.
- `import.html`, `import.js`: receives the evening WhatsApp scan's items from web.whatsapp.com (postMessage) and saves them with Dad's sign-in.
- `studio.html`, `studio.js`: the Website Studio, the founders' brief for AcadaBee's own website as 16 quick picks on a phone. A signed-in player's brief is saved as a note in the hive; without a sign-in it goes out by WhatsApp or copy.
- `setup.sql`: run once in the Supabase SQL Editor. It creates the `hive` table with row-level security, so only the signed-in family account can read or change its rows.

No names or personal details are stored in this code. Players are `p1`, `p2` and `dad`; names are typed once after the first sign-in and live only in the family's private hive.

## Set-up (once)
1. Supabase: create a free project, run `setup.sql`, turn off "Allow new users to sign up" in the Authentication settings, and add one user for the family (with the email confirmed).
2. Put the project URL and publishable key in `config.js`.
3. GitHub: Settings → Pages → Deploy from a branch → `main` / root.
4. On each phone or laptop: open the site, sign in once, then Add to Home Screen.

## Changing the site
Every file the page loads carries a build stamp (`?v=...` in `index.html`, the same stamp in `sw.js`). After changing any file, run
`python3 stamp.py .` (from the `tools` branch) so the stamp matches the files, and run the checks in that branch before pushing.
A phone looks files up by address, and the stamp is part of the address, so a phone can never mix files from two versions.
If a device ever seems stuck on an old version: open the site once with `?nosw=1` at the end of the address.

## Android app
The Android app is a thin wrapper (a Trusted Web Activity) that opens this same site full screen. Its project is in the `android` branch.

