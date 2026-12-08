# نوا (Nava) — Offline Persian Live Captioning for Android

**نوا** is a **100% free, 100% offline** Persian live-captioning and two-way communication app built with React Native + Expo for Deaf and Hard-of-Hearing (D/HoH) users.

> **For AI Agents & Contributors**: Start with [AGENTS.md](AGENTS.md) for architecture, design rules, build commands, and gotchas. See [GOAL.md](GOAL.md) for the product vision & polish roadmap, and [JOURNAL.md](JOURNAL.md) for the engineering & design log.

---

## Key Features
- **Live Streaming Persian Captions**: Real-time on-device speech-to-text powered by `sherpa-onnx` (`Reza2kn/Shenava-Rizeh-v1.6-sherpa-onnx` Int8 streaming Zipformer2 RNN-T, ~64 MB, Apache-2.0), with a pluggable registry ([src/asr/models.ts](src/asr/models.ts)) ready for our future distilled **Nava Mobile** model.
- **Karo Editorial Design System + Accessibility**: Built with **NativeWind v4**, **`IRANYekanXFaNum`** (all 6 weights registered natively), **`lucide-react-native`**, **Reanimated**, and **Gesture Handler** edge-to-edge sheets. Includes instant font scaling (18–56), 3 line-spacing presets, and 3 themes: **تاریک (OLED + Cream)**, **روشن (Warm Paper)**, and **کنتراست بالا (High-Contrast Yellow)**.
- **Two-Way Communication Card**: Fullscreen Hero reply board with **180° Flip Screen** (for counters/desks), customizable Persian quick-reply phrases, and optional offline Android TTS speak-aloud.
- **Name & Keyword Alerts**: Save your name or alert words (`نوبت`, `شماره`, `اورژانس`) to trigger a distinct haptic pattern + visual screen-border flash + inline highlight.
- **Offline Voice-Note Transcription & Android Share Target**: Pick any `.ogg`/`.opus`/`.m4a`/`.mp3`/`.wav` file or tap **Share → نوا** directly on a Telegram/WhatsApp voice message.
- **100% Local History & Incognito Mode**: Searchable local conversation archive with bookmark filter, tap-to-bookmark, long-press-to-copy, keep-screen-awake, and 1-tap Incognito mode.

---

## Running on Your Android Phone (USB)

Because Nava runs native C++ ONNX inference (`react-native-sherpa-onnx`) and registers native Persian fonts, it uses an **Expo Development Build** rather than Expo Go.

### 1. Android Toolchain (macOS)
Ensure JDK 17 and Android SDK (`platforms;android-37.0`, `build-tools;37.0.0`, `ndk;27.1.12297006`, `platform-tools`) are installed:
```bash
export JAVA_HOME=/opt/homebrew/opt/openjdk@17
export ANDROID_HOME=/opt/homebrew/share/android-commandlinetools
export PATH="$ANDROID_HOME/platform-tools:$PATH"
```

### 2. Pre-bundle the Offline Streaming Model (Recommended)
```bash
cd app
chmod +x scripts/download-model.sh
./scripts/download-model.sh
```
*(If skipped, Nava still works — it displays a clean one-time download card on first launch and saves the model locally thereafter.)*

### 3. Build, Install & Run
```bash
cd app
npm install
npx expo prebuild --platform android --clean --no-install
cd android
JAVA_HOME=/opt/homebrew/opt/openjdk@17 ANDROID_HOME=/opt/homebrew/share/android-commandlinetools \
  ./gradlew app:assembleDebug -PreactNativeArchitectures=arm64-v8a
adb reverse tcp:8081 tcp:8081
adb install -r app/build/outputs/apk/debug/app-debug.apk
adb shell am start -n ir.nimruz.nava/.MainActivity
```
Then run Metro in `app/` for instant JS/TS hot reload:
```bash
cd app && npx expo start --localhost --port 8081 --clear
```

## Swapping in Our Distilled Nava Model Later
Add a new entry in [src/asr/models.ts](src/asr/models.ts) pointing to the exported streaming ONNX files (`encoder.int8.onnx`, `decoder.int8.onnx`, `joiner.int8.onnx`, `tokens.txt`) using a **dot-free** `folderName`, and update `DEFAULT_MODEL_ID` — no UI or audio pipeline changes needed.
