export type ThemeId = 'oled' | 'high-contrast-yellow' | 'warm-daylight';

export type LineSpacingPreset = 'compact' | 'comfortable' | 'spacious';

export interface CaptionSegment {
  id: string;
  text: string;
  timestamp: number;
  bookmarked: boolean;
  matchedKeywords: string[];
  /** Indicates a longer pause happened before this line (renders a clean paragraph break). */
  isNewTurn?: boolean;
}

export interface SavedSession {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  source: 'live' | 'audio-file';
  fileName?: string;
  segments: CaptionSegment[];
}

export interface KeywordAlertEvent {
  keyword: string;
  timestamp: number;
}

export interface AppSettings {
  theme: ThemeId;
  fontSize: number; // 18 to 56
  lineSpacing: LineSpacingPreset;
  keywords: string[];
  keywordVibration: boolean;
  keywordScreenFlash: boolean;
  speechStartHaptic: boolean;
  keepScreenAwake: boolean;
  reducedMotion: boolean;
  autoStartListening: boolean;
  incognitoMode: boolean;
  quickPhrases: string[];
  selectedModelId: string;
  decodingMethod: 'greedy_search' | 'modified_beam_search';
}

export interface AsrModelFileSpec {
  /** Local filename inside the model directory (must match sherpa-onnx scanner expectations). */
  localName: string;
  /** Remote path/URL to download if not bundled in APK assets. */
  remoteUrl: string;
  /** Approximate size in bytes for progress estimation when Content-Length is missing. */
  approxBytes: number;
}

export interface AsrModelSpec {
  id: string;
  nameFa: string;
  shortNameFa: string;
  descriptionFa: string;
  family: 'shenava' | 'nava';
  /** Folder name under assets/models/ and documentDirectory/models/ */
  folderName: string;
  modelType: 'transducer' | 'paraformer' | 'zipformer2_ctc' | 'nemo_ctc';
  sampleRate: number;
  approxSizeLabelFa: string;
  license: string;
  streaming: boolean;
  comingSoon?: boolean;
  files: AsrModelFileSpec[];
}

export type AudioLevelStatus = 'silent' | 'too-quiet' | 'good' | 'loud';

export interface AudioMetrics {
  /** Smoothed normalized level 0..1 for visual bars */
  level: number;
  /** Short-term RMS 0..1 */
  rms: number;
  status: AudioLevelStatus;
}

export interface SharedAudioIntent {
  uri: string;
  fileName?: string;
  mimeType?: string;
}
