<p align="center">
  <img src="docs/brand-board.png" alt="نوا (Nava) — Offline Persian Live Captions" width="100%" />
</p>

<h1 align="center">نوا (Nava) — Offline Persian Live Captions</h1>

<p align="center">
  <strong>زیرنویس زنده و کاملاً آفلاین فارسی · ساخته‌شده توسط <a href="https://nimruz.site">گروه نیمروز</a></strong><br/>
  100% Free, 100% Offline Android Live-Captioning App for Deaf & Hard-of-Hearing Persian Speakers
</p>

<p align="center">
  <a href="https://github.com/xmannii/nava-app/releases/latest">
    <img src="https://img.shields.io/github/v/release/xmannii/nava-app?style=for-the-badge&color=E59A1A&label=Download%20APK" alt="Download Latest APK" />
  </a>
  <a href="LICENSE">
    <img src="https://img.shields.io/badge/License-Apache_2.0-0B0B0D?style=for-the-badge" alt="Apache 2.0 License" />
  </a>
  <img src="https://img.shields.io/badge/Android-ARM64_Offline-22955E?style=for-the-badge" alt="Android Offline" />
</p>

---

## درباره نوا (About Nava)

**نوا (Nava)** یک اپلیکیشن متن‌باز، کاملاً رایگان و **۱۰۰٪ آفلاین** برای تبدیل زنده گفتار فارسی به متن روی اندروید است که توسط **[گروه نیمروز (nimruz.site)](https://nimruz.site)** با هدف همراهی با دوستان **ناشنوا و کم‌شنوا** (و هر کسی که به زیرنویس سریع و خصوصی فارسی نیاز دارد) ساخته شده است.

تمام پردازش هوش مصنوعی روی خود گوشی انجام می‌شود — بدون نیاز به اینترنت، بدون ارسال صدا به هیچ سروری، بدون تبلیغات و بدون حساب کاربری.

**Nava** is a 100% free, 100% offline, open-source Android live-captioning app built by **[Nimruz Group (nimruz.site)](https://nimruz.site)** — designed first for **Deaf and Hard-of-Hearing** Persian speakers, and useful for anyone who wants fast, private on-device Persian speech-to-text. Every byte of audio stays on your phone: zero servers, zero internet, zero tracking.

---

## امکانات (Features — v1.5)

- **زیرنویس زنده کاملاً آفلاین (Real-Time Offline Captions)**: Powered by a bundled 59.6M-parameter Int8 streaming Persian Zipformer2 RNN-T model (~72 MB total APK including the model).
- **زیرنویس روی صفحه (Floating Live-Caption Overlay)**: Draggable obsidian caption bubble floating over any Android app (Telegram, YouTube, Instagram, browsers) with live `آ-` / `آ+` text sizing and real **Dastkhat** Persian typography.
- **زیرنویس صدای داخلی گوشی (Internal System Audio Captioning)**: Android 10+ `AudioPlaybackCapture` captures audio playing inside YouTube, Instagram Reels, Telegram voice notes, and podcasts completely offline.
- **شنیدن در پس‌زمینه + هشدار نام (Background Listening & Name Alerts)**: Keeps listening even when minimized or screen-locked, firing a distinct vibration pattern + visual border flash + heads-up notification whenever your name or keywords (`نوبت`, `اورژانس`, ...) are spoken.
- **دکمه سریع نوار اعلان (Android Quick Settings Tile)**: Toggle **«زیرنویس نوا»** on/off in 1 tap from Android's swipe-down Quick Settings shade anywhere on your phone.
- **تبدیل ویس و اشتراک‌گذاری مستقیم (Offline Voice-Note Transcription & Share Target)**: Transcribe `.ogg`, `.opus`, `.m4a`, `.mp3`, `.wav` files offline — or tap **Share → نوا** straight from Telegram & WhatsApp.
- **تاریخچه آفلاین با تقویم شمسی (Local Searchable History with Jalali Calendar)**: Searchable sessions with bookmarking, true Persian Solar Hijri dates, and an Incognito mode.
- **طراحی دسترس‌پذیر (Accessible Editorial UI)**: True OLED Dark & Warm Paper Light themes, 1-tap font size presets, phone-performance mode selector (`سریع و سبک` vs `دقیق‌تر Beam`), and open-source **Dastkhat** Persian typography.

---

## دانلود (Download)

Grab the latest standalone `arm64-v8a` APK (~72 MB, offline Persian model bundled inside — no extra downloads or VPN needed) from **[GitHub Releases](https://github.com/xmannii/nava-app/releases/latest)**.

---

## ساخت از سورس (Build from Source)

### Prerequisites
- Node.js 20+
- JDK 17 (`JAVA_HOME`)
- Android SDK (NDK `27.1.12297006`, Build Tools `37.0.0`, Compile SDK `37`)

### Quick Start
```bash
git clone https://github.com/xmannii/nava-app.git
cd nava-app

# 1. Install dependencies (automatically runs sherpa-onnx postinstall patch)
npm install

# 2. Download the offline Persian streaming model (~62 MB)
npm run download-model

# 3. Generate native Android project & apply patches
npx expo prebuild --platform android --clean --no-install
node scripts/patch-sherpa-onnx.js

# 4. Build slim arm64-v8a Release APK (~72 MB)
cd android
./gradlew app:assembleRelease \
  -PreactNativeArchitectures=arm64-v8a \
  -Pexpo.useLegacyPackaging=true
```

The built APK will be at:
`android/app/build/outputs/apk/release/app-release.apk`

### Signed Release Builds (Local or GitHub Actions)
To sign Release APKs with your own production keystore, set these environment variables (or add them as GitHub repository secrets for `.github/workflows/android-release.yml`):

| Secret / Env Var | Description |
|---|---|
| `ANDROID_KEYSTORE_BASE64` *(CI)* / `NAVA_UPLOAD_STORE_FILE` *(local path)* | Production `.keystore` / `.jks` file |
| `ANDROID_KEY_ALIAS` / `NAVA_UPLOAD_KEY_ALIAS` | Keystore key alias |
| `ANDROID_STORE_PASSWORD` / `NAVA_UPLOAD_STORE_PASSWORD` | Keystore password |
| `ANDROID_KEY_PASSWORD` / `NAVA_UPLOAD_KEY_PASSWORD` | Key password |

Tagging a commit (`git tag v1.5.1 && git push --tags`) automatically builds and publishes the signed `arm64-v8a` APK to GitHub Releases.

---

## معماری پروژه (Architecture)

```text
├── src/
│   ├── asr/                    # Model registry, Sherpa-ONNX streaming controller, share & background service bridges
│   ├── components/             # CaptionView, FloatingModeModal, OnboardingModal, SettingsModal, HistoryModal, AudioTranscribeModal, AmbientBackdrop, NavaMark
│   ├── components/ui/          # NativeWind design primitives (Text, Button, Card, Sheet, Segmented, Switch, ...)
│   ├── screens/                # LiveCaptionScreen
│   ├── storage/                # Offline AsyncStorage persistence
│   └── utils/                  # Persian normalization, keyword highlighting, Jalali calendar, haptics
├── plugins/
│   ├── native/                 # Kotlin Foreground Service, Floating Overlay, MediaProjection Internal Audio, Quick Settings Tile
│   ├── withBundledModels.js    # Bundles offline ONNX model into APK assets
│   ├── withAudioShareIntent.js # Android Share Sheet target (Telegram/WhatsApp voice notes)
│   ├── withLiveCaptionService.js # Wires native overlay/background service & Quick Tile
│   └── withReleaseOptimization.js # ProGuard keep rules & optional release keystore signing
├── scripts/
│   ├── download-model.js       # Downloads Shenava-Rizeh v1.6 streaming Int8 model
│   └── patch-sherpa-onnx.js    # Zipformer2 auto-detect + exposes sherpa-onnx Java API to native service
└── .github/workflows/          # Typecheck CI + Automated Android Release APK workflow
```

See [GOAL.md](GOAL.md), [AGENTS.md](AGENTS.md), and [JOURNAL.md](JOURNAL.md) for roadmap and engineering notes.

---

## قدردانی و لایسنس‌ها (Credits & Licenses)

- **سپاس ویژه از رضا ([Reza2kn](https://huggingface.co/Reza2kn))**: Nava's real-time offline Persian transcription is made possible by the open-source **[Shenava-Rizeh v1.6 (`Reza2kn/Shenava-Rizeh-v1.6-sherpa-onnx`)](https://huggingface.co/Reza2kn/Shenava-Rizeh-v1.6-sherpa-onnx)** streaming Zipformer2 model (Apache-2.0). Huge gratitude to Reza for building and freely sharing this model with the Persian community.
- **[k2-fsa / sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx)** & `react-native-sherpa-onnx` (Apache-2.0) — on-device streaming ASR runtime.
- **[Dastkhat Font](https://github.com/dastyar-io/dastkhat-font)** by Dastyar (SIL OFL 1.1) — open-source Persian UI typography.
- **Nava** source code is released under the **[Apache-2.0 License](LICENSE)** by **[Nimruz Group (nimruz.site)](https://nimruz.site)**.
