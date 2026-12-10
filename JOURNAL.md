# Engineering & Design Journal — نوا (Nava)

Chronological log of major milestones, technical discoveries, bugs fixed, and design iterations for the Nava mobile app (`app/`).

---

## 2026-12-09 — Milestone 2: Complete Migration to Karo Design System

### What Changed
- Inspected `xmannii/karo-app` and migrated Nava's entire UI layer to match Karo's stack and editorial craft:
  - Installed **NativeWind v4** (`nativewind@4.2.7`, `tailwindcss@3.4.19`, `tailwindcss-animate`, `react-native-css-interop`), `class-variance-authority`, `clsx`, `tailwind-merge`, `@rn-primitives/portal`, `@rn-primitives/slot`, `lucide-react-native`, `react-native-svg`, `react-native-reanimated`, `react-native-worklets`, `react-native-gesture-handler`, and `expo-localization`.
  - Bundled all 6 weights of **`IRANYekanXFaNum`** (300 Light → 800 ExtraBold) natively via `expo-font` in `app.json` and enabled true native RTL via `expo-localization` (`forcesRTL: true`).
  - Added `babel/lucide-direct-imports.js` to avoid bundling all ~1,600 Lucide icons in Metro.
  - Built Karo's CSS token system (`src/global.css` + `src/lib/theme.ts` + `src/lib/theme-context.tsx`):
    - **تاریک (OLED)**: `#000000` canvas, `#0E0E0E` / `#171717` / `#212121` elevation ladder, `#F4F2EA` foreground, `#DEDBC8` warm cream primary.
    - **روشن (کاغذی)**: `#F7F6F1` warm paper canvas, `#FFFFFF` cards, `#EFEDE5` / `#E5E2D6` surfaces, `#0A0A0A` ink, `#DEDBC8` cream hero/brand accent.
    - **کنتراست بالا (زرد)**: Preserved Deaf/HoH accessibility mode (`#000000` + `#FFE600` yellow + `#FFFFFF`) powered cleanly by NativeWind `vars()`.
  - Ported Karo's primitives into `src/components/ui/`: `text`, `button`, `card`, `badge`, `input` (with custom Persian placeholder overlay for Android), `switch`, `segmented`, `progress`, `sheet` (edge-to-edge Reanimated `Sheet` with `Gesture.Pan` drag-to-dismiss + `useAnimatedKeyboard`, plus `FullSheet`), `dialog-host` (replacing native `Alert.alert`), `list-group`, `section`, `empty-state` (with faded RTL ghost preview), and `screen-header`.
  - Redesigned `LiveCaptionScreen`, `CaptionView`, `AudioLevelMeter`, `ModelSetupBanner`, `ReplyCardModal` (Karo Hero display board), `AudioTranscribeModal`, `HistoryModal`, and `SettingsModal`.
  - Removed legacy `src/components/ui/Primitives.tsx` and `src/theme/themes.ts`.

### Issues Hit & Resolved
1. **Expo SDK 58 nested `babel-preset-expo`**: Metro failed with `Cannot find module 'babel-preset-expo'` when referenced by string in `babel.config.js`. Fixed by resolving via `require.resolve('babel-preset-expo', { paths: [require.resolve('expo')] })`.
2. **`src/types.d.ts` shadowed `src/types/index.ts`**: Moved `declare module '*.css';` into root `nativewind-env.d.ts` instead.
3. **RN 0.88 `ImageBackground is deprecated` LogBox toast**: Suppressed harmless upstream warning in `App.tsx` via `LogBox.ignoreLogs` so the bottom dock stays unobstructed in dev mode.

### Verification
- `npx tsc --noEmit`: 0 errors.
- Clean `expo prebuild --platform android --clean --no-install` + `gradlew app:assembleDebug -PreactNativeArchitectures=arm64-v8a` (`BUILD SUCCESSFUL`).
- Verified live on connected **Samsung Galaxy A54 5G (`R5CWC4JQYVN`)** via screenshot inspection: native `IRANYekanX`, native RTL layout, OLED black + cream palette, ghost-preview EmptyState, and docked `rounded-t-[28px]` bottom bar all rendering crisply with zero errors.
- **User feedback**: *"much better but still needs polishes etc"* — committed as clean Milestone 2 checkpoint before polish iterations.

---

## 2026-12-08 — Milestone 1: Functional Offline Streaming v1 + Zinc UI Baseline (commit `301bc87`)

