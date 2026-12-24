# The Android app

`mobile/`, and the one module that knows it.

## Android

- `docs/ADR-android-app.md`: the app is `mobile/` and serves the production build from its own storage under `https://vetmock.com`. `src/lib/native-app.js` is the only web code that knows about it (a no-op in a browser); other modules feature-detect `window.VetMockApp`; never import Capacitor into the web build. No service worker and no GIS popup inside the app (archive: Android app (Capacitor 8)).
- Move files in or out of the app with `ON_DEMAND` in `scripts/app-bundle-manifest.mjs`, not in native code, and raise `MIN_NATIVE` there when a bundle needs native code older installs lack. CI builds it (`.github/workflows/android.yml`, not required); the local build no longer takes `C:\dev\heavy-gate.lock` (OWNER DECISION). Owner steps: `bash mobile/scripts/wizard.sh` (upload key, signed AAB, Play Console, internal testing, assetlinks, Android OAuth client); store texts are in `mobile/store/` (archive: Android app (Capacitor 8)).
