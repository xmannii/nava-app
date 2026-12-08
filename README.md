# نوا (Nava) — Offline Persian Live Captioning for Android

**نوا** is a free, 100% offline Persian live-captioning and communication app built with React Native + Expo for Deaf and Hard-of-Hearing users.

## What's Included in v1
- **Live Streaming Persian Captions**: Real-time on-device speech-to-text powered by `sherpa-onnx` (`Reza2kn/Shenava-Rizeh-v1.6-sherpa-onnx` streaming Int8 Zipformer2 RNN-T), with a pluggable model registry (`src/asr/models.ts`) ready for our future distilled Nava mobile model.
- **Accessible Persian UI**: Vazirmatn typography bundled offline, instant `+آ` / `−آ` font scaling (18–56), 3 high-contrast themes (Pure Black OLED, High-Contrast Yellow-on-Black, Warm Daylight), smart auto-scroll + «بازگشت به زنده», tap-to-bookmark, long-press-to-copy, and keep-screen-awake.
- **Two-Way Communication Card**: Fullscreen high-contrast reply display with **180° Flip Screen** (for counters/desks), customizable Persian quick-reply phrases, and optional offline Android TTS speak-aloud.
- **Name & Keyword Alerts**: Save your name or alert words (`نوبت`, `شماره`, `اورژانس`) to trigger a distinct haptic vibration pattern + visual screen-border flash + inline highlight.
- **Offline Voice-Note Transcription & Android Share Target**: Pick any `.ogg`/`.opus`/`.m4a`/`.mp3`/`.wav` file or tap **Share → نوا** directly on a Telegram/WhatsApp voice message.
- **100% Local History & Incognito Mode**: Searchable local conversation archive with bookmark filter, plus a 1-tap Incognito toggle.

---

## Running on Your Android Phone (USB)

Because Nava runs native C++ ONNX inference (`react-native-sherpa-onnx`), it uses an **Expo Development Build** (`npx expo run:android`) rather than Expo Go.

### 1. One-time Android Toolchain Setup on macOS
Install Android Studio (which provides the Android SDK, Build Tools, and `adb`) or install via Homebrew:
```bash
# Recommended: install Android Studio from https://developer.android.com/studio
# Make sure Android SDK Platform 35+ and Platform-Tools (adb) are installed.
# Also ensure JDK 17 is active for Gradle builds:
brew install --cask temurin@17
```
Add to your `~/.zshrc`:
```bash
export ANDROID_HOME="$HOME/Library/Android/sdk"
export PATH="$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH"
```
Enable **Developer Options → USB Debugging** on your Android phone, plug it in via USB, and verify:
```bash
adb devices
```

### 2. Optional: Pre-bundle the Offline Shenava Streaming Model in the APK
If you want the app to work **100% offline from the very first launch** (zero in-app download):
```bash
cd app
chmod +x scripts/download-model.sh
./scripts/download-model.sh
```
*(If you skip this step, Nava still works—it shows a clean one-time download card inside the app on first launch and stores the model locally for offline use thereafter.)*

### 3. Build & Install on Your Connected Android Phone
```bash
cd app
npx expo prebuild --platform android
npx expo run:android --device
```

## Swapping in Our Distilled Nava Model Later
Add a new entry in `src/asr/models.ts` pointing to the exported streaming ONNX files (`encoder.int8.onnx`, `decoder.int8.onnx`, `joiner.int8.onnx`, `tokens.txt`) and set `DEFAULT_MODEL_ID`—no UI or audio pipeline changes needed.
