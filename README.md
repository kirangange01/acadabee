# AcadaBee for Android

This branch holds the Android app. It is a thin wrapper (a Trusted Web Activity) that opens the AcadaBee site full screen,
so the app and the site are always the same version: updating the site updates the app, with no new upload to Google Play.

- Package name: `com.acadabee.app`
- Opens: `https://kirangange01.github.io/acadabee/` (set in `twa-manifest.json` and `app/build.gradle`)
- Android 7.0 and newer (API 24), built for Android 16 (API 36), which Google Play asks of new apps.

## Builds
Every push to this branch builds the app on GitHub (`.github/workflows/android.yml`). The result lands in the
`android-builds` branch: an APK for phones, an AAB for Google Play, and the build log.

The files are unsigned unless three repository secrets are set (Settings, Secrets and variables, Actions):
`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`.

**The signing key never goes into this repository.** Keep the keystore file and its password somewhere safe and private.
If the key that an app on Google Play was uploaded with is lost, updates need Google's help to continue.

## Full screen, without the address bar
Android shows the site full screen only when the site says the app belongs to it. That is a small file,
`/.well-known/assetlinks.json`, at the root of the site's address, listing this app's package name and the
SHA-256 fingerprint of the key the app is signed with:

```json
[{ "relation": ["delegate_permission/common.handle_all_urls"],
   "target": { "namespace": "android_app", "package_name": "com.acadabee.app",
               "sha256_cert_fingerprints": ["<fingerprint of the signing key>"] } }]
```

- On `kirangange01.github.io` the root belongs to a repository named `kirangange01.github.io`; the file is there (since 18 Dec 2026), next to an empty `.nojekyll` file. Without `.nojekyll`, GitHub Pages leaves out folders whose names start with a dot.
- On `acadabee.com` the root is the site itself; the file goes into the main branch as `.well-known/assetlinks.json`.
- For an app installed from Google Play, the fingerprint is the one Google Play shows under App signing.

Until the file is in place the app still works; it just shows a thin address bar at the top.

`assetlinks.json` in this branch is that file, ready to copy. The fingerprint in it belongs to the key used for the
test builds handed out for trying the app on phones. It is not the key for Google Play: when the app goes to Google Play,
add the fingerprint Google Play shows under App signing (a file may list several).

## Changing the address or the version
`tools/gen.js` regenerates the project from the site's own manifest and icons:

```
cd tools && npm install
AB_SITE=<folder with the main branch> AB_VERSION=2.3 AB_VERSION_CODE=230 node gen.js .. acadabee.com /
```

The version code is a whole number and must go up with every upload to Google Play.
