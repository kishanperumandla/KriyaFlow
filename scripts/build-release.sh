#!/usr/bin/env bash
# Builds the signed release APK: android/app/build/outputs/apk/release/app-release.apk
set -euo pipefail
cd "$(dirname "$0")/.."
export JAVA_HOME="${JAVA_HOME:-/opt/homebrew/opt/openjdk@17}"
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/platform-tools:$PATH"
npx expo prebuild --platform android --no-install >/dev/null
echo "sdk.dir=$ANDROID_HOME" > android/local.properties
cd android
./gradlew assembleRelease -PreactNativeArchitectures="${ARCHS:-arm64-v8a,armeabi-v7a}" --console=plain
ls -lh app/build/outputs/apk/release/app-release.apk
