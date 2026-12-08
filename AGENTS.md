# Agent Guide — نوا (Nava Mobile App)

Read this file first before modifying anything inside `app/`. Also check [GOAL.md](GOAL.md) for the product vision & polish roadmap, and [JOURNAL.md](JOURNAL.md) for chronological history, solved bugs, and design decisions.

---

## 1. Product Constraints (Non-Negotiable)
- **Mission**: **نوا (Nava)** is a **100% free, 100% offline** Android-first Persian live-captioning and two-way communication app for **Deaf and Hard-of-Hearing (D/HoH)** Persian speakers.
- **No cloud dependency**: Speech recognition, audio decoding, history, TTS, and UI assets must work completely offline. Never add mandatory accounts, trackers, paywalls, or cloud ASR calls.
- **Language & Direction**: Persian-only UI, forced native RTL (`expo-localization` with `forcesRTL: true`). Use logical Tailwind classes (`flex-row`, `ps-*`, `pe-*`, `start`/`end`) — do **not** manually hack `flex-row-reverse` unless overriding a specific LTR element.
- **Accessibility first**: Every visual polish must preserve or improve readability for D/HoH and low-vision users: instant font scaling (`18–56`), 3 line-spacing presets, 3 themes (OLED Dark, Warm Paper Light, High-Contrast Yellow), haptic alerts, visual screen-border flash, and zero clutter on the live caption canvas.

---

## 2. Tech & Design System Stack (Karo Design System)

Nava adopts the exact UI architecture and editorial design language of `xmannii/karo-app`:

| Layer | Implementation | Key Files |
|---|---|---|
| Framework | Expo SDK 58, React 19.3, React Native 0.88, TypeScript 6 | `package.json`, `app.json` |
| Styling | NativeWind v4 (`tailwindcss` 3.4.19 + `tailwindcss-animate` + `cva` + `cn`) | `tailwind.config.js`, `src/global.css`, `src/lib/utils.ts` |
| Themes | 3 modes: `oled` (Karo Dark), `warm-daylight` (Karo Light), `high-contrast-yellow` (OLED + `#FFE600` via NativeWind `vars()`) | `src/lib/theme.ts`, `src/lib/theme-context.tsx` |
| Typography | `IRANYekanXFaNum` (6 weights: 300–800) registered natively via `expo-font` | `assets/fonts/`, `app.json` |
| Icons | `lucide-react-native` + direct-import Babel plugin (avoids bundling all ~1,600 icons) | `babel/lucide-direct-imports.js`, `babel.config.js` |
| Sheets & Dialogs | Edge-to-edge `<PortalHost />` drawers (`Sheet` with `Gesture.Pan` drag-to-dismiss + `useAnimatedKeyboard`, `FullSheet`, `DialogHost`) — avoid stock RN `<Modal>` and `Alert.alert` | `src/components/ui/sheet.tsx`, `src/components/ui/dialog-host.tsx` |
| UI Primitives | `Text` (`TextClassContext`), `Button`, `Card`, `Badge`, `Input` (custom Persian placeholder overlay), `Switch`, `Segmented`, `Progress`, `ListGroup`, `Section`, `EmptyState`, `ScreenHeader` | `src/components/ui/*` |
| Offline ASR | `react-native-sherpa-onnx` (`OnlineRecognizer` + `createPcmLiveStream` + FFmpeg `decodeAudioFileToFloatSamples`) | `src/asr/*` |
| Native Plugins | Bundles `bundled-models/` into APK assets + Android Share Sheet target (`ACTION_SEND` for `audio/*` & `application/ogg`) | `plugins/withBundledModels.js`, `plugins/withAudioShareIntent.js` |

