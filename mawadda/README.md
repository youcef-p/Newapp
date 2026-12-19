# Mawadda | مودة

A private, fully offline couples app for Android. English + Arabic (RTL). No accounts, no internet
permission, no analytics: everything stays on the phone.

## Status: Stage 1 of 3 (foundation) — done

| Stage | Scope | State |
|---|---|---|
| 1 | Position library (202 positions from your zip), **random picker**, English/Arabic + RTL, blur-until-tapped privacy, favorites / hide, Android project | ✅ built and tested |
| 2 | Couple games: dice/spin, challenges, trivia, rewards & punishments, private yes/maybe/no consent matching, Ramadan & cycle-aware modes | next |
| 3 | **Admin mode** (PIN): edit/add/remove every challenge, reward, punishment and chore in both languages; enable/disable or rename positions; app lock | after stage 2 |

## What's in Stage 1
- **Pick tab** – Spin picks a random position with a shuffle-bag (everything is shown once before any repeat),
  *Back* to the previous pick, *Not for us* to hide a position forever, Favorites, and Filters
  (categories, only-with-animation, favorites-only).
- **Library tab** – search (English or Arabic, diacritics-insensitive), category chips, Favorites, Hidden (restore),
  detail view with image/animation toggle and previous/next.
- **Settings** – language, blur-until-tapped, turn categories on/off, clear favorites.
- **Privacy** – images are blurred until tapped; no network permission; cloud backup disabled.
- 202 positions in 24 categories; 80 have a 1-second animation. The `In a Car` category (12) is **off by default**
  (switch it on in Settings). Arabic names are my translations — review them; Stage 3 lets the admin rename any of them.

## Run in a browser (quick preview)
    npm run serve        # then open http://localhost:8080

## Build the Android app
Requirements: Node 20+, Android Studio (includes the JDK and Android SDK).

    npm install
    npx cap sync android        # copies www/ into the Android project (run after every change to www/)
    npx cap open android        # opens Android Studio -> press Run, or Build > Build APK(s)

Command line alternative (Android SDK installed, `ANDROID_HOME` set):

    cd android && ./gradlew assembleDebug
    # APK: android/app/build/outputs/apk/debug/app-debug.apk  -> copy to the phone and install

> The manifest deliberately has no `INTERNET` permission. If a device ever shows a blank screen, add
> `<uses-permission android:name="android.permission.INTERNET" />` back to `android/app/src/main/AndroidManifest.xml`
> and tell me — the app itself never uses the network.

## Tests
    npm test                    # 12 logic tests (manifest integrity, i18n parity, filters, shuffle-bag)
    python3 tests/e2e.py        # 32 browser checks (needs: pip install playwright && playwright install chromium)

## Project layout
    www/                  the whole app (HTML/CSS/JS, no build step)
      js/positions.js     pure logic: filters, overrides, shuffle-bag picker
      js/i18n.js          English + Arabic strings (a test enforces identical keys)
      js/store.js         local persistence
      js/app.js           screens and events
      data/positions.json generated manifest   assets/positions/  generated WebP + MP4
    scripts/build_manifest.py   regenerate manifest/assets from the raw positions folder
    scripts/make_icons.py       regenerate launcher icons
    android/              native Android project (Capacitor)
