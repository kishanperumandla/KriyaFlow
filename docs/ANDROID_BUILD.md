# Android: build and install (no Play Store)

## One-time setup (macOS)

- Android Studio (SDK + platform-tools), Node 20+, and **JDK 17** (`brew install openjdk@17`;
  Android Studio's bundled Java is too new for this React Native version).
- Phone: Settings → About phone → tap Build number 7 times → Developer options → USB debugging on.
- Connect with a data-capable USB cable, accept the debugging prompt, check `adb devices` lists it.

```bash
export JAVA_HOME=/opt/homebrew/opt/openjdk@17
export ANDROID_HOME=$HOME/Library/Android/sdk
export PATH=$JAVA_HOME/bin:$ANDROID_HOME/platform-tools:$PATH
```

## Development build (live reload)

```bash
npm install
npx expo prebuild --platform android --no-install   # creates ./android (git-ignored, regenerable)
echo "sdk.dir=$ANDROID_HOME" > android/local.properties
cd android && ./gradlew assembleDebug -PreactNativeArchitectures=arm64-v8a && cd ..
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
adb reverse tcp:8081 tcp:8081
npm start                                            # then open the app on the phone
```

JavaScript changes reload instantly; only native changes (anything in `modules/`, new native packages,
`app.json`) need a rebuild.

## Release APK (standalone, signed with your own key)

```bash
npm run build:release
# → android/app/build/outputs/apk/release/app-release.apk  (arm64 + 32-bit ARM)
adb install -r android/app/build/outputs/apk/release/app-release.apk
```

Or copy the APK to the phone (USB, Drive, email), tap it, and allow "Install unknown apps" for the app you opened it from.

**Your signing key** lives in `keystore/practice-release.jks`, with its passwords in `keystore.properties`
(both git-ignored). **Back them up somewhere safe.** To update the installed app later, every build must be
signed with the same key; if you lose it you must uninstall (losing app data) before installing a new build.
Debug builds use a different key, so switching between debug and release requires uninstalling first
(export your practices from Settings first).

## First run on the phone

- Allow notifications (shows the "practice in progress" notice that keeps the session alive).
- Settings → Allow unrestricted battery use, so Android does not stop a long session.
- Raise the media volume; cue volume is relative to it.

## Android limitations

- Some manufacturers (Xiaomi, Oppo, OnePlus, Samsung) kill background apps despite a foreground service;
  the battery setting above helps, and the screen stays on during practice by design.
- If another app takes audio focus (phone call, alarm), cues may be missed; the timer keeps running.
- The microphone indicator dot shows during the Om activity: that is Android, and expected.