### Visual Design Principles (Karo Aesthetic)
- **Palette**: Warm editorial paper (`#F7F6F1`) + pure white cards + warm cream `#DEDBC8` + near-black `#0A0A0A` in Light mode; pure OLED `#000000` + stepped `#0E0E0E` / `#171717` / `#212121` surfaces + warm off-white `#F4F2EA` + cream `#DEDBC8` primary in Dark mode; `#000000` + `#FFE600` yellow + `#FFFFFF` in High-Contrast mode.
- **Surfaces over shadows**: Use stepped surface fills (`bg-background` → `bg-card`/`bg-surface-1` → `bg-surface-2` → `bg-surface-3`) and `1px` `border-border` hairlines rather than heavy elevation shadows.
- **Radii**: `rounded-xl` (`20px`) for cards/hero boards/primary dock CTA, `rounded-t-[28px]` for docked bottom bar & bottom sheets, `rounded-full` for icon buttons (`bg-surface-2`), badges, switches, and segmented controls.
- **Haptics**: Tactile feedback via `expo-haptics` (`selectionAsync` on taps/toggles, `Light` impact on `Button`, distinct vibration patterns in `src/utils/haptics.ts` for speech-start and keyword alerts).

---

## 3. Repository & Code Map

```text
app/
├── App.tsx                          # Root GestureHandlerRootView + SafeAreaProvider + global.css
├── app.json                         # Expo config, IRANYekanX fonts, forcesRTL, SDK 37, custom plugins
├── babel.config.js                  # NativeWind + nested babel-preset-expo resolver + lucide-direct-imports
├── metro.config.js                  # withNativeWind(config, { input: './src/global.css' })
├── tailwind.config.js               # Karo semantic HSL color tokens, IRANYekanX font, radii
├── plugins/
│   ├── withBundledModels.js         # Copies bundled-models/ into android/app/src/main/assets/models/
│   └── withAudioShareIntent.js      # Generates NavaShareModule.kt + ACTION_SEND audio intent filter
├── scripts/
│   ├── download-model.sh            # Downloads Shenava-Rizeh-v1.6 Int8 ONNX files into bundled-models/
│   └── patch-sherpa-onnx.js         # postinstall patch: sets modelType = "" so Zipformer2 auto-detects
└── src/
    ├── global.css                   # :root & .dark:root HSL variables (Karo palette)
    ├── types/index.ts               # Core types (AppSettings, CaptionSegment, SavedSession, AsrModelSpec)
    ├── lib/
    │   ├── theme.ts                 # THEME hex mirrors + HIGH_CONTRAST_VARS + CONTENT layout helpers
    │   ├── theme-context.tsx        # NavaThemeProvider syncing NativeWind colorScheme + high-contrast vars
    │   ├── dialog.ts                # Imperative confirmDialog() store for DialogHost
    │   └── utils.ts                 # cn() helper (clsx + tailwind-merge)
    ├── asr/
    │   ├── models.ts                # Pluggable model registry (Shenava Rizeh v1.6 + Nava placeholder)
    │   ├── modelManager.ts          # Asset vs local file check, resumable download, delete
    │   ├── streamingEngine.ts       # NavaAsrController: mic PCM streaming + audio file decoding
    │   └── shareIntent.ts           # JS bridge to NavaShareModule for Telegram/WhatsApp voice shares
    ├── storage/storage.ts           # AsyncStorage persistence for settings & local session history
    ├── utils/
    │   ├── persian.ts               # Persian digits, time/date formatting, keyword matching & highlighting
    │   └── haptics.ts               # Accessibility haptic patterns (keyword alert, speech start, actions)
    ├── screens/
    │   └── LiveCaptionScreen.tsx    # Main workspace, header, docked bottom bar, quick-display Sheet
    └── components/
        ├── ui/                      # Karo design primitives (button, text, card, sheet, dialog-host, etc.)
        ├── CaptionView.tsx          # Live caption stream, EmptyState, turn dividers, bookmarks, jump-to-live
        ├── AudioLevelMeter.tsx      # Acoustic level strip (visible only while listening)
        ├── ModelSetupBanner.tsx     # Fallback one-time offline model download card
        ├── ReplyCardModal.tsx       # Two-way Hero display board, 180° flip, TTS, quick phrases
        ├── AudioTranscribeModal.tsx # Offline voice-note / file transcription + share target view
        ├── HistoryModal.tsx         # Searchable local archive + bookmark filter + session reader
        └── SettingsModal.tsx        # Themes, typography, keyword alerts, privacy, quick phrases, ASR engine
```

---

## 4. Local macOS Toolchain & Commands

