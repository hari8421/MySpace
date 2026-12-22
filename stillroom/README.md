# Stillroom 1.2

Stillroom is an offline space for music, meditation, reading and journaling. The Android app bundles the web app in `dist`. Both keep your library and preferences on the device.

## Listen

Import audio files or a music folder, then use **Search music and playlists**. Search covers all imported songs, folders, playlist names and built-in soundscapes, even while you’re browsing one playlist. **Play results** queues the matching songs. Clear the search to return to the playlist and reorder songs.

## Meditate

Choose a duration and tap **Begin practice** to hear the included Om chant, an original 30-second synthesized loop. Use **Add track** to import your own recording, or **Change** to choose a track from Listen or practice in silence. To return to the chant, search for Om, Ohm or Aum.

The selected track repeats until the timer ends. Pausing the timer pauses the track. Closing the session stops it. Check **Use this track in guided practices too** to hear it during the four guided exercises. Voice guidance has a separate switch.

## Calendar

Tap **Calendar** or the date at the top of any page. Choose **Customize** to set up the month.

- **Photos by month** assigns one image to the displayed month. Select multiple images to fill consecutive months in the order returned by your device.
- **Default background** applies to months without their own photo. Removing a monthly photo reveals the default.
- Change the first day of the week and dim bright photos for easier reading. The app saves resized copies. The originals stay on your device.

Select a date and choose **New entry** to write for that day. A dot marks a day with journal entries. Editing an entry preserves its date.

## Android builds

Run the following from this directory with a JDK and Android SDK 35 configured.

```sh
cd android
./gradlew assemblePreview assembleRelease lintRelease
```

The preview uses `app.stillroom.android.preview` and has separate storage. Sign the unsigned preview with a dedicated preview key to install it alongside the original. Keep that key for subsequent preview updates.

The original `Stillroom.apk` in this folder is version 1.1. An in-place update requires the original signing key. The release build uses `android/signing/stillroom.p12`, alias `stillroom`, and `android/signing/password` when available. Keep these files outside version control. Export journal entries before uninstalling or clearing storage.

## Browser checks

From this directory, run `python3 -m http.server 8432 --bind 127.0.0.1 --directory dist`. In a second terminal, run the following commands.

```sh
npm install --no-save --no-package-lock playwright
npx playwright install chromium
node tests/features.cjs
```

The tests need a Chromium build with M4A/AAC playback. Set `CHROMIUM` to an installed Chrome executable if needed. The tests exercise search and queues, meditation audio, calendar photos, journal dates, offline reloads and a simulated Android picker. On a phone, also try choosing a recording and several photos through the system picker, then relaunch the app to check persistence.
