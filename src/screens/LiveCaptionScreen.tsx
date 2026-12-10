import { PortalHost } from '@rn-primitives/portal';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import {
  activateKeepAwakeAsync,
  deactivateKeepAwake,
} from 'expo-keep-awake';
import { StatusBar } from 'expo-status-bar';
import {
  AlertCircle,
  Bell,
  FileAudio,
  History,
  Mic,
  Minus,
  Moon,
  PictureInPicture2,
  Plus,
  Settings,
  Square,
  Sun,
  Trash2,
  Type,
  X,
  type LucideIcon,
} from 'lucide-react-native';
import * as React from 'react';
import {
  ActivityIndicator,
  Animated,
  Pressable,
  StyleSheet,
  Text as RNText,
  View,
} from 'react-native';
import type { ModelPathConfig } from 'react-native-sherpa-onnx';

import {
  getLiveCaptionCapabilities,
  startBackgroundMicCaption,
  startInternalAudioCaption,
  stopBackgroundCaptionService,
  subscribeToBackgroundCaptions,
  syncBackgroundCaptionConfig,
  type BackgroundCaptionMode,
} from '@/asr/liveCaptionService';
import {
  checkModelAvailability,
  deleteDownloadedModel,
  downloadModel,
  type ModelDownloadProgress,
} from '@/asr/modelManager';
import { getModelSpec } from '@/asr/models';
import {
  getInitialSharedAudio,
  subscribeToSharedAudio,
} from '@/asr/shareIntent';
import {
  NavaAsrController,
  requestMicrophonePermission,
} from '@/asr/streamingEngine';
import { AmbientBackdrop } from '@/components/AmbientBackdrop';
import { AudioLevelMeter } from '@/components/AudioLevelMeter';
import { AudioTranscribeModal } from '@/components/AudioTranscribeModal';
import { CaptionView } from '@/components/CaptionView';
import { FloatingModeModal } from '@/components/FloatingModeModal';
import { HistoryModal } from '@/components/HistoryModal';
import { ModelSetupBanner } from '@/components/ModelSetupBanner';
import { NavaMark } from '@/components/NavaMark';
import { OnboardingModal } from '@/components/OnboardingModal';
import { SettingsModal } from '@/components/SettingsModal';
import { Badge } from '@/components/ui/badge';
import { DialogHost } from '@/components/ui/dialog-host';
import { Segmented } from '@/components/ui/segmented';
import { Text } from '@/components/ui/text';
import { CONTENT, LINE_SPACING_MULTIPLIER } from '@/lib/theme';
import {
  NavaThemeProvider,
  useSafePadding,
  useThemeColors,
} from '@/lib/theme-context';
import { cn } from '@/lib/utils';
import {
  clearAllHistory,
  DEFAULT_SETTINGS,
  deleteSession,
  loadHistory,
  loadSettings,
  saveSettings,
  upsertSession,
} from '@/storage/storage';
import type {
  AppSettings,
  AudioMetrics,
  CaptionSegment,
  KeywordAlertEvent,
  LineSpacingPreset,
  SavedSession,
  SharedAudioIntent,
} from '@/types';
import {
  triggerActionHaptic,
  triggerKeywordAlertHaptic,
  triggerSelectionHaptic,
  triggerSpeechStartHaptic,
  triggerSuccessHaptic,
} from '@/utils/haptics';
import {
  findMatchedKeywords,
  formatPersianTime,
  toPersianDigits,
} from '@/utils/persian';

const INITIAL_METRICS: AudioMetrics = {
  level: 0,
  rms: 0,
  status: 'silent',
};

const KEEP_AWAKE_TAG = 'nava-live-captions';

const LINE_SPACING_SEGMENTS: Array<{ value: LineSpacingPreset; label: string }> = [
  { value: 'compact', label: 'فشرده' },
  { value: 'comfortable', label: 'راحت' },
  { value: 'spacious', label: 'خیلی باز' },
];

const FONT_SIZE_PRESETS: Array<{ label: string; size: number }> = [
  { label: 'کوچک', size: 22 },
  { label: 'متوسط', size: 28 },
  { label: 'بزرگ', size: 36 },
  { label: 'خیلی بزرگ', size: 46 },
];