The user's machine uses Homebrew Android Commandline Tools + OpenJDK 17 (default `java` on PATH is OpenJDK 25, which breaks Gradle — always set `JAVA_HOME`):

```bash
export JAVA_HOME=/opt/homebrew/opt/openjdk@17
export ANDROID_HOME=/opt/homebrew/share/android-commandlinetools
export ADB=$ANDROID_HOME/platform-tools/adb
```

### Typecheck (fast, always run after edits)
```bash
cd app && npx tsc --noEmit
```

### Start Metro Dev Server (JS/TS UI edits hot-reload immediately)
```bash
cd app && npx expo start --localhost --port 8081 --clear
```
Ensure USB reverse tunnel is active so the phone reaches Metro:
```bash
$ADB reverse tcp:8081 tcp:8081
```

### Native Android Rebuild (only needed when adding/changing native deps, fonts, or config plugins)
```bash
cd app
npx expo prebuild --platform android --clean --no-install
node scripts/patch-sherpa-onnx.js
cd android
JAVA_HOME=/opt/homebrew/opt/openjdk@17 ANDROID_HOME=/opt/homebrew/share/android-commandlinetools \
  ./gradlew app:assembleDebug -PreactNativeArchitectures=arm64-v8a
$ADB install -r app/build/outputs/apk/debug/app-debug.apk
$ADB shell am force-stop ir.nimruz.nava
$ADB shell am start -n ir.nimruz.nava/.MainActivity
```

### Release APK (standalone, no Metro needed)
```bash
cd app/android
JAVA_HOME=/opt/homebrew/opt/openjdk@17 ANDROID_HOME=/opt/homebrew/share/android-commandlinetools \
  ./gradlew app:assembleRelease -PreactNativeArchitectures=arm64-v8a
```

---

## 5. Critical Gotchas (Do Not Re-Introduce!)

1. **No dots in bundled model folder names**: `SherpaOnnxAssetHelper.kt` in `react-native-sherpa-onnx` checks `pathParts.any { it.contains(".") && !it.startsWith(".") }` and treats directories with dots (like `v1.6`) as single files, crashing asset extraction. Always use dot-free folder names (`shenava-rizeh-v16-streaming`).
2. **Zipformer2 native crash (`patch-sherpa-onnx.js`)**: `react-native-sherpa-onnx` v0.4.4 hardcodes `modelType = "zipformer"` (v1), which aborts with `'attention_dims' does not exist in the metadata` on Zipformer2 models like Shenava Rizeh v1.6. `scripts/patch-sherpa-onnx.js` (wired to `package.json` `postinstall`) sets `modelType = ""` so sherpa-onnx auto-detects `zipformer2` from ONNX metadata. Always verify it ran after `npm install` or `prebuild`.
3. **Nested `babel-preset-expo` in Expo SDK 58**: `babel.config.js` resolves `babel-preset-expo` via `require.resolve('babel-preset-expo', { paths: [require.resolve('expo')] })`. Do not replace it with bare `'babel-preset-expo'` unless installed as a direct devDependency.
4. **Silence amplification in `streamingEngine.ts`**: Keep `enableInputNormalization: false` when creating `OnlineRecognizer` (sherpa-onnx's built-in normalizer amplifies quiet room silence ~80×). Custom noise-floor-aware gain is handled in `streamingEngine.ts`.
5. **Android SDK 37**: Expo SDK 58 AARs require `compileSdkVersion: 37` (`platforms;android-37.0` and `build-tools;37.0.0`). Do not downgrade `compileSdkVersion` to 36.
6. **Android `TextInput` placeholder font**: Android ignores `fontFamily` on native `TextInput` placeholders. Always use `src/components/ui/input.tsx`, which draws an `IRANYekanX` overlay placeholder cleanly.
7. **Android centered Persian text clipping**: On Samsung/Android `StaticLayout`, centered Persian `<Text>` can clip the last word unless `w-full` (`width: '100%'`) is set.
8. **Gitignored generated folders**: `android/`, `ios/`, `node_modules/`, and `bundled-models/` are intentionally gitignored. Run `./scripts/download-model.sh` if setting up a fresh clone.
