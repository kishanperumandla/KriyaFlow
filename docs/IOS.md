# iOS (not built)

The app was built for Android first. Everything except `modules/practice-session` (foreground service,
microphone stream) is cross-platform. For iOS you would:

1. Add an iOS implementation of the module's `startMicrophone`/`stopMicrophone` (AVAudioEngine tap, 16 kHz mono Int16, base64 events). The foreground-service functions become no-ops; use the `audio` background mode.
2. Run `npx expo prebuild --platform ios` and open `ios/*.xcworkspace` in Xcode.
3. Install on your iPhone from Xcode (cable, trust the developer). A free Apple ID works but the app expires after 7 days and must be re-installed from Xcode; a paid Developer account ($99/year) lasts a year. No App Store is needed.
4. iOS suspends apps more aggressively: keep the screen on during practice, and test background audio and microphone behaviour on the device before relying on them.