export const LiveCaptionScreen: React.FC = () => {
  const [settings, setSettings] = React.useState<AppSettings>(DEFAULT_SETTINGS);
  const [settingsLoaded, setSettingsLoaded] = React.useState(false);

  const [history, setHistory] = React.useState<SavedSession[]>([]);

  React.useEffect(() => {
    let mounted = true;
    void (async () => {
      const [loadedSettings, loadedHistory] = await Promise.all([
        loadSettings(),
        loadHistory(),
      ]);
      if (!mounted) return;
      setSettings(loadedSettings);
      setHistory(loadedHistory);
      setSettingsLoaded(true);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const handleUpdateSettings = React.useCallback(
    (patch: Partial<AppSettings>) => {
      setSettings((prev) => {
        const next = { ...prev, ...patch };
        void saveSettings(next);
        return next;
      });
    },
    [],
  );

  return (
    <NavaThemeProvider themeId={settings.theme}>
      <LiveCaptionWorkspace
        settings={settings}
        settingsLoaded={settingsLoaded}
        history={history}
        setHistory={setHistory}
        onUpdateSettings={handleUpdateSettings}
      />
      <PortalHost />
      <DialogHost />
    </NavaThemeProvider>
  );
};

interface WorkspaceProps {
  settings: AppSettings;
  settingsLoaded: boolean;
  history: SavedSession[];
  setHistory: React.Dispatch<React.SetStateAction<SavedSession[]>>;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
}

const LiveCaptionWorkspace: React.FC<WorkspaceProps> = ({
  settings,
  settingsLoaded,
  history,
  setHistory,
  onUpdateSettings,
}) => {
  const colors = useThemeColors();
  const safe = useSafePadding();

  const [segments, setSegments] = React.useState<CaptionSegment[]>([]);
  const [partialText, setPartialText] = React.useState('');
  const [audioMetrics, setAudioMetrics] =
    React.useState<AudioMetrics>(INITIAL_METRICS);

  const [modelReady, setModelReady] = React.useState(false);
  const [modelSource, setModelSource] = React.useState<'asset' | 'file' | null>(
    null,
  );
  const [modelPathConfig, setModelPathConfig] =
    React.useState<ModelPathConfig | null>(null);
  const [isCheckingModel, setIsCheckingModel] = React.useState(true);
  const [isDownloadingModel, setIsDownloadingModel] = React.useState(false);
  const [downloadProgress, setDownloadProgress] =
    React.useState<ModelDownloadProgress | null>(null);
  const [modelError, setModelError] = React.useState<string | null>(null);

  const [isListening, setIsListening] = React.useState(false);
  const [isStartingEngine, setIsStartingEngine] = React.useState(false);
  const [runtimeError, setRuntimeError] = React.useState<string | null>(null);

  const [keywordAlert, setKeywordAlert] =
    React.useState<KeywordAlertEvent | null>(null);
  const [toastMessage, setToastMessage] = React.useState<string | null>(null);
  const [quickStyleOpen, setQuickStyleOpen] = React.useState(false);

  // Background / Floating Overlay Service state
  const [bgState, setBgState] = React.useState<{
    running: boolean;
    mode: BackgroundCaptionMode;
    overlayVisible: boolean;
  }>({ running: false, mode: 'idle', overlayVisible: false });

  // Sheets
  const [floatingModalVisible, setFloatingModalVisible] = React.useState(false);
  const [audioModalVisible, setAudioModalVisible] = React.useState(false);
  const [historyModalVisible, setHistoryModalVisible] = React.useState(false);
  const [settingsModalVisible, setSettingsModalVisible] = React.useState(false);
  const [pendingSharedAudio, setPendingSharedAudio] =
    React.useState<SharedAudioIntent | null>(null);

  const controllerRef = React.useRef<NavaAsrController | null>(null);
  const downloadAbortRef = React.useRef<AbortController | null>(null);
  const currentSessionIdRef = React.useRef<string>(`session_${Date.now()}`);
  const lastKeywordFireRef = React.useRef<Record<string, number>>({});
  const settingsRef = React.useRef<AppSettings>(settings);
  const toastTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const flashOpacity = React.useRef(new Animated.Value(0)).current;

  settingsRef.current = settings;

  const activeModelSpec = getModelSpec(settings.selectedModelId);

  const getController = () => {
    if (!controllerRef.current) {
      controllerRef.current = new NavaAsrController();
    }
    return controllerRef.current;
  };

  const showToast = React.useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
    }, 2200);
  }, []);

  const triggerKeywordAlert = React.useCallback(
    (keyword: string) => {
      const now = Date.now();
      const lastFired = lastKeywordFireRef.current[keyword] ?? 0;
      if (now - lastFired < 5000) return;
      lastKeywordFireRef.current[keyword] = now;

      setKeywordAlert({ keyword, timestamp: now });

      if (settingsRef.current.keywordVibration) {
        triggerKeywordAlertHaptic();
      }

      if (settingsRef.current.keywordScreenFlash) {
        flashOpacity.stopAnimation();
        if (settingsRef.current.reducedMotion) {
          flashOpacity.setValue(0.9);
          setTimeout(() => flashOpacity.setValue(0), 1200);
        } else {
          Animated.sequence([
            Animated.timing(flashOpacity, {
              toValue: 1,
              duration: 140,
              useNativeDriver: true,
            }),
            Animated.timing(flashOpacity, {
              toValue: 0.2,
              duration: 180,
              useNativeDriver: true,
            }),
            Animated.timing(flashOpacity, {
              toValue: 1,
              duration: 140,
              useNativeDriver: true,
            }),
            Animated.timing(flashOpacity, {
              toValue: 0,
              duration: 500,
              useNativeDriver: true,
            }),
          ]).start();
        }
      }

      setTimeout(() => {
        setKeywordAlert((prev) =>
          prev && prev.timestamp === now ? null : prev,
        );
      }, 4500);
    },
    [flashOpacity],
  );

  // Check offline model availability
  const refreshModelAvailability = React.useCallback(async () => {
    setIsCheckingModel(true);
    setModelError(null);
    try {
      const status = await checkModelAvailability(activeModelSpec);
      if (status.ready) {
        setModelReady(true);
        setModelSource(status.source);
        setModelPathConfig(status.config);
      } else {
        setModelReady(false);
        setModelSource(null);
        setModelPathConfig(null);
      }
    } catch {
      setModelReady(false);
      setModelSource(null);
      setModelPathConfig(null);
    } finally {
      setIsCheckingModel(false);
    }
  }, [activeModelSpec]);

  React.useEffect(() => {
    void refreshModelAvailability();
  }, [refreshModelAvailability]);

  // Receive Android Share Sheet voice notes (Telegram / WhatsApp)
  React.useEffect(() => {
    void (async () => {
      const initial = await getInitialSharedAudio();
      if (initial) {
        setPendingSharedAudio(initial);
        setAudioModalVisible(true);
      }
    })();

    const unsub = subscribeToSharedAudio((shared) => {
      setPendingSharedAudio(shared);
      setAudioModalVisible(true);
    });
    return unsub;
  }, []);

  // Keep screen awake while live captioning is active
  React.useEffect(() => {
    if (isListening && settings.keepScreenAwake) {
      void activateKeepAwakeAsync(KEEP_AWAKE_TAG);
    } else {
      void deactivateKeepAwake(KEEP_AWAKE_TAG);
    }
    return () => {
      void deactivateKeepAwake(KEEP_AWAKE_TAG);
    };
  }, [isListening, settings.keepScreenAwake]);

  // Save session locally (unless incognito)
  React.useEffect(() => {
    if (settings.incognitoMode || segments.length === 0) return;
    const firstLine = segments[0]?.text ?? 'گفتگوی زنده';
    const title =
      firstLine.length > 42 ? `${firstLine.slice(0, 42)}…` : firstLine;
    const session: SavedSession = {
      id: currentSessionIdRef.current,
      title,
      createdAt: segments[0]?.timestamp ?? Date.now(),
      updatedAt: segments[segments.length - 1]?.timestamp ?? Date.now(),
      source: 'live',
      segments,
    };
    void upsertSession(session).then(setHistory);
  }, [segments, settings.incognitoMode, setHistory]);

  // Cleanup on unmount
  React.useEffect(() => {
    return () => {
      downloadAbortRef.current?.abort();
      void controllerRef.current?.dispose();
    };
  }, []);

  const appendFinalSegment = React.useCallback(
    (text: string, isNewTurn: boolean) => {
      const cleaned = text.trim();
      if (!cleaned) return;
      const matched = findMatchedKeywords(
        cleaned,
        settingsRef.current.keywords,
      );
      if (matched.length > 0) {
        triggerKeywordAlert(matched[0]!);
      }
      const seg: CaptionSegment = {
        id: `seg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        text: cleaned,
        timestamp: Date.now(),
        bookmarked: false,
        matchedKeywords: matched,
        isNewTurn,
      };
      setSegments((prev) => [...prev, seg]);
    },
    [triggerKeywordAlert],
  );

  const handleStartListening = React.useCallback(async () => {
    if (!modelReady || !modelPathConfig) {
      setRuntimeError('ابتدا مدل آفلاین فارسی را دریافت کنید.');
      return;
    }
    if (isListening || isStartingEngine) return;

    triggerActionHaptic();
    setQuickStyleOpen(false);
    setRuntimeError(null);
    setIsStartingEngine(true);

    try {
      if (bgState.running) {
        await stopBackgroundCaptionService();
      }
      const controller = getController();
      await controller.ensureLoaded(
        activeModelSpec,
        modelPathConfig,
        settingsRef.current.decodingMethod,
      );

      await controller.startListening({
        onPartialText: (text) => {
          setPartialText(text);
          if (text) {
            const matched = findMatchedKeywords(
              text,
              settingsRef.current.keywords,
            );
            if (matched.length > 0) {
              triggerKeywordAlert(matched[0]!);
            }
          }
        },
        onFinalText: (text, isNewTurn) => {
          appendFinalSegment(text, isNewTurn);
        },
        onAudioMetrics: (metrics) => {
          setAudioMetrics(metrics);
        },
        onSpeechStart: () => {
          if (settingsRef.current.speechStartHaptic) {
            triggerSpeechStartHaptic();
          }
        },
        onError: (msg) => {
          setRuntimeError(msg);
        },
      });

      setIsListening(true);
    } catch (err) {
      setRuntimeError(
        err instanceof Error ? err.message : 'خطا در شروع شنیدن زنده.',
      );
      setIsListening(false);
    } finally {
      setIsStartingEngine(false);
    }
  }, [
    activeModelSpec,
    appendFinalSegment,
    bgState.running,
    isListening,
    isStartingEngine,
    modelPathConfig,
    modelReady,
    triggerKeywordAlert,
  ]);

  const handleStopListening = React.useCallback(async () => {
    if (!isListening) return;
    triggerActionHaptic();
    const controller = getController();
    await controller.stopListening((flushed) => {
      appendFinalSegment(flushed, false);
    });
    setIsListening(false);
    setPartialText('');
    setAudioMetrics(INITIAL_METRICS);
  }, [appendFinalSegment, isListening]);

  // Sync user settings (keywords, overlay size, decoding mode, vibration) to native Foreground Service
  React.useEffect(() => {
    if (!settingsLoaded) return;
    void syncBackgroundCaptionConfig(settings);
  }, [
    settingsLoaded,
    settings.keywords,
    settings.fontSize,
    settings.decodingMethod,
    settings.keywordVibration,
  ]);

  // Subscribe to native background/floating caption service events & hydrate initial running state
  React.useEffect(() => {
    let mounted = true;
    void getLiveCaptionCapabilities().then((caps) => {
      if (!mounted) return;
      setBgState({
        running: caps.running,
        mode: caps.mode,
        overlayVisible: caps.overlayVisible,
      });
    });

    const unsub = subscribeToBackgroundCaptions((ev) => {
      if (ev.type === 'state') {
        setBgState({
          running: ev.running,
          mode: ev.mode,
          overlayVisible: ev.overlayVisible,
        });
        if (!ev.running) {
          setPartialText('');
        }
      } else if (ev.type === 'partial') {
        setPartialText(ev.text);
      } else if (ev.type === 'final') {
        appendFinalSegment(ev.text, ev.isNewTurn);
      } else if (ev.type === 'keyword') {
        triggerKeywordAlert(ev.keyword);
      } else if (ev.type === 'error') {
        setRuntimeError(ev.message);
      }
    });

    return () => {
      mounted = false;
      unsub();
    };
  }, [appendFinalSegment, triggerKeywordAlert]);

  const handleStartBackgroundMic = React.useCallback(
    async (showOverlay: boolean) => {
      const granted = await requestMicrophonePermission();
      if (!granted) {
        setRuntimeError('دسترسی میکروفون داده نشد.');
        return;
      }
      if (isListening) {
        await handleStopListening();
      }
      await syncBackgroundCaptionConfig(settingsRef.current);
      const started = await startBackgroundMicCaption(showOverlay);
      if (started) {
        triggerActionHaptic();
        showToast(
          showOverlay
            ? 'پنجره شناور (میکروفون) فعال شد'
            : 'شنیدن در پس‌زمینه فعال شد',
        );
      }
    },
    [handleStopListening, isListening, showToast],
  );

  const handleStartInternalAudio = React.useCallback(
    async (showOverlay: boolean) => {
      if (isListening) {
        await handleStopListening();
      }
      await syncBackgroundCaptionConfig(settingsRef.current);
      try {
        const started = await startInternalAudioCaption(showOverlay);
        if (started) {
          triggerActionHaptic();
          showToast('زیرنویس صدای داخلی گوشی فعال شد');
        }
      } catch (err) {
        setRuntimeError(
          err instanceof Error
            ? err.message
            : 'شروع ضبط صدای داخلی انجام نشد.',
        );
      }
    },
    [handleStopListening, isListening, showToast],
  );

  const handleStopBackground = React.useCallback(async () => {
    triggerActionHaptic();
    await stopBackgroundCaptionService();
    showToast('حالت پس‌زمینه متوقف شد');
  }, [showToast]);

  // Auto-start if user enabled it
  const autoStartAttemptedRef = React.useRef(false);
  React.useEffect(() => {
    if (
      settingsLoaded &&
      settings.autoStartListening &&
      modelReady &&
      !isListening &&
      !autoStartAttemptedRef.current
    ) {
      autoStartAttemptedRef.current = true;
      void handleStartListening();
    }
  }, [
    settingsLoaded,
    settings.autoStartListening,
    modelReady,
    isListening,
    handleStartListening,
  ]);

  const handleStartModelDownload = async () => {
    setModelError(null);
    setIsDownloadingModel(true);
    setDownloadProgress(null);
    const abortController = new AbortController();
    downloadAbortRef.current = abortController;

    try {
      const config = await downloadModel(
        activeModelSpec,
        (prog) => setDownloadProgress(prog),
        abortController.signal,
      );
      setModelPathConfig(config);
      setModelSource('file');
      setModelReady(true);
      triggerSuccessHaptic();
      showToast('مدل آفلاین فارسی نصب شد');
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg !== 'DOWNLOAD_CANCELLED' && !abortController.signal.aborted) {
        setModelError('دانلود مدل کامل نشد. اتصال اینترنت را بررسی کنید.');
      }
    } finally {
      setIsDownloadingModel(false);
      downloadAbortRef.current = null;
    }
  };

  const handleCancelModelDownload = () => {
    downloadAbortRef.current?.abort();
    setIsDownloadingModel(false);
  };

  const handleDeleteLocalModel = async () => {
    if (isListening) {
      await handleStopListening();
    }
    await controllerRef.current?.dispose();
    await deleteDownloadedModel(activeModelSpec);
    await refreshModelAvailability();
    showToast('فایل مدل از حافظه حذف شد');
  };

  const handleClearLive = () => {
    triggerActionHaptic();
    setSegments([]);
    setPartialText('');
    currentSessionIdRef.current = `session_${Date.now()}`;
    showToast('صفحه پاک شد');
  };

  const handleStartNewConversation = () => {
    triggerActionHaptic();
    setSegments([]);
    setPartialText('');
    currentSessionIdRef.current = `session_${Date.now()}`;
    void handleStartListening();
  };

  const handleToggleBookmark = (segmentId: string) => {
    triggerSelectionHaptic();
    setSegments((prev) =>
      prev.map((seg) => {
        if (seg.id !== segmentId) return seg;
        const nextBookmarked = !seg.bookmarked;
        showToast(nextBookmarked ? 'نشان‌گذاری شد' : 'نشان برداشته شد');
        return { ...seg, bookmarked: nextBookmarked };
      }),
    );
  };

  const handleCopySegment = async (text: string) => {
    await Clipboard.setStringAsync(text);
    triggerSuccessHaptic();
    showToast('متن کپی شد');
  };

  const handleTranscribeAudioFile = async (
    uri: string,
    fileName: string,
    onProgress: (fraction: number, preview: string) => void,
  ): Promise<string[]> => {
    if (!modelReady || !modelPathConfig) {
      throw new Error('ابتدا مدل آفلاین فارسی را دانلود کنید.');
    }
    if (isListening) {
      await handleStopListening();
    }

    const controller = getController();
    await controller.ensureLoaded(
      activeModelSpec,
      modelPathConfig,
      settingsRef.current.decodingMethod,
    );
    const utterances = await controller.transcribeAudioFile(uri, onProgress);

    if (!settingsRef.current.incognitoMode && utterances.length > 0) {
      const now = Date.now();
      const fileSession: SavedSession = {
        id: `audio_${now}`,
        title: `ویس: ${fileName}`,
        createdAt: now,
        updatedAt: now,
        source: 'audio-file',
        fileName,
        segments: utterances.map((text, idx) => ({
          id: `aseg_${now}_${idx}`,
          text,
          timestamp: now,
          bookmarked: false,
          matchedKeywords: findMatchedKeywords(
            text,
            settingsRef.current.keywords,
          ),
        })),
      };
      const updated = await upsertSession(fileSession);
      setHistory(updated);
    }

    return utterances;
  };

  const adjustFontSize = (delta: number) => {
    triggerSelectionHaptic();
    const next = Math.min(56, Math.max(18, settings.fontSize + delta));
    onUpdateSettings({ fontSize: next });
  };

  const hasContent = segments.length > 0 || partialText.trim().length > 0;

  const statusMeta = isListening
    ? {
        label: 'زنده',
        variant: 'success' as const,
        dotColor: colors.success,
      }
    : settings.incognitoMode
      ? {
          label: 'ناشناس',
          variant: 'warning' as const,
          dotColor: colors.warning,
        }
      : null;

  return (
    <View
      className="flex-1 bg-background"
      style={{ paddingTop: safe.top }}
    >
      <StatusBar style={colors.statusBarStyle} />

      {/* Soft Karo radial ambient lighting behind the canvas */}
      <AmbientBackdrop
        isListening={isListening}
        audioLevel={audioMetrics.level}
        reducedMotion={settings.reducedMotion}
      />

      {/* Screen-border flash overlay for Name/Keyword alerts */}
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          {
            borderWidth: 6,
            zIndex: 999,
            borderColor: colors.flashBorder,
            opacity: flashOpacity,
          },
        ]}
      />

      {/* Karo Top Bar: Editorial Title + Status Pill + Spacious Labeled Controls */}
      <View
        className={cn(
          'flex-row items-center justify-between px-5 pb-3 pt-3',
          CONTENT,
        )}
      >
        <View className="flex-row items-center gap-2.5">
          <NavaMark size={26} color="#E59A1A" />
          <Text variant="h2">نوا</Text>
          {statusMeta ? (
            <Badge variant={statusMeta.variant} className="px-2.5 py-1">
              <View
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: statusMeta.dotColor }}
              />
              <Text>{statusMeta.label}</Text>
            </Badge>
          ) : null}
        </View>

        <View className="flex-row items-center gap-2">
          {hasContent ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="پاک کردن صفحه زیرنویس"
              onPress={handleClearLive}
              className="h-11 flex-row items-center gap-1.5 rounded-full bg-surface-2 px-3.5 active:bg-surface-3"
            >
              <Trash2 size={18} color={colors.foreground} strokeWidth={1.9} />
              <Text className="text-xs font-medium">پاک</Text>
            </Pressable>
          ) : null}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="تنظیمات و دسترس‌پذیری"
            onPress={() => {
              void Haptics.selectionAsync();
              setQuickStyleOpen(false);
              setSettingsModalVisible(true);
            }}
            className="h-11 flex-row items-center gap-2 rounded-full bg-surface-2 px-4 active:bg-surface-3"
          >
            <Settings size={19} color={colors.foreground} strokeWidth={1.9} />
            <Text className="text-sm font-medium">تنظیمات</Text>
          </Pressable>
        </View>
      </View>

      {/* Whisper-clean live acoustic strip (only shown while listening) */}
      <AudioLevelMeter
        isListening={isListening}
        metrics={audioMetrics}
        reducedMotion={settings.reducedMotion}
      />

      {/* Keyword Alert Banner */}
      {keywordAlert ? (
        <View
          style={{ backgroundColor: colors.keywordBg }}
          className="mx-5 mb-2 flex-row items-center gap-2.5 rounded-xl px-4 py-3"
          accessibilityLiveRegion="assertive"
        >
          <Bell size={18} color={colors.keywordFg} strokeWidth={2.2} />
          <RNText
            style={{
              flex: 1,
              fontFamily: 'Dastkhat',
              fontWeight: '700',
              fontSize: 13.5,
              color: colors.keywordFg,
              textAlign: 'left',
            }}
          >
            کلمه کلیدی شنیده شد: «{keywordAlert.keyword}» ·{' '}
            {formatPersianTime(keywordAlert.timestamp)}
          </RNText>
        </View>
      ) : null}

      {/* Active Background / Floating Service Banner */}
      {bgState.running ? (
        <View className="mx-5 mb-2 flex-row items-center justify-between gap-2.5 rounded-xl border border-primary/40 bg-hero px-3.5 py-2.5">
          <Pressable
            onPress={() => setFloatingModalVisible(true)}
            className="flex-1 flex-row items-center gap-2"
          >
            <View
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: '#E59A1A' }}
            />
            <Text className="flex-1 text-xs font-bold text-hero-foreground">
              {bgState.mode === 'internal'
                ? 'زیرنویس صدای داخلی گوشی فعال است'
                : bgState.overlayVisible
                  ? 'پنجره شناور (میکروفون) فعال است'
                  : 'شنیدن پس‌زمینه فعال است'}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => void handleStopBackground()}
            accessibilityRole="button"
            accessibilityLabel="توقف حالت پس‌زمینه"
            className="h-8 flex-row items-center gap-1 rounded-full bg-destructive px-3 active:opacity-80"
          >
            <Square size={11} color="#FFFFFF" fill="#FFFFFF" />
            <Text className="text-xs font-bold text-white">توقف</Text>
          </Pressable>
        </View>
      ) : null}

      {/* Runtime Error Banner */}
      {runtimeError ? (
        <Pressable
          onPress={() => setRuntimeError(null)}
          className="mx-5 mb-2 flex-row items-center gap-2.5 rounded-xl border border-destructive/40 bg-destructive/15 px-4 py-3"
        >
          <AlertCircle size={18} color={colors.destructive} strokeWidth={2} />
          <Text className="flex-1 text-xs font-medium text-foreground">
            {runtimeError}
          </Text>
          <X size={16} color={colors.mutedForeground} />
        </Pressable>
      ) : null}

      {/* Model Setup Card (only if not bundled/downloaded) */}
      {!isCheckingModel && !modelReady ? (
        <ModelSetupBanner
          model={activeModelSpec}
          isDownloading={isDownloadingModel}
          progress={downloadProgress}
          errorMessage={modelError}
          onStartDownload={handleStartModelDownload}
          onCancelDownload={handleCancelModelDownload}
        />
      ) : null}

      {/* Hero Live Captions Canvas (or Big Centered Start Circle when empty) */}
      <CaptionView
        segments={segments}
        partialText={partialText}
        isListening={isListening}
        isStartingEngine={isStartingEngine}
        modelReady={modelReady}
        fontSize={settings.fontSize}
        lineSpacing={settings.lineSpacing}
        keywords={settings.keywords}
        reducedMotion={settings.reducedMotion}
        onToggleListening={
          isListening ? handleStopListening : handleStartListening
        }
        onToggleBookmark={handleToggleBookmark}
        onCopySegment={handleCopySegment}
      />

      {/* Subtle Toast */}
      {toastMessage ? (
        <View
          pointerEvents="none"
          className="mb-3 self-center rounded-full border border-border bg-card px-4 py-2"
        >
          <Text className="text-xs font-medium">{toastMessage}</Text>
        </View>
      ) : null}

      {/* Karo Docked Bottom Control Surface: Inline Live Display Drawer OR Primary CTA + 4-Item Action Bar */}
      <View
        className="rounded-t-[28px] border-x border-t border-border bg-card px-4 pt-3.5"
        style={{ paddingBottom: safe.bottom }}
      >
        <View className={cn('gap-3', CONTENT)}>
          {quickStyleOpen ? (
            /* Live Inline Quick Display Panel — captions stay 100% visible & live above */
            <View className="gap-3.5 pb-1">
              {/* Header row: title + 1-tap theme pill + close */}
              <View className="flex-row items-center justify-between gap-2">
                <Text className="text-sm font-bold">نمایش زیرنویس</Text>
                <View className="flex-row items-center gap-2">
                  <Pressable
                    onPress={() => {
                      void Haptics.selectionAsync();
                      onUpdateSettings({
                        theme:
                          settings.theme === 'oled' ? 'warm-daylight' : 'oled',
                      });
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="تغییر تم تاریک و روشن"
                    className="h-9 flex-row items-center gap-1.5 rounded-full border border-border bg-surface-2 px-3 active:bg-surface-3"
                  >
                    {settings.theme === 'oled' ? (
                      <Moon size={14} color={colors.foreground} strokeWidth={2} />
                    ) : (
                      <Sun size={14} color={colors.foreground} strokeWidth={2} />
                    )}
                    <Text className="text-xs font-semibold">
                      {settings.theme === 'oled' ? 'تاریک' : 'روشن'}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      void Haptics.selectionAsync();
                      setQuickStyleOpen(false);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="بستن تنظیم نمایش"
                    className="h-9 w-9 items-center justify-center rounded-full bg-surface-2 active:bg-surface-3"
                  >
                    <X size={16} color={colors.foreground} strokeWidth={2} />
                  </Pressable>
                </View>
              </View>

              {/* Mini live preview only when the caption canvas above is empty */}
              {segments.length === 0 && !partialText ? (
                <View className="rounded-xl border border-border bg-background px-3.5 py-2.5">
                  <RNText
                    numberOfLines={2}
                    style={{
                      width: '100%',
                      fontFamily: 'Dastkhat',
                      fontWeight: '500',
                      color: colors.foreground,
                      fontSize: Math.min(34, settings.fontSize),
                      lineHeight: Math.round(
                        Math.min(34, settings.fontSize) *
                          LINE_SPACING_MULTIPLIER[settings.lineSpacing],
                      ),
                      textAlign: 'left',
                    }}
                  >
                    سلام، نوبت شما شماره دوازده است.
                  </RNText>
                </View>
              ) : null}

              {/* Font size: 4 one-tap presets + fine stepper */}
              <View className="gap-2">
                <View className="flex-row items-center justify-between">
                  <Text variant="caption" className="font-medium">
                    اندازه متن
                  </Text>
                  <View className="flex-row items-center gap-2">
                    <Pressable
                      onPress={() => adjustFontSize(-2)}
                      hitSlop={6}
                      className="h-8 w-8 items-center justify-center rounded-full bg-surface-2 active:bg-surface-3"
                      accessibilityRole="button"
                      accessibilityLabel="کوچک‌تر کردن متن"
                    >
                      <Minus size={15} color={colors.foreground} strokeWidth={2.2} />
                    </Pressable>
                    <Text className="min-w-7 text-center text-sm font-bold">
                      {toPersianDigits(settings.fontSize)}
                    </Text>
                    <Pressable
                      onPress={() => adjustFontSize(2)}
                      hitSlop={6}
                      className="h-8 w-8 items-center justify-center rounded-full bg-primary active:opacity-80"
                      accessibilityRole="button"
                      accessibilityLabel="بزرگ‌تر کردن متن"
                    >
                      <Plus
                        size={15}
                        color={colors.primaryForeground}
                        strokeWidth={2.2}
                      />
                    </Pressable>
                  </View>
                </View>

                <View className="flex-row gap-1.5">
                  {FONT_SIZE_PRESETS.map((preset) => {
                    const selected = settings.fontSize === preset.size;
                    return (
                      <Pressable
                        key={preset.size}
                        onPress={() => {
                          void Haptics.selectionAsync();
                          onUpdateSettings({ fontSize: preset.size });
                        }}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: selected }}
                        className={cn(
                          'h-10 flex-1 items-center justify-center rounded-xl',
                          selected
                            ? 'bg-primary'
                            : 'bg-surface-2 active:bg-surface-3',
                        )}
                      >
                        <Text
                          className={cn(
                            'text-xs',
                            selected
                              ? 'font-bold text-primary-foreground'
                              : 'font-medium text-foreground',
                          )}
                        >
                          {preset.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {/* Line spacing */}
              <View className="gap-1.5">
                <Text variant="caption" className="font-medium">
                  فاصله خطوط
                </Text>
                <Segmented
                  value={settings.lineSpacing}
                  onChange={(lineSpacing) => onUpdateSettings({ lineSpacing })}
                  segments={LINE_SPACING_SEGMENTS}
                />
              </View>

              <View className="h-px bg-border/70" />
            </View>
          ) : hasContent ? (
            isListening ? (
              /* Full-width Stop control while actively listening with captions on screen */
              <Pressable
                onPress={handleStopListening}
                disabled={isStartingEngine}
                accessibilityRole="button"
                accessibilityLabel="توقف شنیدن زنده"
                className="h-12 w-full flex-row items-center justify-center gap-2 rounded-xl bg-destructive px-5 active:opacity-85 disabled:opacity-50"
              >
                <Square size={16} color="#FFFFFF" fill="#FFFFFF" />
                <Text className="text-sm font-bold text-white">توقف شنیدن</Text>
              </Pressable>
            ) : (
              /* Stopped with captions on screen: Resume current conversation OR Start a brand-new one */
              <View className="flex-row gap-2">
                <Pressable
                  onPress={handleStartListening}
                  disabled={isStartingEngine || !modelReady}
                  accessibilityRole="button"
                  accessibilityLabel="ادامه شنیدن در همین گفتگو"
                  className={cn(
                    'h-12 flex-1 flex-row items-center justify-center gap-2 rounded-xl px-4 active:opacity-85 disabled:opacity-50',
                    modelReady ? 'bg-primary' : 'bg-surface-2',
                  )}
                >
                  {isStartingEngine ? (
                    <ActivityIndicator
                      size="small"
                      color={colors.primaryForeground}
                    />
                  ) : (
                    <Mic
                      size={18}
                      color={
                        modelReady
                          ? colors.primaryForeground
                          : colors.mutedForeground
                      }
                      strokeWidth={2.1}
                    />
                  )}
                  <Text
                    className={cn(
                      'text-sm font-bold',
                      modelReady
                        ? 'text-primary-foreground'
                        : 'text-muted-foreground',
                    )}
                  >
                    {isStartingEngine ? 'آماده‌سازی...' : 'ادامه شنیدن'}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={handleStartNewConversation}
                  disabled={isStartingEngine || !modelReady}
                  accessibilityRole="button"
                  accessibilityLabel="شروع گفتگوی جدید"
                  className="h-12 flex-1 flex-row items-center justify-center gap-1.5 rounded-xl border border-border bg-surface-2 px-4 active:bg-surface-3 disabled:opacity-50"
                >
                  <Plus
                    size={18}
                    color={colors.foreground}
                    strokeWidth={2.1}
                  />
                  <Text className="text-sm font-semibold text-foreground">
                    شروع جدید
                  </Text>
                </Pressable>
              </View>
            )
          ) : null}

          {/* Clean 4-item labeled Karo action row in easy one-hand thumb reach */}
          <View className="flex-row gap-1.5">
            <DockActionItem
              icon={Type}
              label="نمایش"
              accessibilityLabel="تنظیم سریع اندازه متن و تم"
              active={quickStyleOpen}
              onPress={() => {
                void Haptics.selectionAsync();
                setQuickStyleOpen((prev) => !prev);
              }}
            />
            <DockActionItem
              icon={PictureInPicture2}
              label="روی صفحه"
              accessibilityLabel="زیرنویس روی صفحه، پس‌زمینه و صدای داخلی گوشی"
              active={bgState.running}
              onPress={() => {
                void Haptics.selectionAsync();
                setQuickStyleOpen(false);
                setFloatingModalVisible(true);
              }}
            />
            <DockActionItem
              icon={FileAudio}
              label="تبدیل ویس"
              accessibilityLabel="تبدیل ویس و فایل صوتی"
              onPress={() => {
                void Haptics.selectionAsync();
                setQuickStyleOpen(false);
                setAudioModalVisible(true);
              }}
            />
            <DockActionItem
              icon={History}
              label="تاریخچه"
              accessibilityLabel="تاریخچه گفتگوها"
              onPress={() => {
                void Haptics.selectionAsync();
                setQuickStyleOpen(false);
                setHistoryModalVisible(true);
              }}
            />
          </View>
        </View>
      </View>

      {/* Fullscreen Sheets */}
      <FloatingModeModal
        visible={floatingModalVisible}
        modelReady={modelReady}
        bgRunning={bgState.running}
        bgMode={bgState.mode}
        bgOverlayVisible={bgState.overlayVisible}
        onStartBackgroundMic={handleStartBackgroundMic}
        onStartInternalAudio={handleStartInternalAudio}
        onStopBackground={handleStopBackground}
        onNotify={showToast}
        onClose={() => setFloatingModalVisible(false)}
      />

      <AudioTranscribeModal
        visible={audioModalVisible}
        fontSize={settings.fontSize}
        modelReady={modelReady}
        pendingSharedAudio={pendingSharedAudio}
        onTranscribeFile={handleTranscribeAudioFile}
        onConsumeSharedAudio={() => setPendingSharedAudio(null)}
        onClose={() => setAudioModalVisible(false)}
      />

      <HistoryModal
        visible={historyModalVisible}
        sessions={history}
        onDeleteSession={(id) => {
          void deleteSession(id).then(setHistory);
        }}
        onClearAllHistory={() => {
          void clearAllHistory().then(() => setHistory([]));
        }}
        onClose={() => setHistoryModalVisible(false)}
      />

      <SettingsModal
        visible={settingsModalVisible}
        settings={settings}
        modelReady={modelReady}
        modelSource={modelSource}
        onUpdateSettings={onUpdateSettings}
        onDeleteLocalModel={handleDeleteLocalModel}
        onReplayOnboarding={() => {
          setSettingsModalVisible(false);
          onUpdateSettings({ onboardingCompleted: false });
        }}
        onNotify={showToast}
        onClose={() => setSettingsModalVisible(false)}
      />

      <OnboardingModal
        visible={settingsLoaded && !settings.onboardingCompleted}
        settings={settings}
        onUpdateSettings={onUpdateSettings}
        onComplete={() => onUpdateSettings({ onboardingCompleted: true })}
      />
    </View>
  );
};

function DockActionItem({
  icon: Icon,
  label,
  accessibilityLabel,
  active,
  onPress,
}: {
  icon: LucideIcon;
  label: string;
  accessibilityLabel: string;
  active?: boolean;
  onPress: () => void;
}) {
  const colors = useThemeColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      className={cn(
        'flex-1 items-center justify-center gap-1 rounded-xl py-2.5 active:bg-surface-3',
        active ? 'bg-surface-2' : 'bg-transparent',
      )}
    >
      <Icon
        size={21}
        color={active ? colors.primary : colors.foreground}
        strokeWidth={1.9}
      />
      <Text
        className={cn(
          'text-xs font-medium',
          active ? 'text-foreground' : 'text-muted-foreground',
        )}
        numberOfLines={1}
      >
        {label}
      </Text>
    </Pressable>
  );
}