### What Was Built
- Scaffolded Expo SDK 58 + React Native 0.88 TypeScript app in `app/`.
- Integrated `react-native-sherpa-onnx` v0.4.4 with `Reza2kn/Shenava-Rizeh-v1.6-sherpa-onnx` Int8 streaming Zipformer2 RNN-T (~64 MB total, Apache-2.0), bundled into APK assets via `plugins/withBundledModels.js` and `scripts/download-model.sh`.
- Built Android Share Sheet native module (`plugins/withAudioShareIntent.js` → `NavaShareModule.kt`) to receive Telegram/WhatsApp voice notes directly.
- Implemented all v1 Deaf/HoH features: live streaming captions, audio level indicator, Two-Way Reply Card (180° flip + quick phrases + offline TTS), keyword/name alerts (haptic + visual screen-border flash + highlight), offline audio file transcription, local searchable history, and Incognito mode.
- Completed an initial shadcn/ui Zinc restyle (using `StyleSheet` + `Vazirmatn` + `Ionicons`) and committed baseline `301bc87`.

### Critical Native Bugs Solved During v1 Bring-Up
1. **Android SDK 37 required by Expo SDK 58 AARs**: Gradle stalled auto-downloading SDK 37; solved by installing `"platforms;android-37.0"` and `"build-tools;37.0.0"` directly with `sdkmanager` under `JAVA_HOME=/opt/homebrew/opt/openjdk@17`.
2. **Asset extraction crash on dotted folder name**: `SherpaOnnxAssetHelper.kt` treated `shenava-rizeh-v1.6-streaming` as a single file because of the dot in `v1.6`. Renamed to `shenava-rizeh-v16-streaming`.
3. **Native SIGSEGV/abort on Start Listening**: `react-native-sherpa-onnx` v0.4.4 hardcoded `modelType = "zipformer"` (v1), failing on Zipformer2 ONNX metadata (`'attention_dims' does not exist`). Added permanent `scripts/patch-sherpa-onnx.js` (`postinstall`) setting `modelType = ""` for automatic ONNX metadata detection.
4. **Silence amplification**: Disabled `enableInputNormalization` on `OnlineRecognizer` (which amplified quiet rooms ~80×) in favor of noise-floor-aware gain in `streamingEngine.ts`.

### Verification
- Confirmed live offline Persian streaming speech-to-text works on user's Samsung Galaxy A54 (*"ok it works"*).

---

## 2026-12-10 — Milestone 3: v1 UX Polish, Brand Identity («نقطهٔ نوا»), Onboarding & Release Shrinking

### Fixes & UX Redesign
- **Fixed Hermes JS freeze / OOM**: Replaced `useColorScheme().setColorScheme()` in `useEffect` (which returned a new reference every render in NativeWind v4) with imperative `colorScheme.set()` in `src/lib/theme-context.tsx`, and added `useSafePadding()` (`Math.max(insets.top, StatusBar.currentHeight)`) so Android edge-to-edge headers never collide with the status bar.
- **Simplified themes**: Removed the high-contrast yellow theme (`high-contrast-yellow`) and auto-migrated stored settings back to `oled` / `warm-daylight`.
- **Focused transcription home**: Removed the unused Reply/TTS modal (`ReplyCardModal.tsx`), centered a large circular **شروع شنیدن** button with a calm bottom tagline when idle, added **ادامه شنیدن** + **شروع جدید** side by side after stopping, and added soft blueish-purple ambient cloud lighting (`AmbientBackdrop.tsx`).
- **Live inline Quick Display (`نمایش`)**: Replaced the dimmed modal with an inline dock drawer featuring 1-tap size presets (`کوچک / متوسط / بزرگ / خیلی بزرگ`), fine `-`/`+` stepper, line spacing, and 1-tap theme toggle while keeping live captions 100% visible above.
- **Tabbed Settings & About**: Organized Settings into 4 focused tabs (`نمایش`, `هشدارها`, `سیستم`, `درباره`) with `nimruz.site` mission, dynamic app version, and heartfelt credit to Reza (`Reza2kn`, Shenava-Rizeh).
- **True Persian (Jalali) calendar**: Added deterministic `gregorianToJalali()` in `src/utils/persian.ts` so History dates always display true Persian months on Android Hermes.
- **4-step interactive Onboarding (`OnboardingModal.tsx`)**: Welcome, live readability/theme setup, phone-performance decoding mode picker (`سریع و سبک` vs `دقیق‌تر Beam`), and name-alert + Android microphone permission.

### Brand Identity & Release Optimization
- Created **نقطهٔ نوا** (`#E59A1A` Saffron Gold on `#0B0B0D` Obsidian) lightweight brand kit in `../nava-brand/` (`board.png`, SVG suite, 3D amber-glass symbol) and applied all 6 production Android icon/adaptive-icon/splash/favicon PNGs to `app/assets/` + `NavaMark.tsx` in-app.
- Removed unused packages (`@expo-google-fonts/vazirmatn`, `@expo/vector-icons`, `expo-speech`) and added `plugins/withReleaseOptimization.js` (ProGuard keep rules for `sherpa-onnx` JNI) for slim `arm64-v8a` Release APK builds (`enableMinifyInReleaseBuilds`, `enableShrinkResourcesInReleaseBuilds`, `expo.useLegacyPackaging`).
