# Goal & Roadmap — نوا (Nava)

## Vision & North Star
Build the best **100% free, 100% offline, privacy-first Persian live-captioning and communication app** for Deaf and Hard-of-Hearing (D/HoH) people on Android.

A Deaf Persian user should be able to pull out their phone anywhere — in a doctor's office, bank, university lecture, taxi, family gathering, or offline underground — tap one button, and immediately read clear, real-time Persian captions of what people around them are saying, reply effortlessly via a high-contrast flip-screen card or TTS, get alerted by vibration + screen flash when someone calls their name, and read Telegram/WhatsApp voice messages without ever sending a single byte of audio to a server.

---

## Core Product Pillars
1. **Zero-Friction Live Captions**: Instant launch, 1-tap start/stop, minimal distraction, readable at arm's length with instant font-size and contrast controls.
2. **Editorial Calm & Native Craft**: Built on Karo's design system (`IRANYekanX`, warm paper/OLED black/cream tokens, smooth Reanimated gesture sheets, crisp Lucide icons, subtle haptics) so the app feels thoughtfully designed — not like a clinical or generic accessibility utility.
3. **Two-Way Real-World Communication**: Fullscreen Hero reply board, 180° table-flip rotation, customizable quick phrases, and offline Persian TTS.
4. **Proactive Attention & Safety**: Custom Name/Keyword alerts with distinct haptic patterns, screen-border visual flash, and inline highlights.
5. **Voice-Note Liberation**: Turn Telegram/WhatsApp Persian voice notes into readable text completely offline via Android Share Sheet (`Share → نوا`) or file picker.
6. **Own-Model Future**: Pluggable ONNX ASR engine (`src/asr/models.ts`) starting with open-source **Shenava Rizeh v1.6** (60M Int8 streaming Zipformer2, Apache-2.0) and engineered to swap in our own distilled **Nava Mobile** streaming Persian model once trained.

---

## Current Status (Milestone 2 — Karo Design System Migration)
- [x] Offline streaming Persian ASR working live on physical Android hardware (`Samsung Galaxy A54`, `arm64-v8a`)
- [x] Bundled `Shenava-Rizeh-v1.6` Int8 ONNX (~64 MB) inside APK for zero-internet first launch
- [x] Live captions with turn-time dividers, tap-to-bookmark, long-press-to-copy, jump-to-live, keep-screen-awake
- [x] Two-Way Reply Card with Hero board, 180° flip, quick phrases, offline TTS
- [x] Keyword/Name alerts (haptic pattern + visual border flash + inline highlight)
- [x] Offline audio file transcription + Android Share Sheet intent (`NavaShareModule.kt`)
- [x] Local searchable conversation history + Incognito mode
- [x] Complete UI/UX migration to Karo's stack (`NativeWind v4`, `IRANYekanX`, `lucide-react-native`, `Reanimated`, `Gesture Handler`, drag-to-dismiss `Sheet`, `FullSheet`, `DialogHost`, 3 themes)

---

## Next Milestones & Polish Backlog

### Phase 1 — UI/UX Polish (Current Priority)
- [ ] **Visual audit & polish across all 3 themes** (OLED Dark, Warm Paper Light, High-Contrast Yellow) on every screen: Main Live Caption, Quick Display Sheet, Reply Card (normal + fullscreen + 180° flipped), Audio Transcribe, History (empty + populated + detail), Settings, and DialogHost.
- [ ] **Micro-interactions & motion**:
  - Subtle pulsing/breathing live indicator while listening (respecting `reducedMotion`).
  - Smooth Reanimated transitions for `AudioLevelMeter` bars and toast appearance.
  - Polished live-caption arrival rhythm (tentative vs finalized line transition without jarring jumps).
- [ ] **App branding & native assets**:
  - Custom Nava app icon, adaptive icon foreground/monochrome, and light/dark native splash screen (matching Karo's crisp flat minimal branding standard).
- [ ] **First-run onboarding (optional, skippable, ultra-fast)**:
  - 1-screen welcome letting the user add their own name for Name Alerts and pick their preferred theme + text size right away.
- [ ] **Cleanup unused legacy dependencies**:
  - Remove `@expo-google-fonts/vazirmatn` and `@expo/vector-icons` from `package.json` once confirmed nothing imports them.

### Phase 1.5 — Offline Speaker Diarization (Key Differentiator — Next Up!)
- [ ] **Live Streaming Speaker Diarization** (`گوینده ۱`, `گوینده ۲`, ... with subtle color pills & tap-to-rename like `دکتر` / `استاد` / `مامان`):
  - **Already available natively**: `com.k2fsa.sherpa.onnx.SpeakerEmbeddingExtractor`, `SpeakerEmbeddingManager`, `OfflineSpeakerDiarization`, and `AudioTagging` are already compiled inside the bundled `sherpa-onnx` Android AAR (`classes.jar`).
  - Expose via a lightweight Expo config plugin Kotlin module (`plugins/withSpeakerDiarization.js`, similar to `withAudioShareIntent.js`) — zero C++ builds required.
  - Pair with a compact language-agnostic speaker embedding ONNX model (~15–25 MB, e.g., `nemo_en_titanet_small` or `3dspeaker_speech_eres2net_base`), running once per utterance (~15–40 ms on phone CPU) with online cosine-similarity clustering and short-utterance smoothing.
- [ ] **Voice-Note / Recorded Audio Diarization**: Use `OfflineSpeakerDiarization` (pyannote segmentation ~5 MB + same speaker embedding model) in `AudioTranscribeModal` to label speakers in multi-person voice notes and recorded meetings.

### Phase 2 — Persian ASR Quality & Real-World Robustness
- [ ] **Field-test & tune live streaming quality**:
  - Evaluate endpoint silence thresholds (`rule1/2/3MinTrailingSilence`) so pauses feel natural in conversational Persian without cutting mid-sentence.
  - Investigate Shenava Rizeh v1.6 ONNX metadata note: *"mask English token block 32..1055 when decoding"* if stray English tokens appear in noisy environments.
  - Tune mic gain / noise gate in `src/asr/streamingEngine.ts` across quiet rooms vs loud cafes/streets.
  - Add optional Persian punctuation/spacing cleanup pass on finalized segments.
- [ ] **End-to-end test Android Share Sheet** from Telegram and WhatsApp (`.ogg` / `.opus` voice notes) in both cold-start and warm-app states.
- [ ] **Audio focus & background handling**: Gracefully pause/resume microphone when a phone call arrives or screen locks.

### Phase 3 — Release & Distribution
- [ ] Build & verify signed **Release APK** (`arm64-v8a` + `armeabi-v7a` if needed, with `enableMinifyInReleaseBuilds` & `enableShrinkResourcesInReleaseBuilds`) and test completely unplugged without Metro.
- [ ] Add `APP_VARIANT=dev` support (just like Karo) so dev builds can live side-by-side with the installed release app.
- [ ] Publish open-source release (GitHub Releases / Cafe Bazaar / Myket).

### Phase 4 — Nava Distilled Mobile Model Integration
- [ ] Export our own distilled Persian streaming model (from `nava2/`) to Int8 sherpa-onnx streaming format.
- [ ] Add model entry in `src/asr/models.ts`, benchmark WER + RTF + battery/thermals on mid-range Android phones against Shenava Rizeh v1.6, and promote as default.
